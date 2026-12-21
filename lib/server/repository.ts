import { getDatabase, type AppointmentRecord } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/password";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { toEnDigits } from "@/lib/jalali";
import type {
  AppointmentEdit,
  AppointmentRow,
  AppointmentStatus,
  Customer,
  CustomerInput,
  CustomerListRow,
  NewBooking,
  PanelSession,
  PanelRole,
  Service,
  ServiceInput,
  SessionRange,
  Therapist,
  TherapistInput,
} from "@/lib/types";

function isAdmin(session: PanelSession) {
  return session.role === "admin";
}

function requireAdmin(session: PanelSession) {
  if (!isAdmin(session)) {
    throw new Error("این بخش فقط برای مدیر مرکز قابل دسترسی است.");
  }
}

function getTherapistById(id: number | null) {
  if (id === null) return undefined;
  return getDatabase().therapists.find((row) => row.id === id);
}

/* -------------------------------------------------------------------------- */
/* Services                                                                   */
/* -------------------------------------------------------------------------- */

function toServiceDto(row: {
  id: number;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: number;
  is_active: number;
  therapist_id: number | null;
}): Service {
  const therapist = getTherapistById(row.therapist_id);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    duration_minutes: row.duration_minutes,
    price: row.price,
    is_active: row.is_active,
    therapist_id: row.therapist_id,
    therapist_name: therapist?.name ?? null,
  };
}

export async function listAllServices(session: PanelSession) {
  const db = getDatabase();
  const rows = isAdmin(session)
    ? db.services
    : db.services.filter((row) => row.therapist_id === session.id);

  return [...rows].sort((a, b) => a.id - b.id).map(toServiceDto);
}

export async function listServices(session: PanelSession) {
  const db = getDatabase();
  const rows = isAdmin(session)
    ? db.services.filter((row) => row.is_active === 1)
    : db.services.filter(
        (row) => row.is_active === 1 && row.therapist_id === session.id,
      );

  return [...rows].sort((a, b) => a.id - b.id).map(toServiceDto);
}

function resolveServices(ids: number[], ownerId: number | null) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];

  if (unique.length === 0) {
    return { services: [] as Service[], price: 0 };
  }

  const db = getDatabase();
  const rows = db.services
    .filter(
      (row) =>
        unique.includes(row.id) &&
        (ownerId === null ? row.therapist_id === null : row.therapist_id === ownerId),
    )
    .map(toServiceDto);

  const services = unique
    .map((id) => rows.find((item) => item.id === id))
    .filter((item): item is Service => item !== undefined);

  if (services.length < unique.length) {
    throw new Error(
      "بعضی از خدمات انتخاب‌شده متعلق به این متخصص نیستند یا در پایگاه داده پیدا نشدند.",
    );
  }

  return {
    services,
    price: services.reduce((sum, item) => sum + item.price, 0),
  };
}

function resolveServiceOwner(
  session: PanelSession,
  requestedOwnerId: number | null | undefined,
) {
  if (!isAdmin(session)) {
    return session.id;
  }

  if (requestedOwnerId === null || requestedOwnerId === undefined) {
    throw new Error("متخصص صاحب خدمت را انتخاب کنید.");
  }

  const owner = getTherapistById(requestedOwnerId);

  if (!owner || owner.is_active !== 1 || owner.role !== "therapist") {
    throw new Error("متخصص انتخاب‌شده فعال نیست یا پیدا نشد.");
  }

  return owner.id;
}

export async function createService(
  session: PanelSession,
  input: ServiceInput,
) {
  const db = getDatabase();
  const ownerId = resolveServiceOwner(session, input.therapist_id);
  const now = new Date().toISOString();

  db.services.push({
    id: db.nextId.services++,
    name: input.name,
    description: input.description.length > 0 ? input.description : null,
    duration_minutes: input.duration_minutes,
    price: input.price,
    is_active: 1,
    therapist_id: ownerId,
    created_at: now,
    updated_at: now,
  });

  return listAllServices(session);
}

