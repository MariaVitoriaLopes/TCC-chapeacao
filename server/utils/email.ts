import { createHash, randomBytes } from 'node:crypto'

interface MailInput {
  to: string
  subject: string
  text: string
  html?: string
}

export interface MailResult {
  delivered: boolean
  dev: boolean
  error?: string
  provider?: string
}

export type MailProvider = 'resend' | 'sendgrid' | 'custom'

export function generateResetToken(): string {
  return randomBytes(24).toString('hex')
}

export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Mascara o e-mail em logs: `maria@exemplo.com` → `m***@e***.com`. */
export function maskEmail(email: string): string {
  const [local, domain] = String(email).split('@')
  if (!domain) return '***'
  const localMasked = local.length <= 1 ? '*' : `${local[0]}***`
  const dot = domain.lastIndexOf('.')
  if (dot <= 0) return `${localMasked}@***`
  return `${localMasked}@${domain[0]}***${domain.slice(dot)}`
}

export function mailConfig() {
  const explicit = process.env.EMAIL_PROVIDER?.trim().toLowerCase()
  const rawEndpoint = process.env.EMAIL_API_URL?.trim() || process.env.EMAIL_ENDPOINT?.trim() || ''
  const provider: MailProvider =
    explicit === 'resend' || explicit === 'sendgrid' || explicit === 'custom'
      ? explicit
      : rawEndpoint.includes('resend.com')
        ? 'resend'
        : rawEndpoint.includes('sendgrid.com')
          ? 'sendgrid'
          : 'custom'

  // Se o provedor foi escolhido mas a URL não foi informada, usamos o endpoint
  // oficial dele. Assim basta configurar EMAIL_PROVIDER + a chave no Railway.
  const endpoint =
    rawEndpoint ||
    (explicit === 'resend'
      ? 'https://api.resend.com'
      : explicit === 'sendgrid'
        ? 'https://api.sendgrid.com/v3/mail/send'
        : '')

  return {
    configured: Boolean(endpoint),
    provider,
    from: process.env.EMAIL_FROM || 'TCC Chapeação <nao-responder@chapeacao.com>',
    endpoint,
  }
}

/** Aceita o nome genérico e os nomes usados pelos próprios provedores. */
export function mailApiKey(): string {
  return (
    process.env.EMAIL_API_KEY?.trim() ||
    process.env.RESEND_API_KEY?.trim() ||
    process.env.SENDGRID_API_KEY?.trim() ||
    ''
  )
}

function resolveEndpoint(endpoint: string, provider: MailProvider): string {
  const base = endpoint.replace(/\/+$/, '')
  // Erro comum: configurar apenas a raiz da API da Resend, sem /emails.
  if (provider === 'resend' && !/\/emails$/i.test(base)) return `${base}/emails`
  // SendGrid também precisa do caminho completo /v3/mail/send.
  if (provider === 'sendgrid' && !/\/v3\/mail\/send$/i.test(base)) return `${base}/v3/mail/send`
  return base
}

function parseFrom(from: string): { email: string; name?: string } {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/)
  if (!match) return { email: from }
  return { email: match[2], name: match[1] || undefined }
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  )
}

/** Converte o texto puro em um HTML simples, seguro e com links clicáveis. */
function textToHtml(text: string): string {
  const linked = escapeHtml(text).replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#f06000;font-weight:600">$1</a>',
  )
  return `<div style="font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#18181b;max-width:560px;margin:0 auto;padding:24px">${linked.replace(/\n/g, '<br>')}</div>`
}

function buildBody(input: MailInput, provider: MailProvider, from: string): Record<string, unknown> {
  const html = input.html ?? textToHtml(input.text)

  if (provider === 'sendgrid') {
    const sender = parseFrom(from)
    return {
      personalizations: [{ to: [{ email: input.to }] }],
      from: sender.name ? { email: sender.email, name: sender.name } : { email: sender.email },
      subject: input.subject,
      content: [
        { type: 'text/plain', value: input.text },
        { type: 'text/html', value: html },
      ],
    }
  }

  // Resend e webhooks genéricos (n8n, Make, etc.) usam o mesmo formato simples.
  return { from, to: input.to, subject: input.subject, text: input.text, html }
}

function requestHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = mailApiKey()
  if (key) {
    const name = process.env.EMAIL_API_KEY_HEADER?.trim() || 'Authorization'
    headers[name] = name.toLowerCase() === 'authorization' ? `Bearer ${key}` : key
  }
  if (process.env.EMAIL_API_HEADERS?.trim()) {
    try {
      Object.assign(headers, JSON.parse(process.env.EMAIL_API_HEADERS))
    } catch (error) {
      console.error('[EMAIL] EMAIL_API_HEADERS inválido (esperado JSON):', error)
    }
  }
  return headers
}

/**
 * Envio HTTP configurável: Resend, SendGrid ou qualquer webhook que aceite JSON.
 * Sem EMAIL_API_URL, apenas registra no console e devolve o código ao frontend em dev.
 * Falhas reais são devolvidas em `error` para não fingir que o e-mail foi enviado.
 */
export async function sendMail(input: MailInput): Promise<MailResult> {
  const { configured, provider, from, endpoint } = mailConfig()

  if (!configured) {
    // Em produção nunca registramos códigos/links no log: apenas falhamos de forma explícita.
    if (process.env.NODE_ENV === 'production') {
      console.error(`[EMAIL] Envio não configurado; mensagem para ${maskEmail(input.to)} não enviada.`)
      return { delivered: false, dev: false, provider: 'none', error: 'envio de e-mail não configurado no servidor' }
    }

    console.log(`[EMAIL · modo dev] Para: ${maskEmail(input.to)}`)
    console.log(`[EMAIL · modo dev] Assunto: ${input.subject}`)
    // O código/link só aparece em desenvolvimento, para testes locais.
    console.log(`[EMAIL · modo dev] ${input.text}`)
    return { delivered: false, dev: true, provider: 'dev' }
  }

  const target = resolveEndpoint(endpoint, provider)
  try {
    const response = await fetch(target, {
      method: 'POST',
      headers: requestHeaders(),
      body: JSON.stringify(buildBody(input, provider, from)),
      signal: AbortSignal.timeout(Number(process.env.EMAIL_TIMEOUT_MS) || 15_000),
    })

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300)
      throw new Error(`HTTP ${response.status}${detail ? ` — ${detail}` : ''}`)
    }

    return { delivered: true, dev: false, provider }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    // Não registra destinatário nem corpo; o detalhe do provedor fica no servidor.
    console.error(`[EMAIL] Falha ao enviar via ${provider} (${target}) para ${maskEmail(input.to)}:`, message)
    return { delivered: false, dev: false, error: message, provider }
  }
}

/** Link de redefinição: usa PUBLIC_APP_URL ou a origem da requisição (proxy-aware). */
export function resetLink(token: string, baseUrl?: string): string {
  const base = (baseUrl || process.env.PUBLIC_APP_URL || '').replace(/\/+$/, '')
  return `${base}/redefinir-senha?token=${encodeURIComponent(token)}`
}
