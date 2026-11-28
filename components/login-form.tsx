"use client"

import { useState, type FormEvent } from "react"
import {
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  Leaf,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react"

import { PersianNumberInput } from "@/components/persian-number-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { site } from "@/lib/site"

type LoginResponse = {
  ok?: boolean
  error?: string
  redirectTo?: string
}

export function LoginForm({
  mainUrl,
}: {
  mainUrl: string
}) {
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      })

      const payload = (await response.json().catch(() => null)) as
        | LoginResponse
        | null

      if (!response.ok) {
        setError(payload?.error ?? "ورود ناموفق بود. دوباره تلاش کنید.")
        setLoading(false)
        return
      }

      window.location.assign(payload?.redirectTo ?? "/")
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.")
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -end-24 -top-24 size-96 rounded-full border border-primary-foreground/10" />
        <div className="pointer-events-none absolute -bottom-32 -start-20 size-[28rem] rounded-full border border-primary-foreground/10" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.14),transparent_50%)]" />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-foreground/10">
              <Leaf className="size-5" />
            </span>
            <div>
              <p className="text-base font-semibold">{site.name}</p>
              <p className="text-[10px] tracking-[0.2em] text-primary-foreground/60">
                {site.englishName}
              </p>
            </div>
          </div>

          <div className="mt-24 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-3 py-1.5 text-xs">
              <Sparkles className="size-3.5" />
              پنل مدیریت مرکز
            </span>
            <h2 className="mt-5 text-3xl font-medium leading-relaxed">
              مدیریت آرامش،
              <br />
              با یک تجربه ساده و سریع.
            </h2>
            <p className="mt-4 text-sm leading-7 text-primary-foreground/70">
              نوبت‌ها، مشتریان، خدمات و متخصص‌ها را از یک‌جا مدیریت کنید. همه‌چیز
              آماده است تا روی مهم‌ترین کار تمرکز کنید.
            </p>
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-primary-foreground/10 p-4 backdrop-blur-sm">
            <ShieldCheck className="size-5 text-accent" />
            <p className="mt-3 text-xs text-primary-foreground/70">
              دسترسی امن
            </p>
            <p className="mt-1 text-sm font-medium">ورود با شماره همراه</p>
          </div>
          <div className="rounded-2xl bg-primary-foreground/10 p-4 backdrop-blur-sm">
            <LockKeyhole className="size-5 text-accent" />
            <p className="mt-3 text-xs text-primary-foreground/70">
              نشست محافظت‌شده
            </p>
            <p className="mt-1 text-sm font-medium">۳۰ روز اعتبار</p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <a
            href={mainUrl}
            className="inline-flex items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowRight className="size-4" />
            بازگشت به وب‌سایت
          </a>

          <div className="mt-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Leaf className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">{site.name}</p>
              <p className="text-[10px] tracking-[0.18em] text-muted-foreground">
                {site.englishName}
              </p>
            </div>
          </div>

          <div className="mt-8 lg:mt-16">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
              <LockKeyhole className="size-3.5" />
              ورود امن
            </span>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
              ورود به پنل مدیریت
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              با شماره همراه و رمز عبور خود وارد شوید. اگر حساب ندارید، با
              مدیر مرکز تماس بگیرید.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="phone">شماره همراه</Label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-muted-foreground" />
                <PersianNumberInput
                  id="phone"
                  name="phone"
                  autoComplete="tel"
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  value={phone}
                  onValueChange={setPhone}
                  className="h-12 pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="password">رمز عبور</Label>
                <span className="text-[11px] text-muted-foreground">
                  حداقل ۴ کاراکتر
                </span>
              </div>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="رمز عبور خود را وارد کنید"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-12 pe-10 ps-11 text-sm"
                  dir="ltr"
                  required
                  minLength={4}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={
                    showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"
                  }
                  className="absolute inset-y-0 start-1 my-auto flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs leading-6 text-destructive"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="h-12 w-full text-sm"
            >
              {loading ? "در حال ورود..." : "ورود به پنل"}
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-border bg-muted/40 p-4 text-[11px] leading-6 text-muted-foreground">
            دسترسی به پنل فقط برای کاربران مجاز مرکز فعال است. در صورت فراموشی
            رمز عبور با مدیر سیستم تماس بگیرید.
          </div>

          <p className="mt-8 text-center text-[11px] text-muted-foreground">
            © ۱۴۰۵ {site.name}
          </p>
        </div>
      </section>
    </main>
  )
}
