import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

import { isValidPhone, normalizePhone } from "@/lib/phone";
import { hashPassword } from "@/lib/server/password";

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  referral TEXT,
  therapist_id INTEGER REFERENCES therapists (id),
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
  therapist_id INTEGER REFERENCES therapists (id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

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

CREATE TABLE IF NOT EXISTS therapists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  specialty TEXT,
  phone TEXT,
  description TEXT,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'therapist' CHECK (role IN ('admin', 'therapist')),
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

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  therapist_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (therapist_id) REFERENCES therapists (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
  ON sessions (token_hash);

CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
  ON sessions (expires_at);
`;

type GlobalWithDatabase = typeof globalThis & {
  __massageDatabase?: Database.Database;
};

const globalForDatabase = globalThis as GlobalWithDatabase;

export function resolveDatabasePath() {
  const configured = process.env.DATABASE_PATH?.trim();

  return configured
    ? path.resolve(configured)
    : path.join(process.cwd(), "data", "massage.db");
}

export function getDatabase() {
  if (globalForDatabase.__massageDatabase) {
    return globalForDatabase.__massageDatabase;
  }

  const databasePath = resolveDatabasePath();

  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const database = new Database(databasePath, { timeout: 5000 });

  try {
    database.pragma("journal_mode = WAL");
    database.pragma("foreign_keys = ON");
    database.pragma("busy_timeout = 5000");
    database.exec(SCHEMA);
    migrateLegacyDatabase(database);
    migrateTherapistAuth(database);
    migrateMultiTenant(database);
    migratePageSettings(database);
    seedAdminTherapist(database);
  } catch (error) {
    database.close();
    throw error;
  }

  globalForDatabase.__massageDatabase = database;

  return database;
}

function columnNames(database: Database.Database, table: string) {
  return (
    database.prepare(`PRAGMA table_info(${table})`).all() as {
      name: string;
    }[]
  ).map((column) => column.name);
}

function migrateMultiTenant(database: Database.Database) {
  const therapistColumns = columnNames(database, "therapists");

  if (!therapistColumns.includes("role")) {
    database.exec(
      "ALTER TABLE therapists ADD COLUMN role TEXT NOT NULL DEFAULT 'therapist'",
    );
  }

  if (!columnNames(database, "customers").includes("therapist_id")) {
    database.exec(
      "ALTER TABLE customers ADD COLUMN therapist_id INTEGER REFERENCES therapists (id)",
    );
  }

  if (!columnNames(database, "services").includes("therapist_id")) {
    database.exec(
      "ALTER TABLE services ADD COLUMN therapist_id INTEGER REFERENCES therapists (id)",
    );
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_customers_therapist
      ON customers (therapist_id);

    CREATE INDEX IF NOT EXISTS idx_services_therapist
      ON services (therapist_id);
  `);
}

function migratePageSettings(database: Database.Database) {
  const pageColumns = columnNames(database, "page_settings");
  const additions: [string, string][] = [
    ["phone", "phone TEXT NOT NULL DEFAULT ''"],
    ["instagram", "instagram TEXT NOT NULL DEFAULT ''"],
    ["hours_json", "hours_json TEXT"],
    ["map_url", "map_url TEXT NOT NULL DEFAULT ''"],
    ["map_embed_url", "map_embed_url TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [column, definition] of additions) {
    if (!pageColumns.includes(column)) {
      database.exec(`ALTER TABLE page_settings ADD COLUMN ${definition}`);
    }
  }
}

function seedAdminTherapist(database: Database.Database) {
  const existingAdmin = database
    .prepare("SELECT id FROM therapists WHERE role = 'admin' LIMIT 1")
    .get() as { id: number } | undefined;

  if (existingAdmin) {
    return;
  }

  const phone = normalizePhone(process.env.ADMIN_PHONE ?? "");

  if (!isValidPhone(phone)) {
    return;
  }

  const password =
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.THERAPIST_DEFAULT_PASSWORD ||
    "";
  const passwordHash = password.length >= 4 ? hashPassword(password) : null;
  const fullName = process.env.ADMIN_NAME?.trim() || "مدیر مرکز";
  const now = new Date().toISOString();

  const therapists = database
    .prepare("SELECT id, phone, password_hash FROM therapists")
    .all() as {
    id: number;
    phone: string | null;
    password_hash: string | null;
  }[];

  const existing = therapists.find(
    (row) => normalizePhone(row.phone ?? "") === phone,
  );

  if (existing) {
    const nextPasswordHash = existing.password_hash?.trim() || passwordHash;

    database
      .prepare(
        `UPDATE therapists
         SET name = ?, role = 'admin', is_active = 1, password_hash = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(fullName, nextPasswordHash, now, existing.id);

    return;
  }

  database
    .prepare(
      `INSERT INTO therapists (name, phone, password_hash, role)
       VALUES (?, ?, ?, 'admin')`,
    )
    .run(fullName, phone, passwordHash);
}

function migrateTherapistAuth(database: Database.Database) {
  const therapistColumns = database
    .prepare("PRAGMA table_info(therapists)")
    .all() as { name: string }[];

  if (!therapistColumns.some((column) => column.name === "password_hash")) {
    database.exec("ALTER TABLE therapists ADD COLUMN password_hash TEXT");
  }

  const sessionColumns = database
    .prepare("PRAGMA table_info(sessions)")
    .all() as { name: string }[];

  if (!sessionColumns.some((column) => column.name === "user_id")) {
    return;
  }

  // Sessions used to belong to the old `users` table. Authentication now
  // happens against `therapists`, so existing sessions are invalidated.
  database.exec(`
    DROP TABLE sessions;

    CREATE TABLE sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      therapist_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (therapist_id) REFERENCES therapists (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
      ON sessions (token_hash);

    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
      ON sessions (expires_at);
  `);
}

function migrateLegacyDatabase(database: Database.Database) {
  const columns = database.prepare("PRAGMA table_info(customers)").all() as {
    name: string;
  }[];

  if (columns.some((column) => column.name === "referral")) {
    return;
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
  `);
}
