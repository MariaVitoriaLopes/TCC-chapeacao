import bcrypt from 'bcryptjs'
import { db, newId, now } from './connection'
import { migrate } from './migrate'

/**
 * Contas de acesso + limpeza operacional.
 *
 * - `npm run db:reset` limpa clientes, veículos, checklists, fotos,
 *   assinaturas, notificações e códigos de recuperação, mantendo apenas o
 *   administrador demo e as contas abaixo.
 * - `npm run db:accounts` apenas cria/atualiza as contas abaixo, sem apagar
 *   nenhum dado operacional.
 */
const PASSWORD = 'Chapeacao123@'

const ACCOUNTS = [
  { name: 'Fran Karvat', email: 'fkarvat@gmail.com' },
  { name: 'Arthur Crepaldi', email: 'arthurcrepaldi2017@gmail.com' },
  { name: 'Arthos Galetti', email: 'arthosgaletti@hotmail.com' },
  { name: 'Vivi Ferreira', email: 'vivi_ferreir@hotmail.com' },
]

const ADMIN_EMAIL = 'admin@chapeacao.com'
const KEEP_EMAILS = [ADMIN_EMAIL, ...ACCOUNTS.map((account) => account.email)]

/**
 * Garante que as contas de acesso existam, sem apagar dados e sem alterar a
 * senha de quem já existe. Roda automaticamente no start do servidor, para
 * que um deploy crie as contas em bancos novos ou incompletos.
 */
export function ensureAccounts(): string[] {
  migrate()

  const existing = new Set(
    (db.prepare('SELECT email FROM users').all() as Array<{ email: string }>).map((row) =>
      row.email.trim().toLowerCase(),
    ),
  )
  const missing = ACCOUNTS.filter((account) => !existing.has(account.email.toLowerCase()))
  if (missing.length === 0) return []

  const createdAt = now()
  const passwordHash = bcrypt.hashSync(PASSWORD, 10)

  // DO NOTHING preserva nome e senha de contas que já existam.
  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, created_at)
    VALUES (@id, @name, @email, @passwordHash, 'ADMIN', @createdAt)
    ON CONFLICT(email) DO NOTHING
  `)

  db.transaction(() => {
    for (const account of missing) {
      insertUser.run({
        id: newId(),
        name: account.name,
        email: account.email,
        passwordHash,
        createdAt,
      })
    }
  })()

  return missing.map((account) => account.email)
}

/** Apaga só os dados operacionais. Usuários e senhas são preservados. */
export function clearOperationalData(): void {
  migrate()

  db.transaction(() => {
    // A ordem respeita as chaves estrangeiras.
    db.exec(`
      DELETE FROM checklist_photos;
      DELETE FROM signatures;
      DELETE FROM checklists;
      DELETE FROM vehicles;
      DELETE FROM clients;
      DELETE FROM notifications;
      DELETE FROM password_resets;
    `)
  })()
}

export function resetSystemData({ accountsOnly = false } = {}): void {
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
    if (!accountsOnly) {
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
    }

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

  console.log(accountsOnly ? 'Contas atualizadas:' : 'Sistema limpo. Contas disponíveis:')
  console.log(`- ${ADMIN_EMAIL} (senha demo original mantida)`)
  for (const account of ACCOUNTS) {
    console.log(`- ${account.name} <${account.email}> / ${PASSWORD}`)
  }
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('/reset.ts')) {
  if (process.argv.includes('--data-only')) {
    clearOperationalData()
    console.log('Dados operacionais apagados. Usuários e senhas foram mantidos.')
  } else {
    resetSystemData({ accountsOnly: process.argv.includes('--accounts-only') })
  }
}
