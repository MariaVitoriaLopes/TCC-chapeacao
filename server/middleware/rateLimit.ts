import type { NextFunction, Request, Response } from 'express'

interface Bucket {
  count: number
  resetAt: number
}

interface RateLimitOptions {
  /** Janela de contagem em milissegundos. */
  windowMs: number
  /** Número máximo de requisições dentro da janela. */
  max: number
  /** Nome curto para separar os contadores (ex.: 'login'). */
  name: string
  /** Chave adicional, como o e-mail digitado, para não bloquear toda a rede. */
  extraKey?: (req: Request) => string
}

const buckets = new Map<string, Bucket>()
let lastSweep = Date.now()

/** Limpa contadores expirados para o Map não crescer indefinidamente. */
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return
  lastSweep = now
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

function clientIp(req: Request): string {
  // `req.ip` já respeita o trust proxy do Express (Railway/Render). Não usamos
  // o header X-Forwarded-For cru, que o cliente pode falsificar para escapar
  // do limite de tentativas.
  return req.ip || req.socket.remoteAddress || 'desconhecido'
}

/**
 * Limitador simples em memória (suficiente para uma instância do Railway).
 * Segura ataques de força bruta e abuso de envio de e-mail. Para várias
 * instâncias, troque o Map por um armazenamento compartilhado (ex.: Redis).
 */
export function rateLimit({ windowMs, max, name, extraKey }: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now()
    sweep(now)

    const extra = extraKey ? extraKey(req) : ''
    const key = `${name}:${clientIp(req)}:${extra.toLowerCase()}`
    const bucket = buckets.get(key)

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    bucket.count += 1

    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      res.status(429).json({
        message: `Muitas tentativas. Aguarde ${Math.ceil(retryAfter / 60)} minuto(s) e tente novamente.`,
      })
      return
    }

    next()
  }
}

/** Zera o contador após um login bem-sucedido. */
export function resetRateLimit(name: string, req: Request, extra = ''): void {
  buckets.delete(`${name}:${clientIp(req)}:${extra.toLowerCase()}`)
}
