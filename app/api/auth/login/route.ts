import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { verifyAltcha } from "@/lib/altcha";

import { isPanelHost, SESSION_COOKIE } from "@/lib/panel";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { authenticate, createSession } from "@/lib/server/auth";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/server/rate-limit";

export const runtime = "nodejs";

type LoginBody = {
  phone?: string;
  password?: string;
  altcha?: string;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as LoginBody | null;

  if (!(await verifyAltcha(body?.altcha))) {
    return NextResponse.json(
      {
        error: "تأیید امنیتی نامعتبر یا منقضی شده است. دوباره تلاش کنید.",
      },
      { status: 403 },
    );
  }

  const phone = normalizePhone(body?.phone ?? "");
  const password = body?.password ?? "";

  if (!isValidPhone(phone) || password.length < 4) {
    return NextResponse.json(
      { error: "شماره همراه یا رمز عبور معتبر نیست." },
      { status: 400 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  const rateKey = `${ip}:${phone}`;
  const rateLimit = checkLoginRateLimit(rateKey);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          "تعداد تلاش‌های ناموفق زیاد است. چند دقیقه بعد دوباره تلاش کنید.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfter),
        },
      },
    );
  }

  const user = authenticate(phone, password);

  if (!user) {
    recordLoginFailure(rateKey);

    return NextResponse.json(
      { error: "شماره همراه یا رمز عبور اشتباه است." },
      { status: 401 },
    );
  }

  clearLoginFailures(rateKey);

  const { token, expiresAt } = createSession(user.id);

  const requestHeaders = await headers();

  const redirectTo = isPanelHost(requestHeaders.get("host")) ? "/" : "/panel";

  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ??
    new URL(request.url).protocol.replace(":", "");

  const response = NextResponse.json({
    ok: true,
    redirectTo,
    user,
  });

  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: protocol === "https" ? "none" : "lax",
    secure: protocol === "https",
    path: "/",
    expires: expiresAt,
  });

  return response;
}
