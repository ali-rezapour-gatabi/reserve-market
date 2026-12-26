import { getDatabase } from "@/lib/server/db";
import { landingImageUrl } from "@/lib/server/landing";
import {
  defaultMapEmbedUrl,
  defaultMapUrl,
  normalizeHoursInput,
  normalizeHttpUrl,
  normalizeInstagramHandle,
  resolvePageSettings,
  type PageSettingsRow,
} from "@/lib/server/page-settings";
import { hashPassword } from "@/lib/server/password";
import {
  deleteUploadFile,
  isManagedUploadName,
  uploadExists,
} from "@/lib/server/uploads";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { toEnDigits } from "@/lib/jalali";
import type {
  AppointmentEdit,
  AppointmentRow,
  AppointmentStatus,
  Customer,
  CustomerInput,
  CustomerListRow,
  LandingPageInput,
  LandingPageService,
  LandingPageSettings,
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

function ownerCondition(column: string, ownerId: number | null) {
  return ownerId === null ? `${column} IS NULL` : `${column} = ?`;
}

function ownerParams(ownerId: number | null) {
  return ownerId === null ? [] : [ownerId];
}

function getTherapistOwner(id: number) {
  const db = getDatabase();

  return db
    .prepare("SELECT id, role, is_active FROM therapists WHERE id = ?")
    .get(id) as { id: number; role: PanelRole; is_active: number } | undefined;
}

/* -------------------------------------------------------------------------- */
/* Services                                                                   */
/* -------------------------------------------------------------------------- */

const serviceSelect = `SELECT services.id,
            services.name,
            services.description,
            services.duration_minutes,
            services.price,
            services.is_active,
            services.therapist_id,
            therapists.name AS therapist_name
     FROM services
     LEFT JOIN therapists ON therapists.id = services.therapist_id`;

export async function listAllServices(session: PanelSession) {
  const db = getDatabase();

  if (isAdmin(session)) {
    return db
      .prepare(`${serviceSelect} ORDER BY services.id`)
      .all() as Service[];
  }

  return db
    .prepare(
      `${serviceSelect} WHERE services.therapist_id = ? ORDER BY services.id`,
    )
    .all(session.id) as Service[];
}

export async function listServices(session: PanelSession) {
  const db = getDatabase();

  if (isAdmin(session)) {
    return db
      .prepare(
        `${serviceSelect} WHERE services.is_active = 1 ORDER BY services.id`,
      )
      .all() as Service[];
  }

  return db
    .prepare(
      `${serviceSelect} WHERE services.is_active = 1 AND services.therapist_id = ? ORDER BY services.id`,
    )
    .all(session.id) as Service[];
}

function resolveServices(ids: number[], ownerId: number | null) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];

  if (unique.length === 0) {
    return { services: [] as Service[], price: 0 };
  }

  const db = getDatabase();
  const placeholders = unique.map(() => "?").join(", ");
  const ownerSql = ownerCondition("services.therapist_id", ownerId);
  const rows = db
    .prepare(
      `${serviceSelect}
       WHERE services.id IN (${placeholders}) AND ${ownerSql}`,
    )
    .all(...unique, ...ownerParams(ownerId)) as Service[];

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

  const owner = getTherapistOwner(requestedOwnerId);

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

  db.prepare(
    "INSERT INTO services (name, description, duration_minutes, price, therapist_id) VALUES (?, ?, ?, ?, ?)",
  ).run(
    input.name,
    input.description.length > 0 ? input.description : null,
    input.duration_minutes,
    input.price,
    ownerId,
  );

  return listAllServices(session);
}

