import bcrypt from 'bcryptjs'
import { db, newId, now } from './connection'
import { migrate } from './migrate'
import { notify } from '../modules/notifications/notifications.service'

export function seedIfEmpty(): void {
  migrate()

  const total = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
  if (total > 0) return

  const created = now()
  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
  insertUser.run(
    newId(),
    'Administrador',
    'admin@chapeacao.com',
    bcrypt.hashSync('123456', 10),
    'ADMIN',
    created,
  )

  const insertClient = db.prepare(
    `INSERT INTO clients (id, name, contact, phone, email, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertVehicle = db.prepare(
    `INSERT INTO vehicles (id, client_id, plate, brand, model, km, fuel_level, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertChecklist = db.prepare(`
    INSERT INTO checklists (
      id, client_id, vehicle_id, status, current_step,
      client_name, contact, observation, plate, brand, model, km, fuel_level,
      created_at, updated_at, completed_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `)

  const samples = [
    {
      client: { name: 'Chapecão Auto Center', contact: 'Marcos Silva', phone: '(49) 99999-0001' },
      vehicles: [
        { plate: 'ABC-1D23', brand: 'Ford', model: 'Fiesta 1.6', km: 78200, fuelLevel: '1_2', status: 'LAVAGEM', step: 3, observation: 'Rascunho na porta dianteira esquerda.' },
        { plate: 'XYZ-9K88', brand: 'Chevrolet', model: 'Onix 1.0', km: 45120, fuelLevel: '3_4', status: 'CHAPEACAO', step: 2, observation: 'Barulho ao fechar a porta do motorista.' },
      ],
    },
    {
      client: { name: 'Auto Peças Central', contact: 'Ana Paula', phone: '(49) 98888-2002' },
      vehicles: [
        { plate: 'QWE-5M67', brand: 'Toyota', model: 'Corolla XEi', km: 120400, fuelLevel: 'CHEIO', status: 'MONTAGEM', step: 3, observation: 'Pequeno amasso no para-choque traseiro.' },
      ],
    },
    {
      client: { name: 'Transportadora Sul', contact: 'Carlos Mendes', phone: '(49) 97777-3003' },
      vehicles: [
        { plate: 'JKL-2P34', brand: 'Fiat', model: 'Strada 1.4', km: 63900, fuelLevel: '1_4', status: 'EM_ESPERA', step: 1, observation: '' },
        { plate: 'MNO-8T91', brand: 'Volkswagen', model: 'Gol 1.6', km: 91300, fuelLevel: '1_4', status: 'FINALIZADO', step: 3, observation: 'Funilaria e pintura concluídas.' },
      ],
    },
  ] as const

  const seed = db.transaction(() => {
    for (const sample of samples) {
      const clientId = newId()
      insertClient.run(clientId, sample.client.name, sample.client.contact, sample.client.phone, null, created, created)

      for (const v of sample.vehicles) {
        const vehicleId = newId()
        const checklistId = newId()
        insertVehicle.run(vehicleId, clientId, v.plate, v.brand, v.model, v.km, v.fuelLevel, null, created, created)
        insertChecklist.run(
          checklistId,
          clientId,
          vehicleId,
          v.status,
          v.step,
          sample.client.name,
          sample.client.contact,
          v.observation,
          v.plate,
          v.brand,
          v.model,
          v.km,
          v.fuelLevel,
          created,
          created,
          v.status === 'FINALIZADO' ? created : null,
        )
      }
    }
  })

  seed()

  notify({
    title: 'Bem-vindo à TCC Chapeação',
    body: 'Use o botão Novo Checklist para registrar um atendimento.',
    type: 'INFO',
    href: '/app/checklist',
  })
  notify({
    title: 'Checklists aguardando finalização',
    body: 'Veículos com fotos e assinaturas pendentes aparecem em Configurações → Notificações.',
    type: 'WARNING',
    href: '/app/veiculos',
  })
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('/seed.ts')) {
  seedIfEmpty()
  console.log('Seed concluído. Login: admin@chapeacao.com / 123456')
}
