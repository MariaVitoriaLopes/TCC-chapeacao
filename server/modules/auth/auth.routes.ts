import { Router, type Request } from 'express'
import bcrypt from 'bcryptjs'
import {
  changePasswordConfirmSchema,
  confirmEmailChangeSchema,
  forgotPasswordSchema,
  loginSchema,
  requestEmailChangeSchema,
  resetPasswordSchema,
  tokenSchema,
} from '../../../shared/schemas'
import { db } from '../../db/connection'
import { requireAuth } from '../../middleware/auth'
import { rateLimit, resetRateLimit } from '../../middleware/rateLimit'
import { COOKIE_NAME, refreshSessionCookie, sessionCookieOptions, signToken } from '../../utils/auth'
import {
  diagnoseMail,
  fromAddress,
  generateResetToken,
  hashResetToken,
  mailConfig,
  maskEmail,
  resetLink,
  sendMail,
  type MailResult,
} from '../../utils/email'
import { notify } from '../notifications/notifications.service'

export const authRouter = Router()

const LOGIN_LIMIT = rateLimit({
  name: 'login',
  windowMs: 15 * 60 * 1000,
  max: 10,
})
const EMAIL_LIMIT = rateLimit({ name: 'email', windowMs: 15 * 60 * 1000, max: 6 })
const TOKEN_LIMIT = rateLimit({ name: 'token', windowMs: 15 * 60 * 1000, max: 12 })

interface UserRow {
  id: string
  name: string
  email: string
  password_hash: string
  role: 'ADMIN' | 'OPERADOR'
}

function findUserByEmail(email: string): UserRow | undefined {
  return db
    .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ? COLLATE NOCASE')
    .get(email) as UserRow | undefined
}

function publicUser(user: UserRow) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

/**
 * Sem provedor configurado, o código só é devolvido fora de produção.
 * Em produção, nunca expomos código/link na resposta — falhamos de forma clara.
 */
function devFallback(mail: MailResult): boolean {
  return process.env.NODE_ENV !== 'production' && !mail.delivered && !mailConfig().configured
}

function mailFailure(
  res: import('express').Response,
  mail: MailResult,
  { includeDetail = false }: { includeDetail?: boolean } = {},
): void {
  const notConfigured = mail.dev || mail.provider === 'none'
  const detail = notConfigured
    ? 'o envio de e-mail não está configurado neste servidor'
    : `${mail.provider ?? 'email'}: ${mail.error ?? 'falha desconhecida'}`

  // Em produção, detalhes do provedor ficam só no log do servidor. Exceção:
  // o teste de e-mail (usuário autenticado) devolve o detalhe para permitir
  // que o próprio operador corrija a configuração.
  if (process.env.NODE_ENV === 'production' && !includeDetail) {
    console.error(`[EMAIL] Falha ao enviar e-mail: ${detail}`)
    res.status(502).json({
      message: notConfigured
        ? 'O envio de e-mail não está configurado neste servidor. Fale com o administrador.'
        : 'Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.',
    })
    return
  }

  console.error(`[EMAIL] Falha ao enviar e-mail: ${detail}`)
  res.status(502).json({
    message: notConfigured
      ? 'O envio de e-mail não está configurado neste servidor. Configure EMAIL_PROVIDER, EMAIL_API_KEY e EMAIL_FROM.'
      : `Não foi possível enviar o e-mail (${detail}).${mail.hint ? ` ${mail.hint}` : ''}`,
    ...(includeDetail ? { detail: mail.error, hint: mail.hint } : {}),
  })
}

/**
 * Aviso após uma alteração de conta. Uma falha de e-mail não desfaz a alteração já salva,
 * mas devolve uma mensagem para o app informar o usuário em vez de confirmar em silêncio.
 */
async function sendAccountNotice(to: string, subject: string, text: string): Promise<string | null> {
  const mail = await sendMail({ to, subject, text })
  // Em desenvolvimento sem provedor o aviso não é enviado de propósito; não é uma falha.
  if (mail.delivered || mail.dev) return null

  const detail = mail.error ?? 'falha desconhecida'
  console.error(`[EMAIL] Falha ao enviar "${subject}" para ${maskEmail(to)}:`, detail)
  if (process.env.NODE_ENV === 'production') {
    return 'A alteração foi salva, mas o e-mail de aviso não pôde ser enviado. Tente novamente mais tarde.'
  }
  return `A alteração foi salva, mas o e-mail de aviso não pôde ser enviado (${detail}).`
}

/** URL base para o link do e-mail: PUBLIC_APP_URL ou a origem da requisição (proxy-aware). */
function appBase(req: Request): string {
  const configured = process.env.PUBLIC_APP_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  const protocol = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'http').split(',')[0].trim()
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost:3001').split(',')[0].trim()
  return `${protocol}://${host}`
}

