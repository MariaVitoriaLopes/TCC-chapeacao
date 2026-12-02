import { Router } from 'express'
import {
  createChecklistSchema,
  patchChecklistSchema,
  photoSchema,
  signatureSchema,
} from '../../../shared/schemas'
import {
  STATUS_LABELS,
  type Checklist,
  type ChecklistStatus,
  type ChecklistSummary,
  type FuelLevel,
  type PhotoCorner,
  type SignatureKind,
} from '../../../shared/types'
import { db, newId, now } from '../../db/connection'
import { requireAuth } from '../../middleware/auth'
import { notify } from '../notifications/notifications.service'

export const checklistsRouter = Router()
checklistsRouter.use(requireAuth)

interface ChecklistRow {
  id: string
  client_id: string
  vehicle_id: string | null
  status: ChecklistStatus
  current_step: number
  client_name: string
  contact: string
  observation: string
  plate: string
  brand: string
  model: string
  km: number
  fuel_level: FuelLevel
  created_at: string
  updated_at: string
  completed_at: string | null
}

interface BlobRow {
  id: string
  mime_type: string
  data: Buffer
}

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_PHOTO_BYTES = 6 * 1024 * 1024
const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024

/**
 * Confere os bytes iniciais do arquivo. Sem isso, qualquer conteúdo poderia ser
 * enviado apenas dizendo `data:image/png` no cabeçalho.
 */
