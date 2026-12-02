import fs from 'node:fs'
import path from 'node:path'
import express, { type ErrorRequestHandler } from 'express'
import cookieParser from 'cookie-parser'
import { authRouter } from './modules/auth/auth.routes'
import { clientsRouter } from './modules/clients/clients.routes'
import { vehiclesRouter } from './modules/vehicles/vehicles.routes'
import { checklistsRouter } from './modules/checklists/checklists.routes'
import { notificationsRouter } from './modules/notifications/notifications.routes'

export const app = express()

const isProduction = process.env.NODE_ENV === 'production'

// Render/Railway entregam HTTPS no proxy e HTTP internamente.
app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-DNS-Prefetch-Control', 'off')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()')

  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    // O tema é aplicado por /theme-init.js (arquivo externo) para não exigir inline.
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
  ]
  // Só força HTTPS em produção; em desenvolvimento local o app roda em HTTP.
  if (isProduction) csp.push('upgrade-insecure-requests')
  res.setHeader('Content-Security-Policy', csp.join('; '))

  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  next()
})

// Nenhuma resposta de API deve ficar em cache (dados de clientes e sessão).
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  res.setHeader('Pragma', 'no-cache')
  res.setHeader('Expires', '0')
  next()
})

app.use(express.json({ limit: '12mb' }))
app.use(cookieParser())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'chapeacao-api' })
})

app.use('/api/auth', authRouter)
app.use('/api/clients', clientsRouter)
app.use('/api/vehicles', vehiclesRouter)
app.use('/api/checklists', checklistsRouter)
app.use('/api/notifications', notificationsRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Rota não encontrada.' })
})

const distDir = path.resolve(process.cwd(), 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      next()
      return
    }
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // Corpo JSON inválido ou grande demais: responde sem expor detalhes internos.
  if (error && typeof error === 'object' && 'type' in error) {
    const type = (error as { type?: string }).type
    if (type === 'entity.parse.failed') {
      res.status(400).json({ message: 'Dados inválidos na requisição.' })
      return
    }
    if (type === 'entity.too.large') {
      res.status(413).json({ message: 'Conteúdo grande demais.' })
      return
    }
  }

  console.error(error)
  res.status(500).json({ message: 'Erro interno do servidor.' })
}
app.use(errorHandler)
