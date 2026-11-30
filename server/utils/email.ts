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

export function mailConfig() {
  const endpoint = process.env.EMAIL_API_URL?.trim() ?? ''
  const explicit = process.env.EMAIL_PROVIDER?.trim().toLowerCase()
  const provider: MailProvider =
    explicit === 'resend' || explicit === 'sendgrid' || explicit === 'custom'
      ? explicit
      : endpoint.includes('resend.com')
        ? 'resend'
        : endpoint.includes('sendgrid.com')
          ? 'sendgrid'
          : 'custom'

  return {
    configured: Boolean(endpoint),
    provider,
    from: process.env.EMAIL_FROM || 'TCC Chapeação <nao-responder@chapeacao.com>',
  }
}

function resolveEndpoint(endpoint: string, provider: MailProvider): string {
  const base = endpoint.replace(/\/+$/, '')
  // Erro comum: configurar apenas a raiz da API da Resend, sem /emails.
  if (provider === 'resend' && !/\/emails$/i.test(base)) return `${base}/emails`
  return base
}

function parseFrom(from: string): { email: string; name?: string } {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/)
  if (!match) return { email: from }
  return { email: match[2], name: match[1] || undefined }
}

function buildBody(input: MailInput, provider: MailProvider, from: string): Record<string, unknown> {
  const html = input.html ?? `<p>${input.text.replace(/\n/g, '<br>')}</p>`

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
  const key = process.env.EMAIL_API_KEY?.trim()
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
  const { configured, provider, from } = mailConfig()

  if (!configured) {
    console.log(`[EMAIL · modo dev] Para: ${input.to}`)
    console.log(`[EMAIL · modo dev] Assunto: ${input.subject}`)
    console.log(`[EMAIL · modo dev] ${input.text}`)
    return { delivered: false, dev: true, provider: 'dev' }
  }

  const endpoint = resolveEndpoint(process.env.EMAIL_API_URL!.trim(), provider)
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: requestHeaders(),
      body: JSON.stringify(buildBody(input, provider, from)),
    })

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300)
      throw new Error(`HTTP ${response.status}${detail ? ` — ${detail}` : ''}`)
    }

    return { delivered: true, dev: false, provider }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[EMAIL] Falha ao enviar via ${provider} (${endpoint}):`, message)
    return { delivered: false, dev: false, error: message, provider }
  }
}

/** Link de redefinição: usa PUBLIC_APP_URL ou a origem da requisição (proxy-aware). */
export function resetLink(token: string, baseUrl?: string): string {
  const base = (baseUrl || process.env.PUBLIC_APP_URL || '').replace(/\/+$/, '')
  return `${base}/redefinir-senha?token=${encodeURIComponent(token)}`
}