function createResetRecord(user: UserRow, purpose: 'RESET' | 'CHANGE' | 'EMAIL', newEmail?: string) {
  const token = generateResetToken()
  const createdAt = new Date().toISOString()

  // Invalida códigos anteriores do mesmo tipo: só o mais recente funciona.
  db.prepare(
    `UPDATE password_resets SET used_at = ?
     WHERE user_id = ? AND purpose = ? AND used_at IS NULL`,
  ).run(createdAt, user.id, purpose)

  db.prepare(
    `INSERT INTO password_resets (id, user_id, token_hash, purpose, new_email, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(
    `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    user.id,
    hashResetToken(token),
    purpose,
    newEmail || null,
    new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    createdAt,
  )
  return token
}

function validResetRecord(token: string, userId?: string, purpose: 'RESET' | 'CHANGE' | 'EMAIL' = 'RESET') {
  const row = db
    .prepare(
      `SELECT * FROM password_resets
       WHERE token_hash = ? AND purpose = ? AND used_at IS NULL
         AND expires_at > ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get(hashResetToken(token), purpose, new Date().toISOString()) as
    | { id: string; user_id: string; purpose: string; new_email: string | null; expires_at: string }
    | undefined

  if (!row || (userId && row.user_id !== userId)) return null
  return row
}

authRouter.post('/login', LOGIN_LIMIT, (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe e-mail/usuário e senha.' })
    return
  }

  const { email, password } = parsed.data
  const user = db
    .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ? OR name = ? COLLATE NOCASE')
    .get(email, email) as UserRow | undefined

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ message: 'E-mail/usuário ou senha incorretos.' })
    return
  }

  resetRateLimit('login', req)
  res.cookie(COOKIE_NAME, signToken(user.id), sessionCookieOptions(req))
  res.json({ user: publicUser(user) })
})

authRouter.post('/logout', (req, res) => {
  const options = sessionCookieOptions(req)
  res.clearCookie(COOKIE_NAME, {
    httpOnly: options.httpOnly,
    sameSite: options.sameSite,
    secure: options.secure,
    path: options.path,
  })
  res.json({ ok: true })
})

authRouter.get('/me', requireAuth, (req, res) => {
  // Renova a sessão a cada abertura do app: só expira após 7 dias sem acesso.
  refreshSessionCookie(req, res, req.authUser!.id)
  res.json({ user: req.authUser })
})

authRouter.post('/forgot-password', EMAIL_LIMIT, async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe um e-mail válido.' })
    return
  }

  const user = findUserByEmail(parsed.data.email)
  if (!user) {
    // Não revela se o e-mail existe.
    res.json({ ok: true, message: 'Se o e-mail estiver cadastrado, enviámos as instruções.' })
    return
  }

  const token = createResetRecord(user, 'RESET')
  const link = resetLink(token, appBase(req))
  const text = `Olá, ${user.name}! Use o código ${token} ou abra ${link} para redefinir sua senha. O link expira em 30 minutos.`
  const mail = await sendMail({
    to: user.email,
    subject: 'Redefinição de senha — TCC Chapeação',
    text,
  })

  if (!mail.delivered && !devFallback(mail)) {
    mailFailure(res, mail)
    return
  }

  res.json({
    ok: true,
    message: devFallback(mail)
      ? 'E-mail não configurado no servidor — use o código abaixo para continuar.'
      : 'Enviamos as instruções para o seu e-mail.',
    ...(devFallback(mail) ? { devCode: token, devLink: link } : {}),
  })
})

authRouter.post('/verify-reset-token', TOKEN_LIMIT, (req, res) => {
  const parsed = tokenSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Código inválido.' })
    return
  }

  const record = validResetRecord(parsed.data.token)
  if (!record) {
    res.status(400).json({ message: 'Código inválido ou expirado. Solicite um novo.' })
    return
  }

  const user = db.prepare('SELECT name, email FROM users WHERE id = ?').get(record.user_id) as
    | { name: string; email: string }
    | undefined
  res.json({ ok: true, email: user?.email ?? '', name: user?.name ?? '' })
})

authRouter.post('/reset-password', TOKEN_LIMIT, async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe o código e a nova senha (mínimo 6 caracteres).' })
    return
  }

  const record = validResetRecord(parsed.data.token)
  if (!record) {
    res.status(400).json({ message: 'Código inválido ou expirado. Solicite um novo.' })
    return
  }

  const save = db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      bcrypt.hashSync(parsed.data.password, 10),
      record.user_id,
    )
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(new Date().toISOString(), record.id)
  })
  save()

  const options = sessionCookieOptions(req)
  res.clearCookie(COOKIE_NAME, {
    httpOnly: options.httpOnly,
    sameSite: options.sameSite,
    secure: options.secure,
    path: options.path,
  })

  const account = db
    .prepare('SELECT name, email FROM users WHERE id = ?')
    .get(record.user_id) as { name: string; email: string } | undefined

  const warning = account
    ? await sendAccountNotice(
        account.email,
        'Senha redefinida — TCC Chapeação',
        `Olá, ${account.name}! A senha da sua conta TCC Chapeação foi redefinida com sucesso. Se não foi você, procure o administrador imediatamente.`,
      )
    : null

  notify({
    title: 'Senha alterada',
    body: 'Sua senha foi redefinida com sucesso. Se não foi você, procure o administrador.',
    type: 'WARNING',
    userId: record.user_id,
  })

  res.json({
    ok: true,
    message: 'Senha redefinida com sucesso. Entre novamente para continuar.',
    ...(warning ? { warning } : {}),
  })
})

authRouter.post('/request-password-change', EMAIL_LIMIT, requireAuth, async (req, res) => {
  const user = findUserByEmail(req.authUser!.email)
  if (!user) {
    res.status(404).json({ message: 'Usuário não encontrado.' })
    return
  }

  const token = createResetRecord(user, 'CHANGE')
  const text = `Olá, ${user.name}! Use o código ${token} para trocar a senha da sua conta TCC Chapeação. Ele expira em 30 minutos.`
  const mail = await sendMail({
    to: user.email,
    subject: 'Código para troca de senha — TCC Chapeação',
    text,
  })

  if (!mail.delivered && !devFallback(mail)) {
    mailFailure(res, mail)
    return
  }

  res.json({
    ok: true,
    message: devFallback(mail)
      ? `E-mail não configurado — use o código abaixo para trocar a senha de ${user.email}.`
      : `Código enviado para ${user.email}.`,
    ...(devFallback(mail) ? { devCode: token } : {}),
  })
})

authRouter.post('/confirm-password-change', TOKEN_LIMIT, requireAuth, async (req, res) => {
  const parsed = changePasswordConfirmSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe o código e a nova senha (mínimo 6 caracteres).' })
    return
  }

  const record = validResetRecord(parsed.data.code, req.authUser!.id, 'CHANGE')
  if (!record) {
    res.status(400).json({ message: 'Código inválido ou expirado. Solicite um novo.' })
    return
  }

  const save = db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      bcrypt.hashSync(parsed.data.password, 10),
      record.user_id,
    )
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(new Date().toISOString(), record.id)
  })
  save()

  const account = db
    .prepare('SELECT name, email FROM users WHERE id = ?')
    .get(record.user_id) as { name: string; email: string } | undefined

  const warning = account
    ? await sendAccountNotice(
        account.email,
        'Senha alterada — TCC Chapeação',
        `Olá, ${account.name}! A senha da sua conta TCC Chapeação foi alterada com sucesso. Se não foi você, procure o administrador imediatamente.`,
      )
    : null

  notify({
    title: 'Senha alterada',
    body: 'A senha da sua conta foi trocada com sucesso.',
    type: 'SUCCESS',
    userId: record.user_id,
  })

  res.json({
    ok: true,
    message: 'Senha trocada com sucesso.',
    ...(warning ? { warning } : {}),
  })
})

authRouter.post('/request-email-change', EMAIL_LIMIT, requireAuth, async (req, res) => {
  const parsed = requestEmailChangeSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe um e-mail válido.' })
    return
  }

  const email = parsed.data.email
  const user = findUserByEmail(req.authUser!.email)
  if (!user) {
    res.status(404).json({ message: 'Usuário não encontrado.' })
    return
  }
  if (email.toLowerCase() === user.email.toLowerCase()) {
    res.status(400).json({ message: 'Este já é o e-mail da sua conta.' })
    return
  }
  const inUse = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ?').get(email, user.id)
  if (inUse) {
    res.status(400).json({ message: 'Este e-mail já está em uso por outra conta.' })
    return
  }

  // O código é enviado para o NOVO e-mail: só quem tem acesso a ele pode confirmar.
  const token = createResetRecord(user, 'EMAIL', email)
  const text = `Olá, ${user.name}! Use o código ${token} para confirmar a troca do e-mail da sua conta TCC Chapeação para ${email}. Ele expira em 30 minutos.`
  const mail = await sendMail({
    to: email,
    subject: 'Confirme seu novo e-mail — TCC Chapeação',
    text,
  })

  if (!mail.delivered && !devFallback(mail)) {
    mailFailure(res, mail)
    return
  }

  res.json({
    ok: true,
    message: devFallback(mail)
      ? `E-mail não configurado — use o código abaixo para confirmar ${email}.`
      : `Código enviado para ${email}.`,
    ...(devFallback(mail) ? { devCode: token } : {}),
  })
})

authRouter.post('/verify-email-change-token', TOKEN_LIMIT, (req, res) => {
  const parsed = tokenSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Código inválido.' })
    return
  }

  const record = validResetRecord(parsed.data.token, undefined, 'EMAIL')
  if (!record) {
    res.status(400).json({ message: 'Código inválido ou expirado. Solicite um novo.' })
    return
  }

  res.json({ ok: true, email: record.new_email ?? '' })
})

authRouter.post('/confirm-email-change', TOKEN_LIMIT, requireAuth, async (req, res) => {
  const parsed = confirmEmailChangeSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Informe o código e o novo e-mail.' })
    return
  }

  const record = validResetRecord(parsed.data.code, req.authUser!.id, 'EMAIL')
  if (!record || (record.new_email ?? '').toLowerCase() !== parsed.data.email.toLowerCase()) {
    res.status(400).json({ message: 'Código inválido, expirado ou e-mail diferente do solicitado.' })
    return
  }

  const inUse = db
    .prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ?')
    .get(parsed.data.email, req.authUser!.id)
  if (inUse) {
    res.status(400).json({ message: 'Este e-mail já está em uso por outra conta.' })
    return
  }

  const previous = db
    .prepare('SELECT name, email FROM users WHERE id = ?')
    .get(req.authUser!.id) as { name: string; email: string } | undefined

  const save = db.transaction(() => {
    db.prepare('UPDATE users SET email = ? WHERE id = ?').run(parsed.data.email, req.authUser!.id)
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(new Date().toISOString(), record.id)
  })
  save()

  // Confirma no novo endereço e avisa o endereço antigo (proteção contra troca indevida).
  const notices = await Promise.all([
    sendAccountNotice(
      parsed.data.email,
      'Novo e-mail confirmado — TCC Chapeação',
      `Olá, ${previous?.name ?? 'cliente'}! O e-mail ${parsed.data.email} foi confirmado como novo endereço de acesso à sua conta TCC Chapeação.`,
    ),
    ...(previous
      ? [
          sendAccountNotice(
            previous.email,
            'E-mail da conta alterado — TCC Chapeação',
            `Olá, ${previous.name}! O e-mail da sua conta TCC Chapeação foi alterado para ${parsed.data.email}. Se não foi você, procure o administrador imediatamente.`,
          ),
        ]
      : []),
  ])
  const warning = notices.find((item): item is string => Boolean(item)) ?? null

  notify({
    title: 'E-mail alterado',
    body: `O e-mail da sua conta foi alterado para ${parsed.data.email}.`,
    type: 'SUCCESS',
    userId: req.authUser!.id,
  })

  const updated = findUserByEmail(parsed.data.email)
  res.json({
    ok: true,
    message: 'E-mail alterado com sucesso.',
    user: updated ? publicUser(updated) : undefined,
    ...(warning ? { warning } : {}),
  })
})

authRouter.get('/mail-status', requireAuth, (_req, res) => {
  const { configured, provider, from, keyPresent } = mailConfig()
  // Não devolve `endpoint`/chaves: configuração sensível fica só no servidor.
  res.json({
    configured,
    provider,
    from,
    keyPresent,
    fromDomain: fromAddress(from).domain,
    mode: configured ? 'real' : 'dev',
  })
})

authRouter.get('/mail-diagnose', requireAuth, async (_req, res) => {
  const diagnosis = await diagnoseMail()
  // Remove o endpoint da resposta; o restante ajuda o operador a corrigir.
  res.json({
    configured: diagnosis.configured,
    provider: diagnosis.provider,
    from: diagnosis.from,
    fromDomain: diagnosis.fromDomain,
    keyPresent: diagnosis.keyPresent,
    senderVerified: diagnosis.senderVerified ?? null,
    domains: diagnosis.domains ?? null,
    hint: diagnosis.hint ?? null,
    error: diagnosis.error ?? null,
  })
})

authRouter.post('/test-email', EMAIL_LIMIT, requireAuth, async (req, res) => {
  const user = findUserByEmail(req.authUser!.email)
  if (!user) {
    res.status(404).json({ message: 'Usuário não encontrado.' })
    return
  }

  const mail = await sendMail({
    to: user.email,
    subject: 'Teste de e-mail — TCC Chapeação',
    text: `Olá, ${user.name}! Se você recebeu esta mensagem, o envio de e-mail da TCC Chapeação está funcionando.`,
  })

  if (!mail.delivered && !devFallback(mail)) {
    mailFailure(res, mail, { includeDetail: true })
    return
  }

  res.json({
    ok: true,
    mode: devFallback(mail) ? 'dev' : 'real',
    message: devFallback(mail)
      ? 'Nenhum provedor configurado: nada foi enviado. Veja os detalhes no console da API.'
      : `E-mail de teste enviado para ${user.email}.`,
  })
})