function imageMimeFromBuffer(data: Buffer): string | null {
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg'
  }
  if (data.length >= 6 && data.subarray(0, 4).toString('ascii') === 'GIF8') {
    return 'image/gif'
  }
  if (
    data.length >= 12 &&
    data.subarray(0, 4).toString('ascii') === 'RIFF' &&
    data.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

function toDataUrl(row: BlobRow): string {
  // Só devolve MIME de imagem raster; qualquer outro valor cai para JPEG seguro.
  const mime = ALLOWED_MIME.has(row.mime_type) ? row.mime_type : 'image/jpeg'
  return `data:${mime};base64,${Buffer.from(row.data).toString('base64')}`
}

function blobFromDataUrl(dataUrl: string): { mime: string; data: Buffer } {
  const [header, base64] = dataUrl.split(',', 2)
  const mime = header?.match(/^data:([^;]+)/)?.[1]?.toLowerCase() || 'application/octet-stream'
  return { mime, data: Buffer.from(base64 ?? '', 'base64') }
}

function getRow(id: string): ChecklistRow | undefined {
  return db.prepare('SELECT * FROM checklists WHERE id = ?').get(id) as ChecklistRow | undefined
}

function getDetail(id: string): Checklist | undefined {
  const row = getRow(id)
  if (!row) return undefined

  const photos = db
    .prepare('SELECT id, corner, mime_type, data, created_at FROM checklist_photos WHERE checklist_id = ? ORDER BY created_at')
    .all(id) as Array<BlobRow & { corner: PhotoCorner; created_at: string }>

  const signatures = db
    .prepare('SELECT id, kind, signer_name, mime_type, data, signed_at FROM signatures WHERE checklist_id = ? ORDER BY signed_at')
    .all(id) as Array<BlobRow & { kind: SignatureKind; signer_name: string; signed_at: string }>

  return {
    id: row.id,
    clientId: row.client_id,
    vehicleId: row.vehicle_id,
    status: row.status,
    currentStep: Math.min(3, Math.max(1, row.current_step)) as 1 | 2 | 3,
    recebimento: {
      clientName: row.client_name,
      contact: row.contact,
      observation: row.observation,
    },
    veiculo: {
      plate: row.plate,
      brand: row.brand,
      model: row.model,
      km: row.km,
      fuelLevel: row.fuel_level,
    },
    finalizacao: {
      photos: photos.map((p) => ({
        id: p.id,
        corner: p.corner,
        dataUrl: toDataUrl(p),
        createdAt: p.created_at,
      })),
      signatures: signatures.map((s) => ({
        id: s.id,
        kind: s.kind,
        signerName: s.signer_name,
        dataUrl: toDataUrl(s),
        signedAt: s.signed_at,
      })),
    },
    clientName: row.client_name,
    plate: row.plate,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  }
}

checklistsRouter.get('/', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase()
  const status = String(req.query.status ?? '')
  const conditions: string[] = []
  const params: Record<string, string> = { like: `%${search}%`, status }

  if (search) {
    conditions.push('(lower(client_name) LIKE @like OR lower(plate) LIKE @like OR lower(contact) LIKE @like)')
  }
  if (status) conditions.push('status = @status')

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = db
    .prepare(`SELECT * FROM checklists ${where} ORDER BY updated_at DESC`)
    .all(params) as ChecklistRow[]

  const summaries: ChecklistSummary[] = rows.map((r) => ({
    id: r.id,
    status: r.status,
    currentStep: Math.min(3, Math.max(1, r.current_step)) as 1 | 2 | 3,
    clientName: r.client_name,
    plate: r.plate,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  res.json({ checklists: summaries })
})

checklistsRouter.post('/', (req, res) => {
  const parsed = createChecklistSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados do checklist.' })
    return
  }

  const input = parsed.data
  let clientId = input.clientId ?? ''
  let vehicleId = input.vehicleId ?? ''

  const create = db.transaction(() => {
    const draftName = input.newClient?.name || input.recebimento?.clientName || 'Cliente sem nome'
    const draftContact = input.newClient?.contact || input.recebimento?.contact || ''
    const draftPhone = input.newClient?.phone || input.recebimento?.contact || ''
    if (!clientId) {
      clientId = newId()
      const timestamp = now()
      db.prepare(
        `INSERT INTO clients (id, name, contact, phone, email, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?)`,
      ).run(clientId, draftName, draftContact, draftPhone, timestamp, timestamp)
    }

    const client = db.prepare('SELECT name FROM clients WHERE id = ?').get(clientId) as { name: string } | undefined
    if (!client) throw new Error('Cliente não encontrado')

    if (!vehicleId && input.newVehicle) {
      vehicleId = newId()
      const timestamp = now()
      const v = input.newVehicle
      db.prepare(
        `INSERT INTO vehicles (id, client_id, plate, brand, model, km, fuel_level, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      ).run(vehicleId, clientId, v.plate, v.brand, v.model, v.km, v.fuelLevel, timestamp, timestamp)
    }

    const vehicle = vehicleId
      ? (db.prepare('SELECT plate, brand, model, km, fuel_level FROM vehicles WHERE id = ?').get(vehicleId) as
          | { plate: string; brand: string; model: string; km: number; fuel_level: FuelLevel }
          | undefined)
      : undefined

    const reception = input.recebimento ?? {
      clientName: input.newClient?.name ?? client.name,
      contact: input.newClient?.contact ?? '',
      observation: input.newClient?.observation ?? '',
    }

    const id = newId()
    const timestamp = now()
    db.prepare(
      `INSERT INTO checklists (
        id, client_id, vehicle_id, status, current_step,
        client_name, contact, observation, plate, brand, model, km, fuel_level,
        created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, 'EM_ESPERA', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      id,
      clientId,
      vehicleId || null,
      reception.clientName,
      reception.contact,
      reception.observation || '',
      vehicle?.plate ?? '',
      vehicle?.brand ?? '',
      vehicle?.model ?? '',
      vehicle?.km ?? 0,
      vehicle?.fuel_level ?? 'CHEIO',
      timestamp,
      timestamp,
    )
    return id
  })

  try {
    const id = create()
    const detail = getDetail(id)
    notify({
      title: 'Novo checklist iniciado',
      body: `${detail?.clientName || 'Cliente sem nome'} · ${detail?.plate || 'veículo não informado'}`,
      type: 'INFO',
      href: `/app/checklist/${id}`,
    })
    res.status(201).json({ checklist: detail })
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Não foi possível criar o checklist.' })
  }
})

checklistsRouter.get('/:id', (req, res) => {
  const checklist = getDetail(req.params.id)
  if (!checklist) {
    res.status(404).json({ message: 'Checklist não encontrado.' })
    return
  }
  res.json({ checklist })
})

checklistsRouter.patch('/:id', (req, res) => {
  const current = getRow(req.params.id)
  if (!current) {
    res.status(404).json({ message: 'Checklist não encontrado.' })
    return
  }

  const parsed = patchChecklistSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Verifique os dados enviados.' })
    return
  }

  const input = parsed.data
  const timestamp = now()
  const clientName = input.recebimento?.clientName ?? current.client_name
  const contact = input.recebimento?.contact ?? current.contact
  const observation = input.recebimento?.observation ?? current.observation
  const plate = input.veiculo?.plate ?? current.plate
  const brand = input.veiculo?.brand ?? current.brand
  const model = input.veiculo?.model ?? current.model
  const km = input.veiculo?.km ?? current.km
  const fuelLevel = input.veiculo?.fuelLevel ?? current.fuel_level
  const status = input.status ?? current.status
  const currentStep = input.currentStep ?? current.current_step

  const update = db.transaction(() => {
    // Mantém o cadastro de cliente alinhado ao que foi digitado no checklist.
    if (input.recebimento) {
      const clientRow = db.prepare('SELECT phone FROM clients WHERE id = ?').get(current.client_id) as
        | { phone: string }
        | undefined
      const phone = /\d{8,}/.test(contact) ? contact : clientRow?.phone || ''
      db.prepare(
        `UPDATE clients SET name = ?, contact = ?, phone = ?, updated_at = ? WHERE id = ?`,
      ).run(clientName || 'Cliente sem nome', contact, phone, timestamp, current.client_id)
    }

    // Salva os dados do veículo mesmo em rascunho parcial (placa/modelo em branco).
    if (input.veiculo && current.vehicle_id) {
      db.prepare(
        `UPDATE vehicles SET plate = ?, brand = ?, model = ?, km = ?, fuel_level = ?, updated_at = ? WHERE id = ?`,
      ).run(plate, brand, model, km, fuelLevel, timestamp, current.vehicle_id)
    } else if (
      input.veiculo &&
      !current.vehicle_id &&
      (plate || brand || model || km > 0)
    ) {
      const vehicleId = newId()
      db.prepare(
        `INSERT INTO vehicles (id, client_id, plate, brand, model, km, fuel_level, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      ).run(vehicleId, current.client_id, plate, brand, model, km, fuelLevel, timestamp, timestamp)
      db.prepare('UPDATE checklists SET vehicle_id = ? WHERE id = ?').run(vehicleId, current.id)
    }

    db.prepare(
      `UPDATE checklists SET
        status = ?, current_step = ?, client_name = ?, contact = ?, observation = ?,
        plate = ?, brand = ?, model = ?, km = ?, fuel_level = ?, updated_at = ?,
        completed_at = ?
       WHERE id = ?`,
    ).run(
      status,
      currentStep,
      clientName,
      contact,
      observation,
      plate,
      brand,
      model,
      km,
      fuelLevel,
      timestamp,
      status === 'FINALIZADO' ? current.completed_at ?? timestamp : null,
      current.id,
    )
  })

  update()

  if (status !== current.status) {
    notify({
      title: 'Checklist atualizado',
      body: `${clientName || 'Cliente sem nome'} · ${plate || 'sem placa'} → ${STATUS_LABELS[status]}`,
      type: status === 'FINALIZADO' ? 'SUCCESS' : status === 'EM_ESPERA' ? 'WARNING' : 'INFO',
      href: `/app/checklist/${current.id}`,
    })
  }

  res.json({ checklist: getDetail(current.id) })
})

checklistsRouter.post('/:id/photos', (req, res) => {
  const parsed = photoSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Foto inválida.' })
    return
  }
  if (!getRow(req.params.id)) {
    res.status(404).json({ message: 'Checklist não encontrado.' })
    return
  }

  const { data } = blobFromDataUrl(parsed.data.dataUrl)
  if (!data.length) {
    res.status(400).json({ message: 'Imagem vazia.' })
    return
  }
  const mime = imageMimeFromBuffer(data)
  if (!mime) {
    res.status(415).json({ message: 'Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.' })
    return
  }
  if (data.length > MAX_PHOTO_BYTES) {
    res.status(413).json({ message: 'Imagem muito grande. Use uma foto de até 6 MB.' })
    return
  }

  const corner = parsed.data.corner ?? null

  const save = db.transaction(() => {
    if (corner) {
      // Foto de canto específico: substitui a existente para aquele canto.
      db.prepare('DELETE FROM checklist_photos WHERE checklist_id = ? AND corner = ?').run(req.params.id, corner)
    }
    db.prepare(
      `INSERT INTO checklist_photos (id, checklist_id, corner, mime_type, data, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(newId(), req.params.id, corner, mime, data, now())
  })

  save()
  res.status(201).json({ checklist: getDetail(req.params.id) })
})

checklistsRouter.delete('/:id/photos/:photoId', (req, res) => {
  db.prepare('DELETE FROM checklist_photos WHERE id = ? AND checklist_id = ?').run(req.params.photoId, req.params.id)
  res.json({ checklist: getDetail(req.params.id) })
})

checklistsRouter.post('/:id/signatures', (req, res) => {
  const parsed = signatureSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Assinatura inválida.' })
    return
  }
  if (!getRow(req.params.id)) {
    res.status(404).json({ message: 'Checklist não encontrado.' })
    return
  }

  const { data } = blobFromDataUrl(parsed.data.dataUrl)
  if (!data.length) {
    res.status(400).json({ message: 'Assinatura vazia.' })
    return
  }
  const mime = imageMimeFromBuffer(data)
  if (!mime) {
    res.status(415).json({ message: 'Formato de assinatura não suportado.' })
    return
  }
  if (data.length > MAX_SIGNATURE_BYTES) {
    res.status(413).json({ message: 'Assinatura muito grande.' })
    return
  }

  const save = db.transaction(() => {
    db.prepare('DELETE FROM signatures WHERE checklist_id = ? AND kind = ?').run(req.params.id, parsed.data.kind)
    db.prepare(
      `INSERT INTO signatures (id, checklist_id, kind, signer_name, mime_type, data, signed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(newId(), req.params.id, parsed.data.kind, parsed.data.signerName, mime, data, now())
  })

  save()
  res.status(201).json({ checklist: getDetail(req.params.id) })
})
