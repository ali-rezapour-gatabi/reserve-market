import { CalendarDays, Phone, ShieldCheck, UserRound } from "lucide-react"

import { ChangePasswordForm } from "@/components/change-password-form"
import { getSession } from "@/lib/server/auth"
import { toFaDigits } from "@/lib/jalali"

export const metadata = {
  title: "حساب کاربری | اطلس ماساژ",
}

export default async function AccountPage() {
  const session = await getSession()

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">حساب کاربری</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          اطلاعات حساب و امنیت ورود خود را مدیریت کنید.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <UserRound className="size-6" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">
                {session?.full_name ?? "کاربر پنل"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {session?.role === "admin" ? "مدیر مرکز" : "متخصص ماساژ"}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-border pt-5">
            <div className="flex items-center gap-3 text-sm">
              <Phone className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">شماره همراه</span>
              <span className="ms-auto font-medium" dir="ltr">
                {session ? toFaDigits(session.phone) : "-"}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <ShieldCheck className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">وضعیت حساب</span>
              <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">
                فعال
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <CalendarDays className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">اعتبار نشست</span>
              <span className="ms-auto font-medium">۳۰ روز</span>
            </div>
          </div>
        </section>

        <ChangePasswordForm />
      </div>
    </div>
  )
}
