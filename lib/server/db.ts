// In-memory store replacing better-sqlite3 for AI Studio runtime.
// Data persists across requests within the same server process and resets on restart.

import { isValidPhone, normalizePhone } from "@/lib/phone"
import { hashPassword } from "@/lib/server/password"
import type { AppointmentStatus, PanelRole } from "@/lib/types"

export interface TherapistRecord {
  id: number
  name: string
  specialty: string | null
  phone: string | null
  description: string | null
  password_hash: string | null
  role: PanelRole
  is_active: number
  created_at: string
  updated_at: string
}

export interface ServiceRecord {
  id: number
  name: string
  description: string | null
  duration_minutes: number
  price: number
  is_active: number
  therapist_id: number | null
  created_at: string
  updated_at: string
}

export interface CustomerRecord {
  id: number
  full_name: string
  phone: string
  notes: string | null
  referral: string | null
  therapist_id: number | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface AppointmentRecord {
  id: number
  slug: string | null
  customer_id: number
  service_id: number | null
  therapist_id: number | null
  start_at: string
  end_at: string
  price: number
  status: AppointmentStatus
  notes: string | null
  referral: string | null
  created_at: string
  updated_at: string
}

export interface AppointmentServiceLink {
  appointment_id: number
  service_id: number
}

export interface SessionRecord {
  id: number
  token_hash: string
  therapist_id: number
  expires_at: string
  created_at: string
}

export interface MemoryDatabase {
  therapists: TherapistRecord[]
  services: ServiceRecord[]
  customers: CustomerRecord[]
  appointments: AppointmentRecord[]
  appointment_services: AppointmentServiceLink[]
  sessions: SessionRecord[]
  nextId: {
    therapists: number
    services: number
    customers: number
    appointments: number
    sessions: number
  }
}

type GlobalWithMemoryDb = typeof globalThis & {
  __massageMemoryDatabase?: MemoryDatabase
}

const globalForDb = globalThis as GlobalWithMemoryDb

function todayAt(hours: number, minutes: number, dayOffset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + dayOffset)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

function createSeededDatabase(): MemoryDatabase {
  const now = new Date().toISOString()
  const adminPhoneRaw = normalizePhone(process.env.ADMIN_PHONE ?? "")
  const adminPhone = isValidPhone(adminPhoneRaw) ? adminPhoneRaw : "09120000000"
  const adminName = process.env.ADMIN_NAME?.trim() || "مدیر مرکز"
  const adminPassword =
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.THERAPIST_DEFAULT_PASSWORD?.trim() ||
    ""
  const adminPasswordHash =
    adminPassword.length >= 4 ? hashPassword(adminPassword) : null

  const therapists: TherapistRecord[] = [
    {
      id: 1,
      name: adminName,
      specialty: "مدیریت مرکز",
      phone: adminPhone,
      description: "حساب مدیریت کل سیستم",
      password_hash: adminPasswordHash,
      role: "admin",
      is_active: 1,
      created_at: now,
      updated_at: now,
    },
    {
      id: 2,
      name: "سارا محمدی",
      specialty: "ماساژ درمانی و آرامش‌بخش",
      phone: "09121112233",
      description: "متخصص با ۸ سال سابقه",
      password_hash: null,
      role: "therapist",
      is_active: 1,
      created_at: now,
      updated_at: now,
    },
    {
      id: 3,
      name: "علی کریمی",
      specialty: "ماساژ ورزشی و بافت عمیق",
      phone: "09123334455",
      description: "تخصص در ریکاوری عضلانی",
      password_hash: null,
      role: "therapist",
      is_active: 1,
      created_at: now,
      updated_at: now,
    },
  ]

  const services: ServiceRecord[] = [
    {
      id: 1,
      name: "ماساژ آرامش‌بخش سوئدی",
      description: "رفع خستگی و کاهش استرس روزانه",
      duration_minutes: 60,
      price: 950000,
      is_active: 1,
      therapist_id: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 2,
      name: "ماساژ سنگ داغ",
      description: "گرمای عمیق برای شل‌سازی عضلات",
      duration_minutes: 75,
      price: 1250000,
      is_active: 1,
      therapist_id: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 3,
      name: "ماساژ ورزشی",
      description: "بهبود انعطاف و رفع گرفتگی عضلات",
      duration_minutes: 60,
      price: 1100000,
      is_active: 1,
      therapist_id: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 4,
      name: "ماساژ درمانی گردن و کتف",
      description: "تمرکز روی نقاط ماشه‌ای و اسپاسم",
      duration_minutes: 45,
      price: 750000,
      is_active: 1,
      therapist_id: 3,
      created_at: now,
      updated_at: now,
    },
  ]

  const customers: CustomerRecord[] = [
    {
      id: 1,
      full_name: "مریم رضایی",
      phone: "09124445566",
      notes: null,
      referral: "اینستاگرام",
      therapist_id: 2,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 2,
      full_name: "امیر حسینی",
      phone: "09125556677",
      notes: null,
      referral: "معرفی دوستان",
      therapist_id: 3,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 3,
      full_name: "نگین احمدی",
      phone: "09126667788",
      notes: null,
      referral: "گوگل",
      therapist_id: 2,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 4,
      full_name: "رضا مرادی",
      phone: "09127778899",
      notes: null,
      referral: null,
      therapist_id: 3,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
  ]

  const appointments: AppointmentRecord[] = [
    {
      id: 1,
      slug: "1-demo-1",
      customer_id: 1,
      service_id: 1,
      therapist_id: 2,
      start_at: todayAt(10, 0),
      end_at: todayAt(11, 0),
      price: 950000,
      status: "completed",
      notes: "فشار ملایم و روغن اسطوخودوس",
      referral: "اینستاگرام",
      created_at: now,
      updated_at: now,
    },
    {
      id: 2,
      slug: "2-demo-2",
      customer_id: 2,
      service_id: 3,
      therapist_id: 3,
      start_at: todayAt(12, 30),
      end_at: todayAt(13, 30),
      price: 1100000,
      status: "scheduled",
      notes: "تمرکز روی عضلات کمر و همسترینگ",
      referral: "معرفی دوستان",
      created_at: now,
      updated_at: now,
    },
    {
      id: 3,
      slug: "3-demo-3",
      customer_id: 3,
      service_id: 2,
      therapist_id: 2,
      start_at: todayAt(15, 0),
      end_at: todayAt(16, 15),
      price: 1250000,
      status: "scheduled",
      notes: null,
      referral: "گوگل",
      created_at: now,
      updated_at: now,
    },
    {
      id: 4,
      slug: "4-demo-4",
      customer_id: 4,
      service_id: 4,
      therapist_id: 3,
      start_at: todayAt(18, 0),
      end_at: todayAt(18, 45),
      price: 750000,
      status: "scheduled",
      notes: "جلسه دوم فیزیوتراپی و ماساژ",
      referral: null,
      created_at: now,
      updated_at: now,
    },
    {
      id: 5,
      slug: "1-demo-1",
      customer_id: 1,
      service_id: 1,
      therapist_id: 2,
      start_at: todayAt(10, 0, 2),
      end_at: todayAt(11, 0, 2),
      price: 950000,
      status: "scheduled",
      notes: "جلسه بعدی پکیج",
      referral: "اینستاگرام",
      created_at: now,
      updated_at: now,
    },
  ]

  const appointment_services: AppointmentServiceLink[] = [
    { appointment_id: 1, service_id: 1 },
    { appointment_id: 2, service_id: 3 },
    { appointment_id: 3, service_id: 2 },
    { appointment_id: 4, service_id: 4 },
    { appointment_id: 5, service_id: 1 },
  ]

  return {
    therapists,
    services,
    customers,
    appointments,
    appointment_services,
    sessions: [],
    nextId: {
      therapists: 4,
      services: 5,
      customers: 5,
      appointments: 6,
      sessions: 1,
    },
  }
}

export function getDatabase(): MemoryDatabase {
  if (!globalForDb.__massageMemoryDatabase) {
    globalForDb.__massageMemoryDatabase = createSeededDatabase()
  }

  return globalForDb.__massageMemoryDatabase
}
