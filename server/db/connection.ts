import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import Database from 'better-sqlite3'

const dataDir = path.resolve(process.cwd(), 'data')
fs.mkdirSync(dataDir, { recursive: true })

export const db = new Database(path.join(dataDir, 'chapeacao.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

export const newId = (): string => randomUUID()
export const now = (): string => new Date().toISOString()
