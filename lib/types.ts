export type PanelRole = "admin" | "therapist"

export type PanelSession = {
  id: number
  full_name: string
  phone: string
  role: PanelRole
}

export type AppointmentStatus =
  | "scheduled"
  | "completed"
  | "cancelled"
  | "no_show"

export type Customer = {
  id: number
  full_name: string
  phone: string
  notes: string | null
  referral: string | null
  updated_at: string
  therapist_id: number | null
}

export type CustomerInput = {
  full_name: string
  phone: string
  referral: string
}

export type CustomerListRow = Customer & {
  total_sessions: number
  completed_sessions: number
  last_session_at: string | null
  therapist_name: string | null
}

export type Service = {
  id: number
  name: string
  description: string | null
  duration_minutes: number
  price: number
  is_active: number
  therapist_id: number | null
  therapist_name?: string | null
}

export type Therapist = {
  id: number
  name: string
  specialty: string | null
  phone: string | null
  description: string | null
  role: PanelRole
  has_password: number
  is_active: number
}

export type ServiceInput = {
  name: string
  description: string
  duration_minutes: number
  price: number
  therapist_id?: number | null
}

export type TherapistInput = {
  name: string
  specialty: string
  phone: string
  description: string
  password?: string
  role?: PanelRole
}

export type SessionRange = {
  start_at: string
  end_at: string
  preview: string
}

export type NewBooking = {
  customer: {
    full_name: string
    phone: string
    referral: string
  }
  service_ids: number[]
  therapist_id: number | null
  appointment: {
    status: AppointmentStatus
    notes: string
    price: number
  }
  sessions: SessionRange[]
}

export type AppointmentEdit = {
  service_ids: number[]
  price: number
  therapist_id: number | null
  start_at: string
  end_at: string
  status: AppointmentStatus
  notes: string
}

export type LandingPageService = {
  service_id: number
  service_name: string
  service_description: string | null
  service_price: number
  service_duration_minutes: number
  image_filename: string | null
  image_url: string | null
  sort_order: number
}

export type WorkingHour = {
  day: string
  time: string
}

export type LandingPageSettings = {
  address: string
  phone: string
  instagram: string
  hours: WorkingHour[]
  mapUrl: string
  mapEmbedUrl: string
  services: LandingPageService[]
}

export type LandingPageServiceInput = {
  service_id: number
  image_filename: string | null
}

export type LandingPageInput = {
  address: string
  phone: string
  instagram: string
  hours: WorkingHour[]
  mapUrl: string
  mapEmbedUrl: string
  services: LandingPageServiceInput[]
}

export type LandingPageContentService = {
  id: number
  title: string
  description: string
  image_url: string | null
  icon: string | null
}

export type LandingPageContent = {
  address: string
  phoneDisplay: string
  phoneHref: string
  mobileHref: string
  instagramHandle: string
  instagramUrl: string
  hours: WorkingHour[]
  mapUrl: string
  mapEmbedUrl: string
  services: LandingPageContentService[]
}

export type AppointmentRow = {
  id: number
  slug: string | null
  start_at: string
  end_at: string
  price: number
  status: AppointmentStatus
  service_ids: number[]
  service_names: string[]
  full_name: string
  phone: string
  notes: string | null
  referral?: string | null
  therapist_id: number | null
  therapist_name: string | null
  remaining?: number
}