export async function updateService(
  session: PanelSession,
  id: number,
  input: ServiceInput,
) {
  const db = getDatabase();
  const existing = db.services.find((row) => row.id === id);

  if (!existing) {
    throw new Error("خدمت پیدا نشد.");
  }

  if (!isAdmin(session) && existing.therapist_id !== session.id) {
    throw new Error("این خدمت متعلق به متخصص دیگری است.");
  }

  const nextOwnerId = isAdmin(session)
    ? input.therapist_id === undefined
      ? existing.therapist_id
      : resolveServiceOwner(session, input.therapist_id)
    : existing.therapist_id;

  if (nextOwnerId !== existing.therapist_id) {
    const referencing = db.appointment_services.some(
      (link) => link.service_id === id,
    );

    if (referencing) {
      throw new Error(
        "این خدمت در نوبت‌ها استفاده شده است؛ ابتدا نوبت‌های مرتبط را اصلاح کنید.",
      );
    }
  }

  existing.name = input.name;
  existing.description = input.description.length > 0 ? input.description : null;
  existing.duration_minutes = input.duration_minutes;
  existing.price = input.price;
  existing.therapist_id = nextOwnerId;
  existing.updated_at = new Date().toISOString();

  return listAllServices(session);
}

export async function setServiceActive(
  session: PanelSession,
  id: number,
  active: boolean,
) {
  const db = getDatabase();
  const existing = db.services.find((row) => row.id === id);

  if (!existing) {
    throw new Error("خدمت پیدا نشد.");
  }

  if (!isAdmin(session) && existing.therapist_id !== session.id) {
    throw new Error("این خدمت متعلق به متخصص دیگری است.");
  }

  existing.is_active = active ? 1 : 0;
  existing.updated_at = new Date().toISOString();

  return listAllServices(session);
}

export async function deleteService(session: PanelSession, id: number) {
  const db = getDatabase();
  const existing = db.services.find((row) => row.id === id);

  if (!existing) {
    throw new Error("خدمت پیدا نشد.");
  }

  if (!isAdmin(session) && existing.therapist_id !== session.id) {
    throw new Error("این خدمت متعلق به متخصص دیگری است.");
  }

  const referencing = db.appointment_services.some(
    (link) => link.service_id === id,
  );

  if (referencing) {
    throw new Error(
      "این خدمت در نوبت‌ها استفاده شده است؛ نمی‌توان آن را حذف کرد. به‌جای حذف، آن را غیرفعال کنید.",
    );
  }

  db.services = db.services.filter((row) => row.id !== id);

  return listAllServices(session);
}

/* -------------------------------------------------------------------------- */
/* Therapists                                                                 */
/* -------------------------------------------------------------------------- */

function toTherapistDto(row: {
  id: number;
  name: string;
  specialty: string | null;
  phone: string | null;
  description: string | null;
  role: PanelRole;
  password_hash: string | null;
  is_active: number;
}): Therapist {
  return {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    phone: row.phone,
    description: row.description,
    role: row.role,
    has_password:
      row.password_hash !== null && row.password_hash.trim().length > 0 ? 1 : 0,
    is_active: row.is_active,
  };
}

function normalizeTherapistPhone(value: string) {
  const phone = normalizePhone(value);

  if (phone.length > 0 && !isValidPhone(phone)) {
    throw new Error("شماره موبایل باید با ۰۹ شروع شده و ۱۱ رقم باشد.");
  }

  return phone;
}

function assertTherapistPhoneIsAvailable(phone: string, excludeId?: number) {
  if (phone.length === 0) {
    return;
  }

  const duplicate = getDatabase().therapists.some(
    (row) => row.id !== excludeId && normalizePhone(row.phone ?? "") === phone,
  );

  if (duplicate) {
    throw new Error("این شماره موبایل برای متخصص دیگری ثبت شده است.");
  }
}

