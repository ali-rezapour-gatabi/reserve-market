import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

import { SESSION_COOKIE } from "@/lib/panel"
import { isValidPhone, normalizePhone } from "@/lib/phone"
import { getDatabase } from "@/lib/server/db"
import { hashPassword, verifyPassword } from "@/lib/server/password"

const SESSION_DAYS = 30
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60

export type SessionUser = {
  id: number
  full_name: string
  phone: string
  role: string
}

type UserRow = SessionUser & {
  password_hash: string
  is_active: number
}

type EnvAdmin = {
  phone: string
  password: string
  fullName: string
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

function envAdminCredentials(): EnvAdmin | null {
  const phone = normalizePhone(process.env.ADMIN_PHONE ?? "")
  const password = process.env.ADMIN_PASSWORD ?? ""

  if (!isValidPhone(phone) || password.length < 4) {
    return null
  }

  return {
    phone,
    password,
    fullName: process.env.ADMIN_NAME?.trim() || "مدیر مرکز",
  }
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  )
}

function ensureEnvAdminUser(envAdmin: EnvAdmin): SessionUser {
  const db = getDatabase()
  const existing = db
    .prepare(
      "SELECT id, full_name, password_hash, role, is_active FROM users WHERE phone = ?"
    )
    .get(envAdmin.phone) as UserRow | undefined

  if (existing) {
    const needsUpdate =
      existing.full_name !== envAdmin.fullName ||
      existing.role !== "admin" ||
      existing.is_active !== 1 ||
      !verifyPassword(envAdmin.password, existing.password_hash)

    if (needsUpdate) {
      db.prepare(
        `UPDATE users
         SET full_name = ?, password_hash = ?, role = 'admin', is_active = 1, updated_at = ?
         WHERE id = ?`
      ).run(
        envAdmin.fullName,
        hashPassword(envAdmin.password),
        new Date().toISOString(),
        existing.id
      )
    }

    return {
      id: existing.id,
      full_name: envAdmin.fullName,
      phone: envAdmin.phone,
      role: "admin",
    }
  }

  const result = db
    .prepare(
      "INSERT INTO users (full_name, phone, password_hash, role) VALUES (?, ?, ?, 'admin')"
    )
    .run(envAdmin.fullName, envAdmin.phone, hashPassword(envAdmin.password))

  return {
    id: Number(result.lastInsertRowid),
    full_name: envAdmin.fullName,
    phone: envAdmin.phone,
    role: "admin",
  }
}

export function authenticate(phoneInput: string, password: string) {
  const phone = normalizePhone(phoneInput)
  const envAdmin = envAdminCredentials()

  if (
    envAdmin &&
    phone === envAdmin.phone &&
    safeEqual(password, envAdmin.password)
  ) {
    return ensureEnvAdminUser(envAdmin)
  }

  const db = getDatabase()
  const user = db
    .prepare(
      "SELECT id, full_name, phone, password_hash, role, is_active FROM users WHERE phone = ?"
    )
    .get(phone) as UserRow | undefined

  if (!user || user.is_active !== 1) {
    return null
  }

  if (!verifyPassword(password, user.password_hash)) {
    return null
  }

  return {
    id: user.id,
    full_name: user.full_name,
    phone: user.phone,
    role: user.role,
  } satisfies SessionUser
}

export function createSession(userId: number) {
  const db = getDatabase()
  const token = randomBytes(32).toString("base64url")
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000)

  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(
    new Date().toISOString()
  )

  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(tokenHash(token), userId, expiresAt.toISOString())

  return { token, expiresAt }
}

export async function getSession() {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value

  if (!token) {
    return null
  }

  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.phone, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1`
    )
    .get(tokenHash(token), new Date().toISOString()) as SessionUser | undefined

  if (!row) {
    destroySession(token)
    return null
  }

  return row
}

export function destroySession(token: string) {
  const db = getDatabase()
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash(token))
}

export function changePassword(
  userId: number,
  currentPassword: string,
  newPassword: string
) {
  const db = getDatabase()
  const user = db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(userId) as { password_hash: string } | undefined

  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return false
  }

  db.prepare(
    "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?"
  ).run(hashPassword(newPassword), new Date().toISOString(), userId)

  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId)

  return true
}
