import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { isPanelHost, SESSION_COOKIE } from "@/lib/panel";
import { changePassword, getSession } from "@/lib/server/auth";

export const runtime = "nodejs";

type PasswordBody = {
  currentPassword?: string;
  newPassword?: string;
};

export async function POST(request: Request) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { error: "برای ادامه باید وارد حساب خود شوید." },
      { status: 401 },
    );
  }

  const body = (await request.json().catch(() => null)) as PasswordBody | null;
  const currentPassword = body?.currentPassword ?? "";
  const newPassword = body?.newPassword ?? "";

  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "رمز عبور جدید باید حداقل ۶ کاراکتر باشد." },
      { status: 400 },
    );
  }

  const changed = changePassword(session.id, currentPassword, newPassword);

  if (!changed) {
    return NextResponse.json(
      { error: "رمز عبور فعلی درست نیست." },
      { status: 400 },
    );
  }

  const requestHeaders = await headers();
  const redirectTo = isPanelHost(requestHeaders.get("host"))
    ? "/login"
    : "/panel/login";

  const protocol =
    requestHeaders.get("x-forwarded-proto")?.split(",")[0].trim() ?? "http";
  const response = NextResponse.json({ ok: true, redirectTo });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: protocol === "https" ? "none" : "lax",
    secure: protocol === "https",
    path: "/",
    maxAge: 0,
  });

  return response;
}
