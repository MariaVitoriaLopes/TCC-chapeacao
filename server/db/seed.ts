import bcrypt from 'bcryptjs'
import { db, newId, now } from './connection'
import { migrate } from './migrate'

/**
 * Cria apenas a conta de administrador quando o banco está vazio.
 * Nenhum dado operacional (clientes, veículos, checklists) é criado:
 * o sistema começa limpo para receber os registros reais.
 */
export function seedIfEmpty(): void {
  migrate()

  const total = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
  if (total > 0) return

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(
    newId(),
    'Administrador',
    'admin@chapeacao.com',
    bcrypt.hashSync('123456', 10),
    'ADMIN',
    now(),
  )
}
