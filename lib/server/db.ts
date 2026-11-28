import Database from "better-sqlite3"
import fs from "node:fs"
import path from "node:path"

import { isValidPhone, normalizePhone } from "@/lib/phone"
import { hashPassword } from "@/lib/server/password"

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  referral TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers (phone);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  price INTEGER NOT NULL CHECK (price >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS therapists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  specialty TEXT,
  phone TEXT,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT,
  customer_id INTEGER NOT NULL,
  service_id INTEGER,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'completed', 'cancelled', 'no_show')
  ),
  notes TEXT,
  referral TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  therapist_id INTEGER REFERENCES therapists (id),
  FOREIGN KEY (customer_id) REFERENCES customers (id),
  FOREIGN KEY (service_id) REFERENCES services (id),
  CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS appointment_services (
  appointment_id INTEGER NOT NULL,
  service_id INTEGER NOT NULL,
  PRIMARY KEY (appointment_id, service_id),
  FOREIGN KEY (appointment_id) REFERENCES appointments (id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services (id)
);

CREATE INDEX IF NOT EXISTS idx_appointments_start_at
  ON appointments (start_at);

CREATE INDEX IF NOT EXISTS idx_appointments_slug
  ON appointments (slug);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'staff')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
  ON sessions (token_hash);

CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
  ON sessions (expires_at);
`

type GlobalWithDatabase = typeof globalThis & {
  __massageDatabase?: Database.Database
}

const globalForDatabase = globalThis as GlobalWithDatabase

export function getDatabase() {
  if (globalForDatabase.__massageDatabase) {
    return globalForDatabase.__massageDatabase
  }

  const databasePath =
    process.env.DATABASE_PATH ??
    path.join(process.cwd(), "data", "massage.db")

  fs.mkdirSync(path.dirname(databasePath), { recursive: true })

  const database = new Database(databasePath)
  database.pragma("journal_mode = WAL")
  database.pragma("foreign_keys = ON")
  database.exec(SCHEMA)
  migrateLegacyDatabase(database)
  seedAdminUser(database)

  globalForDatabase.__massageDatabase = database

  return database
}

function seedAdminUser(database: Database.Database) {
  const row = database
    .prepare("SELECT COUNT(*) AS count FROM users")
    .get() as { count: number }

  if (row.count > 0) {
    return
  }

  const configuredPhone = normalizePhone(process.env.ADMIN_PHONE ?? "")
  const configuredPassword = process.env.ADMIN_PASSWORD ?? ""
  const phone = isValidPhone(configuredPhone)
    ? configuredPhone
    : "09120000000"
  const password =
    configuredPassword.length >= 4 ? configuredPassword : "admin1234"
  const fullName = process.env.ADMIN_NAME ?? "مدیر مرکز"

  database
    .prepare(
      "INSERT INTO users (full_name, phone, password_hash, role) VALUES (?, ?, ?, 'admin')"
    )
    .run(fullName, phone, hashPassword(password))
}

function migrateLegacyDatabase(database: Database.Database) {
  const columns = database
    .prepare("PRAGMA table_info(customers)")
    .all() as { name: string }[]

  if (columns.some((column) => column.name === "referral")) {
    return
  }

  database.exec(`
    ALTER TABLE customers ADD COLUMN referral TEXT;

    UPDATE customers
    SET referral = (
      SELECT a.referral
      FROM appointments a
      WHERE a.customer_id = customers.id
        AND a.referral IS NOT NULL
        AND TRIM(a.referral) <> ''
      ORDER BY a.start_at DESC
      LIMIT 1
    )
    WHERE EXISTS (
      SELECT 1
      FROM appointments a
      WHERE a.customer_id = customers.id
        AND a.referral IS NOT NULL
        AND TRIM(a.referral) <> ''
    );
  `)
}
