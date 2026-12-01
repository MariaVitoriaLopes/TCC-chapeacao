import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'

export const COOKIE_NAME = 'chapeacao_session'

/** Sessão deslizante: o usuário só precisa logar de novo após 7 dias sem acessar. */
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const configuredSecret = process.env.JWT_SECRET?.trim()
if (process.env.NODE_ENV === 'production' && !configuredSecret) {
  throw new Error('JWT_SECRET é obrigatório em produção.')
}

const secret = configuredSecret || 'dev-secret-troque-em-producao'

export interface TokenPayload {
  sub: string
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' })
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, secret)
    if (typeof decoded === 'object' && decoded && typeof decoded.sub === 'string') {
      return { sub: decoded.sub }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Lê a preferência de cookie seguro. `COOKIE_SECURE` é o nome oficial; aceitamos
 * `COOKIE_SEGURO` como apelido para quem configurou em português.
 */
function explicitSecureFlag(): boolean | null {
  const raw = (process.env.COOKIE_SECURE ?? process.env.COOKIE_SEGURO ?? '').trim().toLowerCase()
  if (!raw) return null
  return raw === 'true' || raw === '1' || raw === 'yes' || raw === 'sim'
}

/**
 * Em produção atrás de proxy (Render/Railway) o navegador recebe HTTPS, mas o
 * Express roda em HTTP interno. O cookie seguro é ativado automaticamente em
 * produção ou quando o proxy informa HTTPS; `COOKIE_SECURE=false` desativa
 * (útil para testar via HTTP na rede local).
 */
export function sessionCookieOptions(req?: Request) {
  const forwarded = String(req?.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase()

  const explicit = explicitSecureFlag()
  const secure = explicit ?? (forwarded === 'https' || process.env.NODE_ENV === 'production')

  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  }
}

/** Reemite o cookie de sessão para renovar os 7 dias a cada acesso. */
export function refreshSessionCookie(req: Request, res: Response, userId: string): void {
  res.cookie(COOKIE_NAME, signToken(userId), sessionCookieOptions(req))
}
