import { getDatabase } from "@/lib/server/db";
import {
  instagramUrl,
  phoneDisplay,
  phoneHref,
  resolvePageSettings,
} from "@/lib/server/page-settings";
import { site } from "@/lib/site";
import type {
  LandingPageContent,
  LandingPageContentService,
} from "@/lib/types";

export function landingImageUrl(filename: string | null) {
  return filename ? `/api/uploads/${encodeURIComponent(filename)}` : null;
}

export function getLandingPageContent(): LandingPageContent {
  const db = getDatabase();
  const settingsRow = db
    .prepare(
      `SELECT address, phone, instagram, hours_json, map_url, map_embed_url
       FROM page_settings
       WHERE id = 1`,
    )
    .get() as
    | {
        address: string;
        phone: string;
        instagram: string;
        hours_json: string | null;
        map_url: string;
        map_embed_url: string;
      }
    | undefined;

  const settings = resolvePageSettings(settingsRow);

  const rows = db
    .prepare(
      `SELECT landing_page_services.service_id,
              services.name AS service_name,
              services.description AS service_description,
              landing_page_services.image_filename
       FROM landing_page_services
       INNER JOIN services ON services.id = landing_page_services.service_id
       ORDER BY landing_page_services.sort_order, landing_page_services.id`,
    )
    .all() as {
    service_id: number;
    service_name: string;
    service_description: string | null;
    image_filename: string | null;
  }[];

  const services: LandingPageContentService[] =
    rows.length > 0
      ? rows.map((row) => ({
          id: row.service_id,
          title: row.service_name,
          description:
            row.service_description?.trim() ||
            "خدمات تخصصی ماساژ با کیفیت و آرامش کامل.",
          image_url: landingImageUrl(row.image_filename),
          icon: null,
        }))
      : site.services.map((service, index) => ({
          id: -(index + 1),
          title: service.title,
          description: service.description,
          image_url: null,
          icon: service.icon,
        }));

  return {
    address: settings.address,
    phoneDisplay: phoneDisplay(settings.phone),
    phoneHref: phoneHref(settings.phone),
    mobileHref: phoneHref(settings.phone),
    instagramHandle: settings.instagram,
    instagramUrl: instagramUrl(settings.instagram),
    hours: settings.hours,
    mapUrl: settings.mapUrl,
    mapEmbedUrl: settings.mapEmbedUrl,
    services,
  };
}
