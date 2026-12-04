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
  /** Explicação em português e o que fazer para corrigir. */
  hint?: string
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

/** Remetente de teste da Resend: entrega apenas no e-mail dono da conta. */
const RESEND_TEST_FROM = 'TCC Chapeação <onboarding@resend.dev>'

function defaultFrom(provider: MailProvider): string {
  // Sem EMAIL_FROM, a Resend precisa do remetente de teste; qualquer outro
  // endereço falharia com "domain is not verified".
  return provider === 'resend'
    ? RESEND_TEST_FROM
    : 'TCC Chapeação <nao-responder@chapeacao.com>'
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

  const keyPresent = Boolean(mailApiKey())

  return {
    // Webhooks customizados podem não exigir chave; Resend/SendGrid exigem.
    configured: Boolean(endpoint) && (provider === 'custom' || keyPresent),
    provider,
    from: process.env.EMAIL_FROM?.trim() || defaultFrom(provider),
    endpoint,
    keyPresent,
  }
}

/** Extrai o e-mail e o domínio do remetente no formato `Nome <email>`. */
export function fromAddress(from: string): { email: string; domain: string } {
  const email = parseFrom(from).email.trim()
  const domain = email.split('@')[1]?.toLowerCase() ?? ''
  return { email, domain }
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

/** Traduz as falhas mais comuns dos provedores em instruções acionáveis. */
export function friendlyMailError(message: string): string | undefined {
  const text = message.toLowerCase()
  if (/401|unauthorized|invalid api key|api key is invalid|missing api key/.test(text)) {
    return 'Chave da API inválida ou ausente. Gere uma nova chave de envio no provedor (Resend: resend.com/api-keys) e atualize EMAIL_API_KEY no servidor.'
  }
  if (/domain is not verified|not verified|not_verified/.test(text)) {
    return 'O domínio do remetente (EMAIL_FROM) não está verificado no provedor. Verifique o domínio (registros DNS) ou use o remetente de teste onboarding@resend.dev.'
  }
  if (/only send testing emails|testing emails|your own email address/.test(text)) {
    return 'Com o remetente de teste onboarding@resend.dev a Resend só entrega no e-mail dono da conta. Verifique um domínio para enviar a qualquer pessoa.'
  }
  if (/validation_error|invalid.*from|from.*(not|invalid)/.test(text)) {
    return 'O remetente EMAIL_FROM foi recusado. Use o formato "TCC Chapeação <email@dominio-verificado.com>".'
  }
  if (/403|forbidden/.test(text)) {
    return 'O provedor recusou o envio (HTTP 403). Confira se a chave tem permissão de envio e se o remetente/domínio está verificado.'
  }
  return undefined
}

export interface MailDiagnosis {
  configured: boolean
  provider: MailProvider | 'none'
  from: string
  fromDomain: string
  keyPresent: boolean
  senderVerified?: boolean
  domains?: Array<{ name: string; status: string }>
  hint?: string
  error?: string
}

const DIAG_TIMEOUT_MS = 10_000

/**
 * Consulta o provedor (sem enviar e-mail) para validar chave e remetente.
 * Não bloqueia o start do servidor e nunca devolve a chave.
 */
export async function diagnoseMail(): Promise<MailDiagnosis> {
  const { configured, provider, from, endpoint, keyPresent } = mailConfig()
  const { domain } = fromAddress(from)
  const base: MailDiagnosis = {
    configured,
    provider: configured ? provider : 'none',
    from,
    fromDomain: domain,
    keyPresent,
  }

  if (!configured) {
    return {
      ...base,
      hint: 'Nenhum provedor configurado. Defina EMAIL_PROVIDER=resend, EMAIL_API_KEY (re_...) e EMAIL_FROM nas variáveis do servidor.',
    }
  }

  if (provider === 'resend') {
    try {
      const origin = endpoint.replace(/\/+$/, '').replace(/\/emails$/i, '')
      const response = await fetch(`${origin}/domains`, {
        headers: { Authorization: `Bearer ${mailApiKey()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(DIAG_TIMEOUT_MS),
      })
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300)
        if (/restricted_api_key|restricted to only send|missing_permission|not authorized/i.test(detail)) {
          return {
            ...base,
            hint: 'A chave tem permissão apenas de envio, então não é possível consultar os domínios. Use "Enviar e-mail de teste" para confirmar; para o diagnóstico completo, crie uma chave com Full access.',
          }
        }
        if (response.status === 401 || /api key is invalid|missing api key|unauthorized/i.test(detail)) {
          return {
            ...base,
            senderVerified: false,
            error: `HTTP ${response.status} — chave da API inválida.`,
            hint: 'Gere uma nova chave em resend.com/api-keys (Sending access) e atualize EMAIL_API_KEY.',
          }
        }
        return { ...base, error: `HTTP ${response.status}${detail ? ` — ${detail}` : ''}` }
      }

      const body = (await response.json()) as { data?: Array<{ name?: string; status?: string }> }
      const domains = (body.data ?? [])
        .filter((item): item is { name: string; status?: string } => Boolean(item.name))
        .map((item) => ({ name: item.name, status: item.status ?? 'unknown' }))

      if (domain === 'resend.dev') {
        return {
          ...base,
          senderVerified: true,
          domains,
          hint: 'Remetente de teste: a Resend só entrega no e-mail dono da conta. Para enviar a qualquer pessoa, verifique um domínio e ajuste EMAIL_FROM.',
        }
      }

      const match = domains.find((item) => item.name.toLowerCase() === domain)
      if (!match) {
        return {
          ...base,
          senderVerified: false,
          domains,
          error: `O domínio "${domain}" não está cadastrado na sua conta Resend.`,
          hint: 'Cadastre e verifique o domínio em resend.com/domains; ou use EMAIL_FROM="TCC Chapeação <onboarding@resend.dev>" para testar agora.',
        }
      }
      if (match.status !== 'verified') {
        return {
          ...base,
          senderVerified: false,
          domains,
          error: `O domínio "${domain}" está com status "${match.status}".`,
          hint: 'Conclua a verificação dos registros DNS (SPF/DKIM) em resend.com/domains. Depois o envio passa a funcionar.',
        }
      }
      return { ...base, senderVerified: true, domains, hint: 'Remetente verificado e pronto para enviar.' }
    } catch (error) {
      return {
        ...base,
        error: error instanceof Error ? error.message : String(error),
        hint: 'Não foi possível consultar a Resend agora; isso não impede o envio.',
      }
    }
  }

  if (provider === 'sendgrid') {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/verified_senders', {
        headers: { Authorization: `Bearer ${mailApiKey()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(DIAG_TIMEOUT_MS),
      })
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300)
        if (/restricted|missing_permission|not authorized|access forbidden/i.test(detail)) {
          return {
            ...base,
            hint: 'A chave do SendGrid não tem permissão de leitura de remetentes. Use "Enviar e-mail de teste" para confirmar o envio.',
          }
        }
        if (response.status === 401 || /authorization required|invalid.*key|unauthorized/i.test(detail)) {
          return {
            ...base,
            senderVerified: false,
            error: `HTTP ${response.status} — chave da API inválida.`,
            hint: 'Gere uma nova API Key no SendGrid com permissão de envio e atualize EMAIL_API_KEY.',
          }
        }
        return { ...base, error: `HTTP ${response.status}${detail ? ` — ${detail}` : ''}` }
      }

      const body = (await response.json()) as { results?: Array<{ from_email?: string }> }
      const email = fromAddress(from).email.toLowerCase()
      const verified = (body.results ?? []).some(
        (item) => (item.from_email ?? '').toLowerCase() === email,
      )
      if (verified) return { ...base, senderVerified: true, hint: 'Remetente verificado e pronto para enviar.' }
      return {
        ...base,
        senderVerified: false,
        error: `O remetente "${email}" não está verificado no SendGrid.`,
        hint: 'Verifique o remetente em sendgrid.com → Settings → Sender Authentication (Single Sender Verification).',
      }
    } catch (error) {
      return {
        ...base,
        error: error instanceof Error ? error.message : String(error),
        hint: 'Não foi possível consultar o SendGrid agora; isso não impede o envio.',
      }
    }
  }

  return { ...base, hint: 'Provedor customizado: a validação do remetente depende do serviço configurado.' }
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
      return {
        delivered: false,
        dev: false,
        provider: 'none',
        error: 'envio de e-mail não configurado no servidor',
        hint: 'Defina EMAIL_PROVIDER=resend, EMAIL_API_KEY e EMAIL_FROM nas variáveis do servidor.',
      }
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
    return { delivered: false, dev: false, error: message, hint: friendlyMailError(message), provider }
  }
}

/** Link de redefinição: usa PUBLIC_APP_URL ou a origem da requisição (proxy-aware). */
export function resetLink(token: string, baseUrl?: string): string {
  const base = (baseUrl || process.env.PUBLIC_APP_URL || '').replace(/\/+$/, '')
  return `${base}/redefinir-senha?token=${encodeURIComponent(token)}`
}