export async function updateService(
  session: PanelSession,
  id: number,
  input: ServiceInput,
) {
  const db = getDatabase();
  const existing = db
    .prepare("SELECT therapist_id FROM services WHERE id = ?")
    .get(id) as { therapist_id: number | null } | undefined;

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
    const referencing = db
      .prepare(
        "SELECT COUNT(*) AS count FROM appointment_services WHERE service_id = ?",
      )
      .get(id) as { count: number };

    if ((referencing?.count ?? 0) > 0) {
      throw new Error(
        "این خدمت در نوبت‌ها استفاده شده است؛ ابتدا نوبت‌های مرتبط را اصلاح کنید.",
      );
    }
  }

  db.prepare(
    `UPDATE services
     SET name = ?,
         description = ?,
         duration_minutes = ?,
         price = ?,
         therapist_id = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(
    input.name,
    input.description.length > 0 ? input.description : null,
    input.duration_minutes,
    input.price,
    nextOwnerId,
    new Date().toISOString(),
    id,
  );

  return listAllServices(session);
}

export async function setServiceActive(
  session: PanelSession,
  id: number,
  active: boolean,
) {
  const db = getDatabase();
  const existing = db
    .prepare("SELECT therapist_id FROM services WHERE id = ?")
    .get(id) as { therapist_id: number | null } | undefined;

  if (!existing) {
    throw new Error("خدمت پیدا نشد.");
  }

  if (!isAdmin(session) && existing.therapist_id !== session.id) {
    throw new Error("این خدمت متعلق به متخصص دیگری است.");
  }

  db.prepare(
    "UPDATE services SET is_active = ?, updated_at = ? WHERE id = ?",
  ).run(active ? 1 : 0, new Date().toISOString(), id);

  return listAllServices(session);
}

export async function deleteService(session: PanelSession, id: number) {
  const db = getDatabase();
  const existing = db
    .prepare("SELECT therapist_id FROM services WHERE id = ?")
    .get(id) as { therapist_id: number | null } | undefined;

  if (!existing) {
    throw new Error("خدمت پیدا نشد.");
  }

  if (!isAdmin(session) && existing.therapist_id !== session.id) {
    throw new Error("این خدمت متعلق به متخصص دیگری است.");
  }

  const referencing = db
    .prepare(
      "SELECT COUNT(*) AS count FROM appointment_services WHERE service_id = ?",
    )
    .get(id) as { count: number };

  if ((referencing?.count ?? 0) > 0) {
    throw new Error(
      "این خدمت در نوبت‌ها استفاده شده است؛ نمی‌توان آن را حذف کرد. به‌جای حذف، آن را غیرفعال کنید.",
    );
  }

  const landingImages = db
    .prepare(
      "SELECT image_filename FROM landing_page_services WHERE service_id = ?",
    )
    .all(id) as { image_filename: string | null }[];

  db.prepare("DELETE FROM services WHERE id = ?").run(id);

  for (const item of landingImages) {
    deleteUploadFile(item.image_filename);
  }

  return listAllServices(session);
}

/* -------------------------------------------------------------------------- */
/* Landing page settings                                                      */
/* -------------------------------------------------------------------------- */

function landingPageServices() {
  const db = getDatabase();

  return (
    db
      .prepare(
        `SELECT landing_page_services.service_id,
                services.name AS service_name,
                services.description AS service_description,
                services.price AS service_price,
                services.duration_minutes AS service_duration_minutes,
                landing_page_services.image_filename,
                landing_page_services.sort_order
         FROM landing_page_services
         INNER JOIN services ON services.id = landing_page_services.service_id
         ORDER BY landing_page_services.sort_order, landing_page_services.id`,
      )
      .all() as Omit<LandingPageService, "image_url">[]
  ).map((row) => ({
    ...row,
    image_url: landingImageUrl(row.image_filename),
  }));
}

export async function getLandingPageSettings(
  session: PanelSession,
): Promise<LandingPageSettings> {
  requireAdmin(session);
  const db = getDatabase();
  const settingsRow = db
    .prepare(
      `SELECT address, phone, instagram, hours_json, map_url, map_embed_url
       FROM page_settings
       WHERE id = 1`,
    )
    .get() as PageSettingsRow | undefined;
  const settings = resolvePageSettings(settingsRow);

  return {
    ...settings,
    services: landingPageServices(),
  };
}

export async function saveLandingPageSettings(
  session: PanelSession,
  input: LandingPageInput,
): Promise<LandingPageSettings> {
  requireAdmin(session);
  const db = getDatabase();
  const address = String(input.address ?? "").trim();

  if (!address) {
    throw new Error("آدرس مرکز را وارد کنید.");
  }

  if (address.length > 500) {
    throw new Error("آدرس مرکز نباید بیشتر از ۵۰۰ کاراکتر باشد.");
  }

  const phone = normalizePhone(String(input.phone ?? ""));

  if (!isValidPhone(phone)) {
    throw new Error("شماره همراه باید با ۰۹ شروع شده و ۱۱ رقم باشد.");
  }

  const instagram = normalizeInstagramHandle(String(input.instagram ?? ""));
  const hours = normalizeHoursInput(input.hours);
  const mapUrl =
    normalizeHttpUrl(String(input.mapUrl ?? ""), "لینک موقعیت روی نقشه") ||
    defaultMapUrl(address);
  const mapEmbedUrl =
    normalizeHttpUrl(
      String(input.mapEmbedUrl ?? ""),
      "لینک نمایش نقشه",
    ) || defaultMapEmbedUrl(address);

  if (!Array.isArray(input.services)) {
    throw new Error("فهرست خدمات صفحه نامعتبر است.");
  }

  const serviceIds = new Set(
    (db.prepare("SELECT id FROM services").all() as { id: number }[]).map(
      (row) => row.id,
    ),
  );
  const selectedIds = new Set<number>();
  const items: { service_id: number; image_filename: string | null }[] = [];

  for (const item of input.services) {
    if (
      !item ||
      !Number.isSafeInteger(item.service_id) ||
      !serviceIds.has(item.service_id)
    ) {
      throw new Error("یکی از خدمات انتخاب‌شده پیدا نشد.");
    }

    if (selectedIds.has(item.service_id)) {
      throw new Error("هر خدمت را فقط یک بار می‌توانید انتخاب کنید.");
    }

    selectedIds.add(item.service_id);
    const imageFilename =
      typeof item.image_filename === "string" && item.image_filename.length > 0
        ? item.image_filename
        : null;

    if (imageFilename) {
      if (
        !isManagedUploadName(imageFilename) ||
        !uploadExists(imageFilename)
      ) {
        throw new Error(
          "تصویر یکی از خدمات پیدا نشد؛ لطفاً تصویر را دوباره بارگذاری کنید.",
        );
      }
    }

    items.push({ service_id: item.service_id, image_filename: imageFilename });
  }

  const previousImages = (
    db
      .prepare(
        "SELECT image_filename FROM landing_page_services WHERE image_filename IS NOT NULL",
      )
      .all() as { image_filename: string }[]
  ).map((row) => row.image_filename);

  const now = new Date().toISOString();
  const save = db.transaction(() => {
    db.prepare(
      `INSERT INTO page_settings
         (id, address, phone, instagram, hours_json, map_url, map_embed_url, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         address = excluded.address,
         phone = excluded.phone,
         instagram = excluded.instagram,
         hours_json = excluded.hours_json,
         map_url = excluded.map_url,
         map_embed_url = excluded.map_embed_url,
         updated_at = excluded.updated_at`,
    ).run(
      address,
      phone,
      instagram,
      JSON.stringify(hours),
      mapUrl,
      mapEmbedUrl,
      now,
    );

    db.prepare("DELETE FROM landing_page_services").run();

    const insert = db.prepare(
      `INSERT INTO landing_page_services
         (service_id, image_filename, sort_order, updated_at)
       VALUES (?, ?, ?, ?)`,
    );

    items.forEach((item, index) => {
      insert.run(item.service_id, item.image_filename, index, now);
    });
  });

  save.immediate();

  const currentImages = new Set(
    items
      .map((item) => item.image_filename)
      .filter((value): value is string => value !== null),
  );

  for (const filename of new Set(previousImages)) {
    if (!currentImages.has(filename)) {
      deleteUploadFile(filename);
    }
  }

  return {
    address,
    phone,
    instagram,
    hours,
    mapUrl,
    mapEmbedUrl,
    services: landingPageServices(),
  };
}

/* -------------------------------------------------------------------------- */
/* Therapists                                                                 */
/* -------------------------------------------------------------------------- */

const therapistSelect = `SELECT id,
            name,
            specialty,
            phone,
            description,
            role,
            CASE
              WHEN password_hash IS NOT NULL AND TRIM(password_hash) <> ''
              THEN 1
              ELSE 0
            END AS has_password,
            is_active
     FROM therapists`;

function normalizeTherapistPhone(value: string) {
  const phone = normalizePhone(value);

  if (phone.length > 0 && !isValidPhone(phone)) {
    throw new Error("شماره موبایل باید با ۰۹ شروع شده و ۱۱ رقم باشد.");
  }

  return phone;
}

function assertTherapistPhoneIsAvailable(
  db: ReturnType<typeof getDatabase>,
  phone: string,
  excludeId?: number,
) {
  if (phone.length === 0) {
    return;
  }

  const rows = db.prepare("SELECT id, phone FROM therapists").all() as {
    id: number;
    phone: string | null;
  }[];

  const duplicate = rows.some(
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
  const db = getDatabase();

  return db.prepare(`${therapistSelect} ORDER BY id`).all() as Therapist[];
}

export async function listTherapists(session: PanelSession) {
  const db = getDatabase();

  if (isAdmin(session)) {
    return db
      .prepare(
        `${therapistSelect} WHERE is_active = 1 AND role = 'therapist' ORDER BY name`,
      )
      .all() as Therapist[];
  }

  return db
    .prepare(`${therapistSelect} WHERE is_active = 1 AND id = ? ORDER BY name`)
    .all(session.id) as Therapist[];
}

export async function createTherapist(
  session: PanelSession,
  input: TherapistInput,
) {
  requireAdmin(session);
  const db = getDatabase();
  const phone = normalizeTherapistPhone(input.phone);

  assertTherapistPhoneIsAvailable(db, phone);

  const role: PanelRole = input.role === "admin" ? "admin" : "therapist";

  db.prepare(
    "INSERT INTO therapists (name, specialty, phone, description, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    input.name,
    input.specialty.length > 0 ? input.specialty : null,
    phone.length > 0 ? phone : null,
    input.description.length > 0 ? input.description : null,
    therapistPasswordHash(input.password),
    role,
  );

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

  assertTherapistPhoneIsAvailable(db, phone, id);

  const role: PanelRole = input.role === "admin" ? "admin" : "therapist";

  db.prepare(
    `UPDATE therapists
     SET name = ?,
         specialty = ?,
         phone = ?,
         description = ?,
         password_hash = COALESCE(?, password_hash),
         role = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(
    input.name,
    input.specialty.length > 0 ? input.specialty : null,
    phone.length > 0 ? phone : null,
    input.description.length > 0 ? input.description : null,
    therapistPasswordHash(input.password),
    role,
    new Date().toISOString(),
    id,
  );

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

  const db = getDatabase();

  db.prepare(
    "UPDATE therapists SET is_active = ?, updated_at = ? WHERE id = ?",
  ).run(active ? 1 : 0, new Date().toISOString(), id);

  return listAllTherapists(session);
}

export async function deleteTherapist(session: PanelSession, id: number) {
  requireAdmin(session);

  if (id === session.id) {
    throw new Error("نمی‌توانید حساب ادمین خودتان را حذف کنید.");
  }

  const db = getDatabase();

  const referencing = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM appointments WHERE therapist_id = ?) +
         (SELECT COUNT(*) FROM customers WHERE therapist_id = ?) +
         (SELECT COUNT(*) FROM services WHERE therapist_id = ?) AS count`,
    )
    .get(id, id, id) as { count: number };

  if ((referencing?.count ?? 0) > 0) {
    throw new Error(
      "این متخصص داده یا نوبتی دارد؛ نمی‌توان او را حذف کرد. به‌جای حذف، او را غیرفعال کنید.",
    );
  }

  db.prepare("DELETE FROM therapists WHERE id = ?").run(id);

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
    .trim();
}

export async function listCustomers(session: PanelSession, limit = 20) {
  const db = getDatabase();

  if (isAdmin(session)) {
    return db
      .prepare(
        "SELECT id, full_name, phone, notes, referral, updated_at, therapist_id FROM customers WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT ?",
      )
      .all(limit) as Customer[];
  }

  return db
    .prepare(
      "SELECT id, full_name, phone, notes, referral, updated_at, therapist_id FROM customers WHERE deleted_at IS NULL AND therapist_id = ? ORDER BY updated_at DESC LIMIT ?",
    )
    .all(session.id, limit) as Customer[];
}

export async function listAllCustomers(session: PanelSession) {
  const db = getDatabase();
  const scope = isAdmin(session) ? "" : " WHERE customers.therapist_id = ?";
  const appointmentScope = isAdmin(session)
    ? ""
    : " AND appointments.therapist_id = ?";
  const params = isAdmin(session) ? [] : [session.id, session.id];

  return db
    .prepare(
      `SELECT customers.id,
              customers.full_name,
              customers.phone,
              customers.notes,
              customers.referral,
              customers.therapist_id,
              customers.updated_at,
              therapists.name AS therapist_name,
              COUNT(appointments.id) AS total_sessions,
              COALESCE(SUM(CASE WHEN appointments.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_sessions,
              MAX(appointments.start_at) AS last_session_at
       FROM customers
       LEFT JOIN therapists ON therapists.id = customers.therapist_id
       LEFT JOIN appointments ON appointments.customer_id = customers.id${appointmentScope}
       ${scope}
       GROUP BY customers.id
       ORDER BY customers.updated_at DESC`,
    )
    .all(...params) as CustomerListRow[];
}

function getCustomerOwner(id: number) {
  const db = getDatabase();

  return db
    .prepare(
      "SELECT id, therapist_id FROM customers WHERE id = ? AND deleted_at IS NULL",
    )
    .get(id) as { id: number; therapist_id: number | null } | undefined;
}

function assertCustomerAccess(session: PanelSession, id: number) {
  const customer = getCustomerOwner(id);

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
    const ownerSql = ownerCondition("therapist_id", customer.therapist_id);
    const duplicate = db
      .prepare(
        `SELECT id FROM customers
         WHERE phone = ?
           AND id != ?
           AND deleted_at IS NULL
           AND ${ownerSql}
         LIMIT 1`,
      )
      .get(phone, id, ...ownerParams(customer.therapist_id)) as
      { id: number } | undefined;

    if (duplicate) {
      throw new Error("این شماره موبایل برای مشتری دیگری ثبت شده است.");
    }
  }

  db.prepare(
    "UPDATE customers SET full_name = ?, phone = ?, referral = ?, updated_at = ? WHERE id = ?",
  ).run(
    fullName,
    phone,
    referral.length > 0 ? referral : null,
    new Date().toISOString(),
    id,
  );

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
  const like = `%${needle}%`;
  const scope = isAdmin(session) ? "" : " AND therapist_id = ?";
  const params = isAdmin(session) ? [] : [session.id];

  return db
    .prepare(
      `SELECT id, full_name, phone, notes, referral, updated_at, therapist_id
       FROM customers
       WHERE deleted_at IS NULL
         AND (
           REPLACE(REPLACE(full_name, 'ي', 'ی'), 'ك', 'ک') LIKE ?
           OR REPLACE(phone, ' ', '') LIKE ?
         )
         ${scope}
       ORDER BY
         CASE WHEN REPLACE(REPLACE(full_name, 'ي', 'ی'), 'ك', 'ک') = ? THEN 0 ELSE 1 END,
         updated_at DESC
       LIMIT ?`,
    )
    .all(like, like.replace(/\s/g, ""), ...params, needle, limit) as Customer[];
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
  const ownerSql = ownerCondition("therapist_id", ownerId);
  const statement = db.prepare(
    `SELECT COUNT(*) AS count
     FROM appointments
     WHERE status = 'scheduled'
       AND ${ownerSql}
       AND id != ?
       AND start_at < ?
       AND end_at > ?`,
  );

  for (const session of sessions) {
    const row = statement.get(
      ...ownerParams(ownerId),
      excludeId ?? -1,
      session.end_at,
      session.start_at,
    ) as { count: number };

    if ((row?.count ?? 0) > 0) {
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

  const existing =
    phone.length > 0
      ? (db
          .prepare(
            "SELECT id FROM customers WHERE phone = ? AND therapist_id = ? AND deleted_at IS NULL LIMIT 1",
          )
          .get(phone, ownerId) as { id: number } | undefined)
      : (db
          .prepare(
            "SELECT id FROM customers WHERE (phone = '' OR phone IS NULL) AND full_name = ? AND therapist_id = ? AND deleted_at IS NULL LIMIT 1",
          )
          .get(fullName, ownerId) as { id: number } | undefined);

  if (existing) {
    db.prepare(
      "UPDATE customers SET full_name = ?, referral = COALESCE(NULLIF(?, ''), referral) WHERE id = ?",
    ).run(fullName, referral, existing.id);

    return existing.id;
  }

  const result = db
    .prepare(
      "INSERT INTO customers (full_name, phone, referral, therapist_id) VALUES (?, ?, ?, ?)",
    )
    .run(fullName, phone, referral.length > 0 ? referral : null, ownerId);

  return Number(result.lastInsertRowid);
}

function replaceAppointmentServices(
  appointmentId: number,
  services: Service[],
) {
  const db = getDatabase();

  db.prepare("DELETE FROM appointment_services WHERE appointment_id = ?").run(
    appointmentId,
  );

  const insert = db.prepare(
    "INSERT OR IGNORE INTO appointment_services (appointment_id, service_id) VALUES (?, ?)",
  );

  for (const item of services) {
    insert.run(appointmentId, item.id);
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

  const owner = getTherapistOwner(requestedTherapistId);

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

  const create = db.transaction(() => {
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

    const insert = db.prepare(
      "INSERT INTO appointments (customer_id, service_id, therapist_id, start_at, end_at, price, status, notes, slug) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );

    for (const item of booking.sessions) {
      const result = insert.run(
        customerId,
        services[0]?.id ?? null,
        ownerId,
        item.start_at,
        item.end_at,
        price,
        booking.appointment.status,
        booking.appointment.notes.length > 0
          ? booking.appointment.notes
          : null,
        slug,
      );

      replaceAppointmentServices(Number(result.lastInsertRowid), services);
    }

    return booking.sessions.length;
  });

  return create.immediate();
}

const appointmentSelect = `SELECT appointments.id,
            appointments.slug,
            appointments.start_at,
            appointments.end_at,
            appointments.price,
            appointments.status,
            appointments.notes,
            appointments.therapist_id,
            customers.referral,
            customers.full_name,
            customers.phone,
            therapists.name AS therapist_name
     FROM appointments
     INNER JOIN customers ON customers.id = appointments.customer_id
     LEFT JOIN therapists ON therapists.id = appointments.therapist_id`;

type AppointmentBaseRow = Omit<AppointmentRow, "service_ids" | "service_names">;

function withServices(rows: AppointmentBaseRow[]) {
  if (rows.length === 0) {
    return [] as AppointmentRow[];
  }

  const db = getDatabase();
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(", ");
  const links = db
    .prepare(
      `SELECT appointment_services.appointment_id AS appointment_id,
              appointment_services.service_id AS service_id,
              services.name AS name
       FROM appointment_services
       INNER JOIN services ON services.id = appointment_services.service_id
       WHERE appointment_services.appointment_id IN (${placeholders})
       ORDER BY appointment_services.appointment_id, appointment_services.service_id`,
    )
    .all(...ids) as {
    appointment_id: number;
    service_id: number;
    name: string;
  }[];

  const grouped = new Map<number, { id: number; name: string }[]>();

  for (const link of links) {
    const list = grouped.get(link.appointment_id) ?? [];
    list.push({ id: link.service_id, name: link.name });
    grouped.set(link.appointment_id, list);
  }

  return rows.map((row) => {
    const services = grouped.get(row.id) ?? [];

    return {
      ...row,
      service_ids: services.map((item) => item.id),
      service_names: services.map((item) => item.name),
    };
  });
}

function getAppointmentOwner(id: number) {
  const db = getDatabase();

  return db
    .prepare("SELECT id, therapist_id FROM appointments WHERE id = ?")
    .get(id) as { id: number; therapist_id: number | null } | undefined;
}

function assertAppointmentAccess(session: PanelSession, id: number) {
  const appointment = getAppointmentOwner(id);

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
  const db = getDatabase();

  const update = db.transaction(() => {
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

    db.prepare(
      "UPDATE appointments SET service_id = ?, start_at = ?, end_at = ?, price = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?",
    ).run(
      services[0]?.id ?? null,
      input.start_at,
      input.end_at,
      price,
      input.status,
      input.notes.length > 0 ? input.notes : null,
      new Date().toISOString(),
      id,
    );

    replaceAppointmentServices(id, services);
  });

  update.immediate();
}

export async function listForRange(
  session: PanelSession,
  from: string,
  to: string,
  therapistId?: number | null,
) {
  const db = getDatabase();
  const filters = ["appointments.start_at >= ?", "appointments.start_at < ?"];
  const params: (string | number)[] = [from, to];

  if (!isAdmin(session)) {
    filters.push("appointments.therapist_id = ?");
    params.push(session.id);
  } else if (therapistId !== undefined && therapistId !== null) {
    filters.push("appointments.therapist_id = ?");
    params.push(therapistId);
  }

  const rows = db
    .prepare(
      `${appointmentSelect}
       WHERE ${filters.join(" AND ")}
       ORDER BY appointments.start_at`,
    )
    .all(...params) as AppointmentBaseRow[];

  return withServices(rows);
}

export async function listBookingSessions(session: PanelSession, slug: string) {
  const db = getDatabase();
  const scope = isAdmin(session) ? "" : " AND appointments.therapist_id = ?";
  const params = isAdmin(session) ? [slug] : [slug, session.id];

  const rows = db
    .prepare(
      `${appointmentSelect}
       WHERE appointments.slug = ?${scope}
       ORDER BY appointments.start_at, appointments.id`,
    )
    .all(...params) as AppointmentBaseRow[];

  return withServices(rows);
}

export async function listCustomerAppointments(
  session: PanelSession,
  customerId: number,
) {
  const db = getDatabase();
  assertCustomerAccess(session, customerId);
  const scope = isAdmin(session) ? "" : " AND appointments.therapist_id = ?";
  const params = isAdmin(session) ? [customerId] : [customerId, session.id];

  const rows = db
    .prepare(
      `${appointmentSelect}
       WHERE customers.id = ?${scope}
       ORDER BY appointments.start_at, appointments.id`,
    )
    .all(...params) as AppointmentBaseRow[];

  return withServices(rows);
}

export async function listAllAppointments(session: PanelSession, limit = 500) {
  const db = getDatabase();
  const scope = isAdmin(session) ? "" : " WHERE appointments.therapist_id = ?";
  const params = isAdmin(session) ? [limit] : [session.id, limit];

  const rows = db
    .prepare(
      `${appointmentSelect}
       ${scope}
       ORDER BY appointments.start_at DESC
       LIMIT ?`,
    )
    .all(...params) as AppointmentBaseRow[];

  return withServices(rows);
}

export async function setAppointmentStatus(
  session: PanelSession,
  id: number,
  status: AppointmentStatus,
) {
  assertAppointmentAccess(session, id);
  const db = getDatabase();

  db.prepare(
    "UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?",
  ).run(status, new Date().toISOString(), id);
}

export async function deleteAppointment(session: PanelSession, id: number) {
  assertAppointmentAccess(session, id);
  const db = getDatabase();

  const remove = db.transaction(() => {
    db.prepare("DELETE FROM appointment_services WHERE appointment_id = ?").run(
      id,
    );
    db.prepare("DELETE FROM appointments WHERE id = ?").run(id);
  });

  remove();
}

export async function completeDayAppointments(
  session: PanelSession,
  from: string,
  to: string,
) {
  const db = getDatabase();
  const scope = isAdmin(session) ? "" : " AND therapist_id = ?";
  const params = isAdmin(session) ? [] : [session.id];

  const result = db
    .prepare(
      `UPDATE appointments
       SET status = 'completed', updated_at = ?
       WHERE status = 'scheduled'
         AND start_at >= ?
         AND start_at < ?${scope}`,
    )
    .run(new Date().toISOString(), from, to, ...params);

  return result.changes;
}

export async function reopenDayAppointments(
  session: PanelSession,
  from: string,
  to: string,
) {
  const db = getDatabase();
  const scope = isAdmin(session) ? "" : " AND therapist_id = ?";
  const params = isAdmin(session) ? [] : [session.id];

  const result = db
    .prepare(
      `UPDATE appointments
       SET status = 'scheduled', updated_at = ?
       WHERE status = 'completed'
         AND start_at >= ?
         AND start_at < ?${scope}`,
    )
    .run(new Date().toISOString(), from, to, ...params);

  return result.changes;
}

export async function deleteCustomer(session: PanelSession, id: number) {
  const db = getDatabase();
  assertCustomerAccess(session, id);

  const remove = db.transaction(() => {
    const appointments = db
      .prepare("SELECT id FROM appointments WHERE customer_id = ?")
      .all(id) as { id: number }[];

    const removeLinks = db.prepare(
      "DELETE FROM appointment_services WHERE appointment_id = ?",
    );

    for (const appointment of appointments) {
      removeLinks.run(appointment.id);
    }

    db.prepare("DELETE FROM appointments WHERE customer_id = ?").run(id);
    db.prepare("DELETE FROM customers WHERE id = ?").run(id);
  });

  remove();

  return listAllCustomers(session);
}
