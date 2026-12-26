import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { getSession } from "@/lib/server/auth";
import {
  MAX_UPLOAD_BYTES,
  contentMatchesExtension,
  extensionFromMime,
  getUploadsDirectory,
} from "@/lib/server/uploads";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return jsonError("برای بارگذاری تصویر باید وارد حساب خود شوید.", 401);
    }

    if (session.role !== "admin") {
      return jsonError("این بخش فقط برای مدیر مرکز قابل دسترسی است.", 403);
    }

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");

    if (!file || typeof file === "string") {
      return jsonError("فایل تصویر را انتخاب کنید.", 400);
    }

    if (file.size <= 0) {
      return jsonError("فایل تصویر خالی است.", 400);
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return jsonError("حجم تصویر نباید بیشتر از ۵ مگابایت باشد.", 400);
    }

    const extension = extensionFromMime(file.type);

    if (!extension) {
      return jsonError(
        "فرمت تصویر پشتیبانی نمی‌شود. فقط JPG، PNG، WEBP، GIF یا AVIF مجاز است.",
        400,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (!contentMatchesExtension(buffer, extension)) {
      return jsonError("محتوای فایل با فرمت تصویر انتخاب‌شده هم‌خوانی ندارد.", 400);
    }

    const directory = getUploadsDirectory();
    await fs.mkdir(directory, { recursive: true });

    const filename = `${randomBytes(16).toString("hex")}.${extension}`;
    await fs.writeFile(path.join(directory, filename), buffer);

    return Response.json({
      filename,
      url: `/api/uploads/${filename}`,
    });
  } catch (error) {
    console.error("Image upload failed:", error);

    return jsonError("بارگذاری تصویر ناموفق بود.", 500);
  }
}
