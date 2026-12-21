import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

import { SESSION_COOKIE } from "@/lib/panel"
import { isValidPhone, normalizePhone } from "@/lib/phone"
import type { PanelSession } from "@/lib/types"
import { getDatabase } from "@/lib/server/db"
import { hashPassword, verifyPassword } from "@/lib/server/password"

const SESSION_DAYS = 30
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60

type TherapistAuthRow = {
  id: number
  name: string
  phone: string | null
  password_hash: string | null
  role: PanelSession["role"]
  is_active: number
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

/**
 * First-time therapists (rows with an empty password) sign in with this
 * shared password. Once they set their own password, it no longer applies.
 */
export function defaultTherapistPassword() {
  return (
    process.env.THERAPIST_DEFAULT_PASSWORD ??
    process.env.ADMIN_PASSWORD ??
    ""
  )
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  )
}

function matchesTherapistPassword(
  password: string,
  storedHash: string | null
) {
  const hash = storedHash?.trim() ?? ""

  if (hash.length > 0) {
    return verifyPassword(password, hash)
  }

  const fallback = defaultTherapistPassword()

  return fallback.length > 0 && safeEqual(password, fallback)
}

export function authenticate(phoneInput: string, password: string) {
  const phone = normalizePhone(phoneInput)

  if (!isValidPhone(phone)) {
    return null
  }

  const db = getDatabase()
  const therapists = db
    .prepare(
      `SELECT id, name, phone, password_hash, role, is_active
       FROM therapists
       WHERE is_active = 1
         AND phone IS NOT NULL
         AND TRIM(phone) <> ''
       ORDER BY id`
    )
    .all() as TherapistAuthRow[]

  const therapist = therapists.find(
    (row) => normalizePhone(row.phone ?? "") === phone
  )

  if (!therapist || !matchesTherapistPassword(password, therapist.password_hash)) {
    return null
  }

  return {
    id: therapist.id,
    full_name: therapist.name,
    phone,
    role: therapist.role,
  } satisfies PanelSession
}

export function createSession(therapistId: number) {
  const db = getDatabase()
  const token = randomBytes(32).toString("base64url")
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000)

  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(
    new Date().toISOString()
  )

  db.prepare(
    "INSERT INTO sessions (token_hash, therapist_id, expires_at) VALUES (?, ?, ?)"
  ).run(tokenHash(token), therapistId, expiresAt.toISOString())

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
      `SELECT t.id,
              t.name AS full_name,
              COALESCE(t.phone, '') AS phone,
              t.role
       FROM sessions s
       JOIN therapists t ON t.id = s.therapist_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND t.is_active = 1`
    )
    .get(tokenHash(token), new Date().toISOString()) as PanelSession | undefined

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
  therapistId: number,
  currentPassword: string,
  newPassword: string
) {
  const db = getDatabase()
  const therapist = db
    .prepare("SELECT password_hash FROM therapists WHERE id = ?")
    .get(therapistId) as { password_hash: string | null } | undefined

  if (
    !therapist ||
    !matchesTherapistPassword(currentPassword, therapist.password_hash)
  ) {
    return false
  }

  db.prepare(
    "UPDATE therapists SET password_hash = ?, updated_at = ? WHERE id = ?"
  ).run(hashPassword(newPassword), new Date().toISOString(), therapistId)

  db.prepare("DELETE FROM sessions WHERE therapist_id = ?").run(therapistId)

  return true
}