function therapistPasswordHash(password: string | undefined) {
  const value = password ?? "";

  if (value.length === 0) {
    return null;
  }

  if (value.length < 6) {
    throw new Error("رمز عبور باید حداقل ۶ کاراکتر باشد.");
  }

  return hashPassword(value);
}

export async function listAllTherapists(session: PanelSession) {
  requireAdmin(session);
  return [...getDatabase().therapists]
    .sort((a, b) => a.id - b.id)
    .map(toTherapistDto);
}

export async function listTherapists(session: PanelSession) {
  const db = getDatabase();

  if (isAdmin(session)) {
    return db.therapists
      .filter((row) => row.is_active === 1 && row.role === "therapist")
      .sort((a, b) => a.name.localeCompare(b.name, "fa"))
      .map(toTherapistDto);
  }

  return db.therapists
    .filter((row) => row.is_active === 1 && row.id === session.id)
    .map(toTherapistDto);
}

export async function createTherapist(
  session: PanelSession,
  input: TherapistInput,
) {
  requireAdmin(session);
  const db = getDatabase();
  const phone = normalizeTherapistPhone(input.phone);

  assertTherapistPhoneIsAvailable(phone);

  const role: PanelRole = input.role === "admin" ? "admin" : "therapist";
  const now = new Date().toISOString();

  db.therapists.push({
    id: db.nextId.therapists++,
    name: input.name,
    specialty: input.specialty.length > 0 ? input.specialty : null,
    phone: phone.length > 0 ? phone : null,
    description: input.description.length > 0 ? input.description : null,
    password_hash: therapistPasswordHash(input.password),
    role,
    is_active: 1,
    created_at: now,
    updated_at: now,
  });

  return listAllTherapists(session);
}

export async function updateTherapist(
  session: PanelSession,
  id: number,
  input: TherapistInput,
) {
  requireAdmin(session);
  const db = getDatabase();
  const phone = normalizeTherapistPhone(input.phone);

  if (id === session.id && input.role === "therapist") {
    throw new Error("نمی‌توانید نقش ادمین حساب خودتان را حذف کنید.");
  }

  assertTherapistPhoneIsAvailable(phone, id);

  const existing = db.therapists.find((row) => row.id === id);

  if (!existing) {
    throw new Error("متخصص پیدا نشد.");
  }

  const nextHash = therapistPasswordHash(input.password);
  existing.name = input.name;
  existing.specialty = input.specialty.length > 0 ? input.specialty : null;
  existing.phone = phone.length > 0 ? phone : null;
  existing.description =
    input.description.length > 0 ? input.description : null;
  if (nextHash !== null) {
    existing.password_hash = nextHash;
  }
  existing.role = input.role === "admin" ? "admin" : "therapist";
  existing.updated_at = new Date().toISOString();

  return listAllTherapists(session);
}

export async function setTherapistActive(
  session: PanelSession,
  id: number,
  active: boolean,
) {
  requireAdmin(session);

  if (id === session.id && !active) {
    throw new Error("نمی‌توانید حساب ادمین خودتان را غیرفعال کنید.");
  }

  const existing = getDatabase().therapists.find((row) => row.id === id);

  if (existing) {
    existing.is_active = active ? 1 : 0;
    existing.updated_at = new Date().toISOString();
  }

  return listAllTherapists(session);
}

export async function deleteTherapist(session: PanelSession, id: number) {
  requireAdmin(session);

  if (id === session.id) {
    throw new Error("نمی‌توانید حساب ادمین خودتان را حذف کنید.");
  }

  const db = getDatabase();
  const count =
    db.appointments.filter((row) => row.therapist_id === id).length +
    db.customers.filter((row) => row.therapist_id === id).length +
    db.services.filter((row) => row.therapist_id === id).length;

  if (count > 0) {
    throw new Error(
      "این متخصص داده یا نوبتی دارد؛ نمی‌توان او را حذف کرد. به‌جای حذف، او را غیرفعال کنید.",
    );
  }

  db.therapists = db.therapists.filter((row) => row.id !== id);

  return listAllTherapists(session);
}

