import { Router } from 'express'
import { vehicleSchema } from '../../../shared/schemas'
import type { ChecklistStatus, FuelLevel, Vehicle } from '../../../shared/types'
import { db, newId, now } from '../../db/connection'
import { requireAuth } from '../../middleware/auth'

export const vehiclesRouter = Router()
vehiclesRouter.use(requireAuth)

interface VehicleRow {
  id: string
  client_id: string
  client_name: string
  plate: string
  brand: string
  model: string
  km: number
  fuel_level: FuelLevel
  color: string | null
  created_at: string
  updated_at: string
  checklist_id: string | null
  status: ChecklistStatus | null
}

const vehicleSelect = `
  SELECT v.*, c.name AS client_name,
    (SELECT cl.id FROM checklists cl WHERE cl.vehicle_id = v.id ORDER BY cl.created_at DESC LIMIT 1) AS checklist_id,
    (SELECT cl.status FROM checklists cl WHERE cl.vehicle_id = v.id ORDER BY cl.created_at DESC LIMIT 1) AS status
  FROM vehicles v
  JOIN clients c ON c.id = v.client_id
`

function toVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    plate: row.plate,
    brand: row.brand,
    model: row.model,
    km: row.km,
    fuelLevel: row.fuel_level,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: row.status,
    checklistId: row.checklist_id,
  }
}

vehiclesRouter.get('/', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase()
  const status = String(req.query.status ?? '')
  const conditions: string[] = []
  const params: Record<string, string> = { like: `%${search}%`, status }

  if (search) {
    conditions.push(
      '(lower(v.plate) LIKE @like OR lower(v.model) LIKE @like OR lower(v.brand) LIKE @like OR lower(c.name) LIKE @like)',
    )
  }
  if (status) {
    conditions.push(
      'EXISTS (SELECT 1 FROM checklists cl WHERE cl.vehicle_id = v.id AND cl.status = @status)',
    )
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = db.prepare(`${vehicleSelect} ${where} ORDER BY v.updated_at DESC`).all(params) as VehicleRow[]

  res.json({ vehicles: rows.map(toVehicle) })
})

vehiclesRouter.get('/:id', (req, res) => {
  const row = db.prepare(`${vehicleSelect} WHERE v.id = ?`).get(req.params.id) as VehicleRow | undefined
  if (!row) {
    res.status(404).json({ message: 'Veículo não encontrado.' })
    return
  }

  const checklists = db
    .prepare(
      `SELECT id, status, current_step, created_at, updated_at
       FROM checklists WHERE vehicle_id = ? ORDER BY created_at DESC`,
    )
    .all(req.params.id) as Array<{
    id: string
    status: ChecklistStatus
    current_step: number
    created_at: string
    updated_at: string
  }>

  res.json({
    vehicle: toVehicle(row),
    checklists: checklists.map((c) => ({
      id: c.id,
      status: c.status,
      currentStep: c.current_step,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
  })
})

vehiclesRouter.post('/', (req, res) => {
  const parsed = vehicleSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados do veículo.' })
    return
  }

  const client = db.prepare('SELECT id FROM clients WHERE id = ?').get(parsed.data.clientId)
  if (!client) {
    res.status(400).json({ message: 'Cliente não encontrado.' })
    return
  }

  const id = newId()
  const timestamp = now()
  const { clientId, plate, brand, model, km, fuelLevel, color } = parsed.data
  db.prepare(
    `INSERT INTO vehicles (id, client_id, plate, brand, model, km, fuel_level, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, clientId, plate, brand, model, km, fuelLevel, color || null, timestamp, timestamp)

  const row = db.prepare(`${vehicleSelect} WHERE v.id = ?`).get(id) as VehicleRow
  res.status(201).json({ vehicle: toVehicle(row) })
})

vehiclesRouter.put('/:id', (req, res) => {
  const parsed = vehicleSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados do veículo.' })
    return
  }

  const exists = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(req.params.id)
  if (!exists) {
    res.status(404).json({ message: 'Veículo não encontrado.' })
    return
  }

  const { plate, brand, model, km, fuelLevel, color } = parsed.data
  db.prepare(
    `UPDATE vehicles SET plate = ?, brand = ?, model = ?, km = ?, fuel_level = ?, color = ?, updated_at = ?
     WHERE id = ?`,
  ).run(plate, brand, model, km, fuelLevel, color || null, now(), req.params.id)

  const row = db.prepare(`${vehicleSelect} WHERE v.id = ?`).get(req.params.id) as VehicleRow
  res.json({ vehicle: toVehicle(row) })
})
