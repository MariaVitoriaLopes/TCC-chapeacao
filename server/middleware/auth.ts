import type { NextFunction, Request, Response } from 'express'
import { db } from '../db/connection'
import { COOKIE_NAME, verifyToken } from '../utils/auth'

interface UserRow {
  id: string
  name: string
  email: string
  role: 'ADMIN' | 'OPERADOR'
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined
  const payload = token ? verifyToken(token) : null

  if (!payload) {
    res.status(401).json({ message: 'Sessão expirada. Faça login novamente.' })
    return
  }

  const user = db
    .prepare('SELECT id, name, email, role FROM users WHERE id = ?')
    .get(payload.sub) as UserRow | undefined

  if (!user) {
    res.status(401).json({ message: 'Usuário não encontrado.' })
    return
  }

  req.authUser = user
  next()
}
