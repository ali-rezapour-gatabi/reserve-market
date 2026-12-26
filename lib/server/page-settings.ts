import { toFaDigits } from "@/lib/jalali";
import { normalizePhone } from "@/lib/phone";
import { site } from "@/lib/site";
import type { WorkingHour } from "@/lib/types";

export type PageSettingsRow = {
  address: string;
  phone: string;
  instagram: string;
  hours_json: string | null;
  map_url: string;
  map_embed_url: string;
};

export const defaultPageSettings = {
  address: site.address,
  phone: normalizePhone(site.phoneDisplay),
  instagram: site.instagramHandle,
  hours: site.hours as WorkingHour[],
  mapUrl: site.mapUrl,
  mapEmbedUrl: site.mapEmbedUrl,
};

export function parseHours(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as unknown;

    if (!Array.isArray(parsed)) {
      return null;
    }

    const rows: WorkingHour[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") {
        continue;
      }

      const day = String((item as { day?: unknown }).day ?? "").trim();
      const time = String((item as { time?: unknown }).time ?? "").trim();

      if (day && time) {
        rows.push({ day, time });
      }
    }

    return rows.length > 0 ? rows : null;
  } catch {
    return null;
  }
}

export function resolvePageSettings(row?: PageSettingsRow) {
  return {
    address: row?.address.trim() || defaultPageSettings.address,
    phone: normalizePhone(row?.phone ?? "") || defaultPageSettings.phone,
    instagram: row?.instagram.trim() || defaultPageSettings.instagram,
    hours: parseHours(row?.hours_json) ?? defaultPageSettings.hours,
    mapUrl: row?.map_url.trim() || defaultPageSettings.mapUrl,
    mapEmbedUrl:
      row?.map_embed_url.trim() || defaultPageSettings.mapEmbedUrl,
  };
}

export function phoneDisplay(phone: string) {
  return toFaDigits(phone);
}

export function phoneHref(phone: string) {
  const normalized = normalizePhone(phone);

  if (!normalized) {
    return site.phoneHref;
  }

  return `tel:+98${normalized.replace(/^0/, "")}`;
}

export function instagramUrl(handle: string) {
  const normalized = handle.trim().replace(/^@+/, "");

  return normalized
    ? `https://instagram.com/${normalized}`
    : site.instagramUrl;
}

export function normalizeInstagramHandle(value: string) {
  const handle = value
    .trim()
    .replace(
      /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i,
      "",
    )
    .split(/[?#]/)[0]
    .replace(/^@+/, "")
    .replace(/\/+$/, "");

  if (!handle) {
    throw new Error("نام کاربری اینستاگرام را وارد کنید.");
  }

  if (!/^[A-Za-z0-9._]{1,30}$/.test(handle)) {
    throw new Error(
      "نام کاربری اینستاگرام معتبر نیست؛ فقط حروف انگلیسی، عدد، نقطه و زیرخط مجاز است.",
    );
  }

  return handle;
}

export function normalizeHttpUrl(value: string, label: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`${label} معتبر نیست.`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${label} باید با http یا https شروع شود.`);
  }

  return parsed.toString();
}

export function defaultMapUrl(address: string) {
  return `https://maps.google.com/?q=${encodeURIComponent(address)}`;
}

export function defaultMapEmbedUrl(address: string) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}

export function normalizeHoursInput(value: unknown) {
  if (!Array.isArray(value)) {
    throw new Error("فهرست ساعات کاری نامعتبر است.");
  }

  const rows: WorkingHour[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") {
      throw new Error("ردیف ساعات کاری نامعتبر است.");
    }

    const day = String((item as { day?: unknown }).day ?? "").trim();
    const time = String((item as { time?: unknown }).time ?? "").trim();

    if (!day || !time) {
      throw new Error("روز و ساعت کاری را کامل وارد کنید.");
    }

    if (day.length > 60 || time.length > 60) {
      throw new Error("متن روز یا ساعت کاری بیش از حد طولانی است.");
    }

    rows.push({ day, time });
  }

  if (rows.length === 0) {
    throw new Error("حداقل یک ردیف برای ساعات کاری وارد کنید.");
  }

  if (rows.length > 14) {
    throw new Error("حداکثر ۱۴ ردیف برای ساعات کاری مجاز است.");
  }

  return rows;
}
