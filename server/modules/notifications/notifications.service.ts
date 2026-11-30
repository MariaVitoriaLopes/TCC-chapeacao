import type { Notification, NotificationType, NotificationsResponse } from '../../../shared/types'
import { db, newId, now } from '../../db/connection'

interface NotificationRow {
  id: string
  user_id: string | null
  title: string
  body: string
  type: NotificationType
  is_read: number
  href: string | null
  created_at: string
}

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    type: row.type,
    read: row.is_read === 1,
    href: row.href,
    createdAt: row.created_at,
  }
}

export function notify(input: {
  title: string
  body: string
  type?: NotificationType
  href?: string | null
  userId?: string | null
}): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, title, body, type, is_read, href, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    newId(),
    input.userId ?? null,
    input.title,
    input.body,
    input.type ?? 'INFO',
    input.href ?? null,
    now(),
  )
}

export function listNotifications(userId: string): NotificationsResponse {
  const rows = db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id IS NULL OR user_id = ?
       ORDER BY created_at DESC LIMIT 60`,
    )
    .all(userId) as NotificationRow[]

  const unread = db
    .prepare(
      `SELECT COUNT(*) AS n FROM notifications
       WHERE is_read = 0 AND (user_id IS NULL OR user_id = ?)`,
    )
    .get(userId) as { n: number }

  return { notifications: rows.map(toNotification), unreadCount: unread.n }
}

export function markNotificationRead(id: string, userId: string): boolean {
  const result = db
    .prepare(
      `UPDATE notifications SET is_read = 1
       WHERE id = ? AND (user_id IS NULL OR user_id = ?)`,
    )
    .run(id, userId)
  return result.changes > 0
}

export function markAllNotificationsRead(userId: string): number {
  const result = db
    .prepare(
      `UPDATE notifications SET is_read = 1
       WHERE is_read = 0 AND (user_id IS NULL OR user_id = ?)`,
    )
    .run(userId)
  return result.changes
}
