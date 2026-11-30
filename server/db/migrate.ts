import { db } from './connection'

/** Bancos criados antes das novas colunas recebem o campo extra sem perder dados. */
function ensureColumn(table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

export function migrate(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'OPERADOR',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      plate TEXT NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      km INTEGER NOT NULL DEFAULT 0,
      fuel_level TEXT NOT NULL DEFAULT 'CHEIO',
      color TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checklists (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'EM_ESPERA',
      current_step INTEGER NOT NULL DEFAULT 1,
      client_name TEXT NOT NULL DEFAULT '',
      contact TEXT NOT NULL DEFAULT '',
      observation TEXT NOT NULL DEFAULT '',
      plate TEXT NOT NULL DEFAULT '',
      brand TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      km INTEGER NOT NULL DEFAULT 0,
      fuel_level TEXT NOT NULL DEFAULT 'CHEIO',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS checklist_photos (
      id TEXT PRIMARY KEY,
      checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
      corner TEXT,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS signatures (
      id TEXT PRIMARY KEY,
      checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      signer_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      signed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'INFO',
      is_read INTEGER NOT NULL DEFAULT 0,
      href TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      purpose TEXT NOT NULL DEFAULT 'RESET',
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_vehicles_client ON vehicles(client_id);
    CREATE INDEX IF NOT EXISTS idx_checklists_client ON checklists(client_id);
    CREATE INDEX IF NOT EXISTS idx_checklists_status ON checklists(status);
    CREATE INDEX IF NOT EXISTS idx_photos_checklist ON checklist_photos(checklist_id);
    CREATE INDEX IF NOT EXISTS idx_signatures_checklist ON signatures(checklist_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_password_resets_hash ON password_resets(token_hash);
  `)

  ensureColumn('password_resets', 'new_email', 'TEXT')

  // Status antigos são convertidos para o novo fluxo de etapas da oficina.
  db.exec(`
    UPDATE checklists SET status = 'EM_ESPERA' WHERE status = 'RASCUNHO';
    UPDATE checklists SET status = 'CHAPEACAO' WHERE status = 'EM_ATENDIMENTO';
    UPDATE checklists SET status = 'MONTAGEM' WHERE status = 'AGUARDANDO_FINALIZACAO';
    UPDATE checklists SET status = 'LAVAGEM' WHERE status = 'CONCLUIDO';
  `)
}
