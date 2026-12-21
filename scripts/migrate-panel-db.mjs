#!/usr/bin/env node
/**
 * Applies the panel database changes for therapist login, roles and
 * per-therapist ownership to an existing SQLite database.
 *
 * Safe to run more than once. Usage:
 *
 *   node scripts/migrate-panel-db.mjs [path/to/database.db]
 *
 * If no path is given, DATABASE_PATH or ./data/massage.db is used.
 * When ADMIN_PHONE (and optionally ADMIN_NAME / ADMIN_PASSWORD) is set,
 * the first admin therapist is created if the database has none.
 */
import { randomBytes, scryptSync } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import Database from "better-sqlite3"

const databasePath =
  process.argv[2] ??
  process.env.DATABASE_PATH ??
  path.join(process.cwd(), "data", "massage.db")

if (!fs.existsSync(databasePath)) {
  console.error(`Database not found: ${databasePath}`)
  process.exit(1)
}

fs.mkdirSync(path.dirname(databasePath), { recursive: true })

const db = new Database(databasePath)
db.pragma("journal_mode = WAL")
db.pragma("foreign_keys = ON")

function tableExists(table) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(table)
  )
}

function hasColumn(table, column) {
  if (!tableExists(table)) {
    return false
  }

  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row) => row.name === column)
}

function addColumn(table, definition) {
  const [column] = definition.split(/\s+/)

  if (hasColumn(table, column)) {
    return false
  }

  db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`)
  return true
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex")
  const hash = scryptSync(password, salt, 64).toString("hex")
  return `${salt}:${hash}`
}

function normalizePhone(value) {
  let phone = String(value ?? "").replace(/[۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) - 1776)
  )
  phone = phone.replace(/[٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) - 1632)
  )
  phone = phone.replace(/\D/g, "")

  if (phone.startsWith("0098")) {
    return `0${phone.slice(4)}`
  }

  if (phone.startsWith("98") && phone.length === 12) {
    return `0${phone.slice(2)}`
  }

  if (phone.startsWith("9") && phone.length === 10) {
    return `0${phone}`
  }

  return phone
}

function isValidPhone(phone) {
  return /^09\d{9}$/.test(phone)
}

const applied = []

function apply(label, action) {
  if (action()) {
    applied.push(label)
  }
}

// Legacy customer column.
apply("customers.referral", () =>
  addColumn("customers", "referral TEXT")
)

// Therapist login columns.
apply("therapists.password_hash", () =>
  addColumn("therapists", "password_hash TEXT")
)
apply("therapists.role", () =>
  addColumn("therapists", "role TEXT NOT NULL DEFAULT 'therapist'")
)

// Ownership columns.
apply("customers.therapist_id", () =>
  addColumn("customers", "therapist_id INTEGER REFERENCES therapists (id)")
)
apply("services.therapist_id", () =>
  addColumn("services", "therapist_id INTEGER REFERENCES therapists (id)")
)
apply("appointments.therapist_id", () =>
  addColumn("appointments", "therapist_id INTEGER REFERENCES therapists (id)")
)

// Sessions used to belong to the old `users` table. They cannot be carried
// over to therapist sessions, so rebuild the table and log everybody out.
if (tableExists("sessions") && hasColumn("sessions", "user_id")) {
  db.exec(`
    DROP TABLE sessions;

    CREATE TABLE sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      therapist_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (therapist_id) REFERENCES therapists (id) ON DELETE CASCADE
    );
  `)
  applied.push("sessions -> therapist_id")
}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_customers_therapist
    ON customers (therapist_id);

  CREATE INDEX IF NOT EXISTS idx_services_therapist
    ON services (therapist_id);

  CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
    ON sessions (token_hash);

  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
    ON sessions (expires_at);
`)

// Optional first-admin seed.
const adminPhone = normalizePhone(process.env.ADMIN_PHONE ?? "")

if (isValidPhone(adminPhone)) {
  const existingAdmin = db
    .prepare("SELECT id FROM therapists WHERE role = 'admin' LIMIT 1")
    .get()

  if (!existingAdmin) {
    const password =
      process.env.ADMIN_PASSWORD?.trim() ||
      process.env.THERAPIST_DEFAULT_PASSWORD ||
      ""
    const passwordHash = password.length >= 4 ? hashPassword(password) : null
    const fullName = process.env.ADMIN_NAME?.trim() || "مدیر مرکز"
    const now = new Date().toISOString()

    const existing = db
      .prepare("SELECT id, phone, password_hash FROM therapists")
      .all()
      .find((row) => normalizePhone(row.phone) === adminPhone)

    if (existing) {
      db.prepare(
        `UPDATE therapists
         SET name = ?, role = 'admin', is_active = 1, password_hash = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        fullName,
        existing.password_hash?.trim() || passwordHash,
        now,
        existing.id
      )
      applied.push("first admin (existing therapist promoted)")
    } else {
      db.prepare(
        `INSERT INTO therapists (name, phone, password_hash, role)
         VALUES (?, ?, ?, 'admin')`
      ).run(fullName, adminPhone, passwordHash)
      applied.push("first admin (created)")
    }
  }
}

db.close()

if (applied.length === 0) {
  console.log(`Already up to date: ${databasePath}`)
} else {
  console.log(`Migration applied to ${databasePath}`)
  for (const item of applied) {
    console.log(`  - ${item}`)
  }
}
