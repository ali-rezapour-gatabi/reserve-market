#!/usr/bin/env node

import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const databasePath =
  process.argv[2] ??
  process.env.DATABASE_PATH ??
  path.join(process.cwd(), "data", "massage.db");

if (!fs.existsSync(databasePath)) {
  console.error(`Database not found: ${databasePath}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function tableExists(table) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(table),
  );
}

function hasColumn(table, column) {
  if (!tableExists(table)) {
    return false;
  }

  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row) => row.name === column);
}

function addColumn(table, definition) {
  const [column] = definition.split(/\s+/);

  if (hasColumn(table, column)) {
    return false;
  }

  db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  return true;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function normalizePhone(value) {
  let phone = String(value ?? "").replace(/[۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) - 1776),
  );
  phone = phone.replace(/[٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) - 1632),
  );
  phone = phone.replace(/\D/g, "");

  if (phone.startsWith("0098")) {
    return `0${phone.slice(4)}`;
  }

  if (phone.startsWith("98") && phone.length === 12) {
    return `0${phone.slice(2)}`;
  }

  if (phone.startsWith("9") && phone.length === 10) {
    return `0${phone}`;
  }

  return phone;
}

function isValidPhone(phone) {
  return /^09\d{9}$/.test(phone);
}

const applied = [];

function apply(label, action) {
  if (action()) {
    applied.push(label);
  }
}

// Legacy customer column.
apply("customers.referral", () => addColumn("customers", "referral TEXT"));

// Therapist login columns.
apply("therapists.password_hash", () =>
  addColumn("therapists", "password_hash TEXT"),
);
apply("therapists.role", () =>
  addColumn("therapists", "role TEXT NOT NULL DEFAULT 'therapist'"),
);

// Ownership columns.
apply("customers.therapist_id", () =>
  addColumn("customers", "therapist_id INTEGER REFERENCES therapists (id)"),
);
apply("services.therapist_id", () =>
  addColumn("services", "therapist_id INTEGER REFERENCES therapists (id)"),
);
apply("appointments.therapist_id", () =>
  addColumn("appointments", "therapist_id INTEGER REFERENCES therapists (id)"),
);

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
  `);
  applied.push("sessions -> therapist_id");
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

  CREATE TABLE IF NOT EXISTS page_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    address TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    instagram TEXT NOT NULL DEFAULT '',
    hours_json TEXT,
    map_url TEXT NOT NULL DEFAULT '',
    map_embed_url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS landing_page_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id INTEGER NOT NULL UNIQUE,
    image_filename TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_landing_page_services_sort
    ON landing_page_services (sort_order);
`);

apply("page_settings.phone", () =>
  addColumn("page_settings", "phone TEXT NOT NULL DEFAULT ''"),
);
apply("page_settings.instagram", () =>
  addColumn("page_settings", "instagram TEXT NOT NULL DEFAULT ''"),
);
apply("page_settings.hours_json", () =>
  addColumn("page_settings", "hours_json TEXT"),
);
apply("page_settings.map_url", () =>
  addColumn("page_settings", "map_url TEXT NOT NULL DEFAULT ''"),
);
apply("page_settings.map_embed_url", () =>
  addColumn("page_settings", "map_embed_url TEXT NOT NULL DEFAULT ''"),
);

const adminPhone = normalizePhone(process.env.ADMIN_PHONE ?? "");

if (isValidPhone(adminPhone)) {
  const existingAdmin = db
    .prepare("SELECT id FROM therapists WHERE role = 'admin' LIMIT 1")
    .get();

  if (!existingAdmin) {
    const password =
      process.env.ADMIN_PASSWORD?.trim() ||
      process.env.THERAPIST_DEFAULT_PASSWORD ||
      "";
    const passwordHash = password.length >= 4 ? hashPassword(password) : null;
    const fullName = process.env.ADMIN_NAME?.trim() || "مدیر مرکز";
    const now = new Date().toISOString();

    const existing = db
      .prepare("SELECT id, phone, password_hash FROM therapists")
      .all()
      .find((row) => normalizePhone(row.phone) === adminPhone);

    if (existing) {
      db.prepare(
        `UPDATE therapists
         SET name = ?, role = 'admin', is_active = 1, password_hash = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        fullName,
        existing.password_hash?.trim() || passwordHash,
        now,
        existing.id,
      );
      applied.push("first admin (existing therapist promoted)");
    } else {
      db.prepare(
        `INSERT INTO therapists (name, phone, password_hash, role)
         VALUES (?, ?, ?, 'admin')`,
      ).run(fullName, adminPhone, passwordHash);
      applied.push("first admin (created)");
    }
  }
}

db.close();

if (applied.length === 0) {
  console.log(`Already up to date: ${databasePath}`);
} else {
  console.log(`Migration applied to ${databasePath}`);
  for (const item of applied) {
    console.log(`  - ${item}`);
  }
}
