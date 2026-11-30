import { Router } from 'express'
import { requireAuth } from '../../middleware/auth'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service'

export const notificationsRouter = Router()
notificationsRouter.use(requireAuth)

notificationsRouter.get('/', (req, res) => {
  res.json(listNotifications(req.authUser!.id))
})

notificationsRouter.post('/read-all', (req, res) => {
  const changed = markAllNotificationsRead(req.authUser!.id)
  res.json({ ok: true, changed, ...listNotifications(req.authUser!.id) })
})

notificationsRouter.post('/:id/read', (req, res) => {
  const changed = markNotificationRead(req.params.id, req.authUser!.id)
  if (!changed) {
    res.status(404).json({ message: 'Notificação não encontrada.' })
    return
  }
  res.json({ ok: true, ...listNotifications(req.authUser!.id) })
})
