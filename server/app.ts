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

// Render/Railway entregam HTTPS no proxy e HTTP internamente.
app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'same-origin')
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
  console.error(error)
  res.status(500).json({ message: 'Erro interno do servidor.' })
}
app.use(errorHandler)
