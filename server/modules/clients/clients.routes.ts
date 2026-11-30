import { Router } from 'express'
import { clientSchema } from '../../../shared/schemas'
import type { ChecklistStatus, Client } from '../../../shared/types'
import { db, newId, now } from '../../db/connection'
import { requireAuth } from '../../middleware/auth'

export const clientsRouter = Router()
clientsRouter.use(requireAuth)

interface ClientRow {
  id: string
  name: string
  contact: string
  phone: string
  email: string | null
  created_at: string
  updated_at: string
  vehicles_count: number
  last_status: ChecklistStatus | null
  last_checklist_id: string | null
}

interface ChecklistRow {
  id: string
  status: ChecklistStatus
  current_step: number
  created_at: string
  updated_at: string
}

function toClient(row: ClientRow): Client {
  return {
    id: row.id,
    name: row.name,
    contact: row.contact,
    phone: row.phone,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vehiclesCount: row.vehicles_count,
    lastStatus: row.last_status,
    lastChecklistId: row.last_checklist_id,
  }
}

const clientSelect = `
  SELECT c.*,
    (SELECT COUNT(*) FROM vehicles v WHERE v.client_id = c.id) AS vehicles_count,
    (SELECT cl.status FROM checklists cl WHERE cl.client_id = c.id ORDER BY cl.created_at DESC LIMIT 1) AS last_status,
    (SELECT cl.id FROM checklists cl WHERE cl.client_id = c.id ORDER BY cl.created_at DESC LIMIT 1) AS last_checklist_id
  FROM clients c
`

clientsRouter.get('/', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase()
  const like = `%${search}%`

  const rows = db
    .prepare(
      `${clientSelect}
       WHERE @search = ''
          OR lower(c.name) LIKE @like
          OR lower(c.contact) LIKE @like
          OR lower(c.phone) LIKE @like
          OR lower(c.email) LIKE @like
       ORDER BY c.updated_at DESC`,
    )
    .all({ search, like }) as ClientRow[]

  res.json({ clients: rows.map(toClient) })
})

clientsRouter.get('/:id', (req, res) => {
  const row = db.prepare(`${clientSelect} WHERE c.id = ?`).get(req.params.id) as ClientRow | undefined
  if (!row) {
    res.status(404).json({ message: 'Cliente não encontrado.' })
    return
  }

  const checklists = db
    .prepare(
      `SELECT id, status, current_step, created_at, updated_at
       FROM checklists WHERE client_id = ? ORDER BY created_at DESC`,
    )
    .all(req.params.id) as ChecklistRow[]

  const vehicles = db
    .prepare('SELECT id FROM vehicles WHERE client_id = ? ORDER BY created_at DESC')
    .all(req.params.id) as Array<{ id: string }>

  res.json({
    client: toClient(row),
    checklists: checklists.map((item) => ({
      id: item.id,
      status: item.status,
      currentStep: Math.min(3, Math.max(1, item.current_step)),
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    })),
    vehicles,
  })
})

clientsRouter.post('/', (req, res) => {
  const parsed = clientSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados do cliente.' })
    return
  }

  const { name, contact, phone, email } = parsed.data
  const id = newId()
  const timestamp = now()
  db.prepare(
    `INSERT INTO clients (id, name, contact, phone, email, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, name, contact, phone, email || null, timestamp, timestamp)

  const row = db
    .prepare(`${clientSelect} WHERE c.id = ?`)
    .get(id) as ClientRow
  res.status(201).json({ client: toClient(row) })
})

clientsRouter.put('/:id', (req, res) => {
  const parsed = clientSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados do cliente.' })
    return
  }

  const exists = db.prepare('SELECT id FROM clients WHERE id = ?').get(req.params.id)
  if (!exists) {
    res.status(404).json({ message: 'Cliente não encontrado.' })
    return
  }

  const { name, contact, phone, email } = parsed.data
  db.prepare(
    `UPDATE clients SET name = ?, contact = ?, phone = ?, email = ?, updated_at = ? WHERE id = ?`,
  ).run(name, contact, phone, email || null, now(), req.params.id)

  const row = db.prepare(`${clientSelect} WHERE c.id = ?`).get(req.params.id) as ClientRow
  res.json({ client: toClient(row) })
})
