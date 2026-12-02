import bcrypt from 'bcryptjs'
import { db, newId, now } from './connection'
import { migrate } from './migrate'

/**
 * Limpeza operacional + contas de acesso.
 * Remove clientes, veículos, checklists, fotos, assinaturas, notificações e
 * códigos de recuperação. Mantém apenas o administrador demo e as contas
 * abaixo, todas com a senha definida em PASSWORD.
 *
 * Uso: npm run db:reset
 */
const PASSWORD = 'Chapeacao123@'

const ACCOUNTS = [
  { name: 'Fernando Karvat', email: 'fkarvat@gmail.com' },
  { name: 'Arthur Crepaldi', email: 'arthurcrepaldi2017@gmail.com' },
  { name: 'Arthur Galetti', email: 'arthosgaletti@hotmail.com' },
]

const ADMIN_EMAIL = 'admin@chapeacao.com'
const KEEP_EMAILS = [ADMIN_EMAIL, ...ACCOUNTS.map((account) => account.email)]

export function resetSystemData(): void {
  migrate()

  const createdAt = now()
  const passwordHash = bcrypt.hashSync(PASSWORD, 10)

  const upsertUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, created_at)
    VALUES (@id, @name, @email, @passwordHash, 'ADMIN', @createdAt)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash,
      role = 'ADMIN'
  `)

  const placeholders = KEEP_EMAILS.map(() => '?').join(', ')

  const run = db.transaction(() => {
    // Dados operacionais: a ordem respeita as chaves estrangeiras.
    db.exec(`
      DELETE FROM checklist_photos;
      DELETE FROM signatures;
      DELETE FROM checklists;
      DELETE FROM vehicles;
      DELETE FROM clients;
      DELETE FROM notifications;
      DELETE FROM password_resets;
    `)

    // Remove contas antigas que não fazem parte do conjunto atual.
    db.prepare(`DELETE FROM users WHERE email NOT IN (${placeholders})`).run(...KEEP_EMAILS)

    for (const account of ACCOUNTS) {
      upsertUser.run({
        id: newId(),
        name: account.name,
        email: account.email,
        passwordHash,
        createdAt,
      })
    }
  })

  run()

  console.log('Sistema limpo. Contas disponíveis:')
  console.log(`- ${ADMIN_EMAIL} (senha demo original mantida)`)
  for (const account of ACCOUNTS) {
    console.log(`- ${account.email} / ${PASSWORD}`)
  }
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('/reset.ts')) {
  resetSystemData()
}