/* -------------------------------------------------------------------------- */
/* Customers                                                                  */
/* -------------------------------------------------------------------------- */

function normalizeCustomerQuery(value: string) {
  return toEnDigits(value)
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export async function listCustomers(session: PanelSession, limit = 20) {
  const db = getDatabase();
  return db.customers
    .filter(
      (row) =>
        row.deleted_at === null &&
        (isAdmin(session) || row.therapist_id === session.id),
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, limit)
    .map(
      (row): Customer => ({
        id: row.id,
        full_name: row.full_name,
        phone: row.phone,
        notes: row.notes,
        referral: row.referral,
        updated_at: row.updated_at,
        therapist_id: row.therapist_id,
      }),
    );
}

export async function listAllCustomers(session: PanelSession) {
  const db = getDatabase();
  const customers = db.customers.filter(
    (row) =>
      row.deleted_at === null &&
      (isAdmin(session) || row.therapist_id === session.id),
  );

  return customers
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((customer): CustomerListRow => {
      const related = db.appointments.filter(
        (appt) =>
          appt.customer_id === customer.id &&
          (isAdmin(session) || appt.therapist_id === session.id),
      );
      const completed = related.filter(
        (appt) => appt.status === "completed",
      ).length;
      const lastSession =
        related.length > 0
          ? [...related]
              .sort((a, b) => b.start_at.localeCompare(a.start_at))[0]
              .start_at
          : null;

      return {
        id: customer.id,
        full_name: customer.full_name,
        phone: customer.phone,
        notes: customer.notes,
        referral: customer.referral,
        therapist_id: customer.therapist_id,
        updated_at: customer.updated_at,
        therapist_name: getTherapistById(customer.therapist_id)?.name ?? null,
        total_sessions: related.length,
        completed_sessions: completed,
        last_session_at: lastSession,
      };
    });
}

function assertCustomerAccess(session: PanelSession, id: number) {
  const customer = getDatabase().customers.find(
    (row) => row.id === id && row.deleted_at === null,
  );

  if (!customer) {
    throw new Error("مشتری پیدا نشد.");
  }

  if (!isAdmin(session) && customer.therapist_id !== session.id) {
    throw new Error("این مشتری متعلق به متخصص دیگری است.");
  }

  return customer;
}

export async function updateCustomer(
  session: PanelSession,
  id: number,
  input: CustomerInput,
) {
  const db = getDatabase();
  const customer = assertCustomerAccess(session, id);
  const fullName = input.full_name.trim();
  const phone = toEnDigits(input.phone).trim();
  const referral = input.referral.trim();

  if (!fullName) {
    throw new Error("نام مشتری نمی‌تواند خالی باشد.");
  }

  if (phone && !/^09\d{9}$/.test(phone)) {
    throw new Error("شماره موبایل باید با ۰۹ شروع شده و ۱۱ رقم باشد.");
  }

  if (phone) {
    const duplicate = db.customers.some(
      (row) =>
        row.deleted_at === null &&
        row.id !== id &&
        row.phone === phone &&
        row.therapist_id === customer.therapist_id,
    );

    if (duplicate) {
      throw new Error("این شماره موبایل برای مشتری دیگری ثبت شده است.");
    }
  }

  customer.full_name = fullName;
  customer.phone = phone;
  customer.referral = referral.length > 0 ? referral : null;
  customer.updated_at = new Date().toISOString();

  return listAllCustomers(session);
}

export async function searchCustomers(
  session: PanelSession,
  query: string,
  limit = 8,
) {
  const needle = normalizeCustomerQuery(query);

  if (needle.length === 0) {
    return listCustomers(session, limit);
  }

  const db = getDatabase();
  const phoneNeedle = needle.replace(/\s/g, "");

  return db.customers
    .filter((row) => {
      if (row.deleted_at !== null) return false;
      if (!isAdmin(session) && row.therapist_id !== session.id) return false;
      const name = normalizeCustomerQuery(row.full_name);
      const phone = row.phone.replace(/\s/g, "");
      return name.includes(needle) || phone.includes(phoneNeedle);
    })
    .sort((a, b) => {
      const exactA = normalizeCustomerQuery(a.full_name) === needle ? 0 : 1;
      const exactB = normalizeCustomerQuery(b.full_name) === needle ? 0 : 1;
      if (exactA !== exactB) return exactA - exactB;
      return b.updated_at.localeCompare(a.updated_at);
    })
    .slice(0, limit)
    .map(
      (row): Customer => ({
        id: row.id,
        full_name: row.full_name,
        phone: row.phone,
        notes: row.notes,
        referral: row.referral,
        updated_at: row.updated_at,
        therapist_id: row.therapist_id,
      }),
    );
}

/* -------------------------------------------------------------------------- */
/* Appointments                                                               */
/* -------------------------------------------------------------------------- */

function findBusyRanges(
  sessions: SessionRange[],
  ownerId: number | null,
  excludeId?: number,
) {
  const db = getDatabase();
  const busy: SessionRange[] = [];

  for (const session of sessions) {
    const conflict = db.appointments.some(
      (appt) =>
        appt.status === "scheduled" &&
        appt.therapist_id === ownerId &&
        appt.id !== (excludeId ?? -1) &&
        appt.start_at < session.end_at &&
        appt.end_at > session.start_at,
    );

    if (conflict) {
      busy.push(session);
    }
  }

  return busy;
}

function resolveCustomerId(customer: NewBooking["customer"], ownerId: number) {
  const db = getDatabase();
  const fullName = customer.full_name;
  const phone = customer.phone;
  const referral = customer.referral.trim();
  const now = new Date().toISOString();

  const existing =
    phone.length > 0
      ? db.customers.find(
          (row) =>
            row.deleted_at === null &&
            row.phone === phone &&
            row.therapist_id === ownerId,
        )
      : db.customers.find(
          (row) =>
            row.deleted_at === null &&
            row.phone === "" &&
            row.full_name === fullName &&
            row.therapist_id === ownerId,
        );

  if (existing) {
    existing.full_name = fullName;
    if (referral.length > 0) {
      existing.referral = referral;
    }
    existing.updated_at = now;
    return existing.id;
  }

  const created = {
    id: db.nextId.customers++,
    full_name: fullName,
    phone,
    notes: null,
    referral: referral.length > 0 ? referral : null,
    therapist_id: ownerId,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  db.customers.push(created);
  return created.id;
}

function replaceAppointmentServices(
  appointmentId: number,
  services: Service[],
) {
  const db = getDatabase();
  db.appointment_services = db.appointment_services.filter(
    (link) => link.appointment_id !== appointmentId,
  );

  for (const item of services) {
    db.appointment_services.push({
      appointment_id: appointmentId,
      service_id: item.id,
    });
  }
}

function resolveBookingOwner(
  session: PanelSession,
  requestedTherapistId: number | null,
) {
  if (!isAdmin(session)) {
    return session.id;
  }

  if (
    requestedTherapistId === null ||
    !Number.isSafeInteger(requestedTherapistId)
  ) {
    throw new Error("انتخاب متخصص برای ثبت نوبت الزامی است.");
  }

  const owner = getTherapistById(requestedTherapistId);

  if (!owner || owner.is_active !== 1 || owner.role !== "therapist") {
    throw new Error("متخصص انتخاب‌شده فعال نیست یا پیدا نشد.");
  }

  return owner.id;
}

export async function createBooking(
  session: PanelSession,
  booking: NewBooking,
) {
  const db = getDatabase();
  const ownerId = resolveBookingOwner(session, booking.therapist_id);
  const { services } = resolveServices(booking.service_ids, ownerId);
  const price = booking.appointment.price;

  if (!Number.isSafeInteger(price) || price < 0) {
    throw new Error("قیمت نوبت باید عددی صحیح و نامنفی باشد.");
  }

  const busy = findBusyRanges(booking.sessions, ownerId);

  if (busy.length > 0) {
    throw new Error(
      `این وقت با نوبت دیگری تداخل دارد: ${busy
        .map((item) => item.preview)
        .join("، ")}`,
    );
  }

  const customerId = resolveCustomerId(booking.customer, ownerId);
  const slug = `${customerId}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const now = new Date().toISOString();

  for (const item of booking.sessions) {
    const id = db.nextId.appointments++;
    db.appointments.push({
      id,
      slug,
      customer_id: customerId,
      service_id: services[0]?.id ?? null,
      therapist_id: ownerId,
      start_at: item.start_at,
      end_at: item.end_at,
      price,
      status: booking.appointment.status,
      notes: booking.appointment.notes.length > 0 ? booking.appointment.notes : null,
      referral: null,
      created_at: now,
      updated_at: now,
    });
    replaceAppointmentServices(id, services);
  }

  return booking.sessions.length;
}

function hydrateAppointments(rows: AppointmentRecord[]): AppointmentRow[] {
  const db = getDatabase();

  return rows
    .map((appt): AppointmentRow | null => {
      const customer = db.customers.find((c) => c.id === appt.customer_id);
      if (!customer) return null;

      const links = db.appointment_services
        .filter((link) => link.appointment_id === appt.id)
        .map((link) => db.services.find((s) => s.id === link.service_id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .sort((a, b) => a.id - b.id);

      return {
        id: appt.id,
        slug: appt.slug,
        start_at: appt.start_at,
        end_at: appt.end_at,
        price: appt.price,
        status: appt.status,
        notes: appt.notes,
        therapist_id: appt.therapist_id,
        referral: customer.referral,
        full_name: customer.full_name,
        phone: customer.phone,
        therapist_name: getTherapistById(appt.therapist_id)?.name ?? null,
        service_ids: links.map((item) => item.id),
        service_names: links.map((item) => item.name),
      };
    })
    .filter((row): row is AppointmentRow => row !== null);
}

function assertAppointmentAccess(session: PanelSession, id: number) {
  const appointment = getDatabase().appointments.find((row) => row.id === id);

  if (!appointment) {
    throw new Error("نوبت پیدا نشد.");
  }

  if (!isAdmin(session) && appointment.therapist_id !== session.id) {
    throw new Error("این نوبت متعلق به متخصص دیگری است.");
  }

  return appointment;
}

export async function updateAppointment(
  session: PanelSession,
  id: number,
  input: AppointmentEdit,
) {
  const appointment = assertAppointmentAccess(session, id);
  const ownerId = appointment.therapist_id;
  const { services } = resolveServices(input.service_ids, ownerId);
  const price = input.price;

  if (!Number.isSafeInteger(price) || price < 0) {
    throw new Error("قیمت نوبت باید عددی صحیح و نامنفی باشد.");
  }

  const busy = findBusyRanges(
    [
      {
        start_at: input.start_at,
        end_at: input.end_at,
        preview: "",
      },
    ],
    ownerId,
    id,
  );

  if (input.status === "scheduled" && busy.length > 0) {
    throw new Error("این بازه با نوبت دیگری تداخل دارد.");
  }

  appointment.service_id = services[0]?.id ?? null;
  appointment.start_at = input.start_at;
  appointment.end_at = input.end_at;
  appointment.price = price;
  appointment.status = input.status;
  appointment.notes = input.notes.length > 0 ? input.notes : null;
  appointment.updated_at = new Date().toISOString();
  replaceAppointmentServices(id, services);
}

export async function listForRange(
  session: PanelSession,
  from: string,
  to: string,
  therapistId?: number | null,
) {
  const rows = getDatabase()
    .appointments.filter((appt) => {
      if (appt.start_at < from || appt.start_at >= to) return false;
      if (!isAdmin(session)) return appt.therapist_id === session.id;
      if (therapistId !== undefined && therapistId !== null) {
        return appt.therapist_id === therapistId;
      }
      return true;
    })
    .sort((a, b) => a.start_at.localeCompare(b.start_at));

  return hydrateAppointments(rows);
}

export async function listBookingSessions(session: PanelSession, slug: string) {
  const rows = getDatabase()
    .appointments.filter(
      (appt) =>
        appt.slug === slug &&
        (isAdmin(session) || appt.therapist_id === session.id),
    )
    .sort((a, b) =>
      a.start_at === b.start_at ? a.id - b.id : a.start_at.localeCompare(b.start_at),
    );

  return hydrateAppointments(rows);
}

export async function listCustomerAppointments(
  session: PanelSession,
  customerId: number,
) {
  assertCustomerAccess(session, customerId);
  const rows = getDatabase()
    .appointments.filter(
      (appt) =>
        appt.customer_id === customerId &&
        (isAdmin(session) || appt.therapist_id === session.id),
    )
    .sort((a, b) =>
      a.start_at === b.start_at ? a.id - b.id : a.start_at.localeCompare(b.start_at),
    );

  return hydrateAppointments(rows);
}

export async function listAllAppointments(session: PanelSession, limit = 500) {
  const rows = getDatabase()
    .appointments.filter(
      (appt) => isAdmin(session) || appt.therapist_id === session.id,
    )
    .sort((a, b) => b.start_at.localeCompare(a.start_at))
    .slice(0, limit);

  return hydrateAppointments(rows);
}

export async function setAppointmentStatus(
  session: PanelSession,
  id: number,
  status: AppointmentStatus,
) {
  const appointment = assertAppointmentAccess(session, id);
  appointment.status = status;
  appointment.updated_at = new Date().toISOString();
}

export async function deleteAppointment(session: PanelSession, id: number) {
  assertAppointmentAccess(session, id);
  const db = getDatabase();
  db.appointment_services = db.appointment_services.filter(
    (link) => link.appointment_id !== id,
  );
  db.appointments = db.appointments.filter((row) => row.id !== id);
}

export async function completeDayAppointments(
  session: PanelSession,
  from: string,
  to: string,
) {
  const now = new Date().toISOString();
  let changes = 0;

  for (const appt of getDatabase().appointments) {
    if (
      appt.status === "scheduled" &&
      appt.start_at >= from &&
      appt.start_at < to &&
      (isAdmin(session) || appt.therapist_id === session.id)
    ) {
      appt.status = "completed";
      appt.updated_at = now;
      changes++;
    }
  }

  return changes;
}

export async function reopenDayAppointments(
  session: PanelSession,
  from: string,
  to: string,
) {
  const now = new Date().toISOString();
  let changes = 0;

  for (const appt of getDatabase().appointments) {
    if (
      appt.status === "completed" &&
      appt.start_at >= from &&
      appt.start_at < to &&
      (isAdmin(session) || appt.therapist_id === session.id)
    ) {
      appt.status = "scheduled";
      appt.updated_at = now;
      changes++;
    }
  }

  return changes;
}

export async function deleteCustomer(session: PanelSession, id: number) {
  const db = getDatabase();
  assertCustomerAccess(session, id);

  const apptIds = new Set(
    db.appointments.filter((row) => row.customer_id === id).map((row) => row.id),
  );
  db.appointment_services = db.appointment_services.filter(
    (link) => !apptIds.has(link.appointment_id),
  );
  db.appointments = db.appointments.filter((row) => row.customer_id !== id);
  db.customers = db.customers.filter((row) => row.id !== id);

  return listAllCustomers(session);
}
