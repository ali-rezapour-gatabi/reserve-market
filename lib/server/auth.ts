import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

import { SESSION_COOKIE } from "@/lib/panel"
import { isValidPhone, normalizePhone } from "@/lib/phone"
import type { PanelSession } from "@/lib/types"
import { getDatabase } from "@/lib/server/db"
import { hashPassword, verifyPassword } from "@/lib/server/password"

const SESSION_DAYS = 30
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function defaultTherapistPassword() {
  return (
    process.env.THERAPIST_DEFAULT_PASSWORD?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    "1234"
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
  const therapist = db.therapists
    .filter(
      (row) =>
        row.is_active === 1 &&
        row.phone !== null &&
        row.phone.trim().length > 0
    )
    .sort((a, b) => a.id - b.id)
    .find((row) => normalizePhone(row.phone ?? "") === phone)

  if (
    !therapist ||
    !matchesTherapistPassword(password, therapist.password_hash)
  ) {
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
  const nowIso = new Date().toISOString()
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000)

  db.sessions = db.sessions.filter((session) => session.expires_at > nowIso)

  db.sessions.push({
    id: db.nextId.sessions++,
    token_hash: tokenHash(token),
    therapist_id: therapistId,
    expires_at: expiresAt.toISOString(),
    created_at: nowIso,
  })

  return { token, expiresAt }
}

export async function getSession() {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value

  if (!token) {
    return null
  }

  const db = getDatabase()
  const hash = tokenHash(token)
  const nowIso = new Date().toISOString()
  const session = db.sessions.find(
    (row) => row.token_hash === hash && row.expires_at > nowIso
  )

  if (!session) {
    destroySession(token)
    return null
  }

  const therapist = db.therapists.find(
    (row) => row.id === session.therapist_id && row.is_active === 1
  )

  if (!therapist) {
    destroySession(token)
    return null
  }

  return {
    id: therapist.id,
    full_name: therapist.name,
    phone: therapist.phone ?? "",
    role: therapist.role,
  } satisfies PanelSession
}

export function destroySession(token: string) {
  const db = getDatabase()
  const hash = tokenHash(token)
  db.sessions = db.sessions.filter((row) => row.token_hash !== hash)
}

export function changePassword(
  therapistId: number,
  currentPassword: string,
  newPassword: string
) {
  const db = getDatabase()
  const therapist = db.therapists.find((row) => row.id === therapistId)

  if (
    !therapist ||
    !matchesTherapistPassword(currentPassword, therapist.password_hash)
  ) {
    return false
  }

  therapist.password_hash = hashPassword(newPassword)
  therapist.updated_at = new Date().toISOString()
  db.sessions = db.sessions.filter((row) => row.therapist_id !== therapistId)

  return true
}
