import type { Request } from 'express'
import jwt from 'jsonwebtoken'

export const COOKIE_NAME = 'chapeacao_session'

const secret = process.env.JWT_SECRET || 'dev-secret-troque-em-producao'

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
 * Em produção atrás de proxy (Render/Railway) o navegador recebe HTTPS, mas o
 * Express roda em HTTP interno. Usar `secure` fixo quebrava o cookie e impedia
 * entrar novamente após sair. Respeitamos o proxy e uma opção explícita.
 */
export function sessionCookieOptions(req?: Request) {
  const forwarded = String(req?.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase()

  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true' || forwarded === 'https',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  }
}
