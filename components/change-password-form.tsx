"use client"

import { useState, type FormEvent } from "react"
import {
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type PasswordResponse = {
  ok?: boolean
  error?: string
  redirectTo?: string
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength = 6,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  minLength?: number
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <LockIcon />
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 pe-10 ps-11 text-sm"
          dir="ltr"
          required
          minLength={minLength}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
          className="absolute inset-y-0 start-1 my-auto flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  )
}

function LockIcon() {
  return (
    <ShieldCheck className="pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-muted-foreground" />
  )
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (newPassword !== confirmPassword) {
      setError("تکرار رمز عبور جدید با رمز عبور جدید یکسان نیست.")
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      const payload = (await response.json().catch(() => null)) as
        | PasswordResponse
        | null

      if (!response.ok) {
        setError(payload?.error ?? "تغییر رمز عبور انجام نشد.")
        setLoading(false)
        return
      }

      window.location.assign(payload?.redirectTo ?? "/login")
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.")
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-3 border-b border-border pb-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </span>
        <div>
          <h2 className="text-sm font-semibold">تغییر رمز عبور</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            برای امنیت بیشتر، رمز پیش‌فرض را به یک رمز اختصاصی و قوی تغییر دهید.
          </p>
        </div>
      </div>

      <PasswordField
        id="currentPassword"
        label="رمز عبور فعلی"
        value={currentPassword}
        onChange={setCurrentPassword}
        autoComplete="current-password"
        minLength={1}
      />

      <PasswordField
        id="newPassword"
        label="رمز عبور جدید"
        value={newPassword}
        onChange={setNewPassword}
        autoComplete="new-password"
      />

      <PasswordField
        id="confirmPassword"
        label="تکرار رمز عبور جدید"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs leading-6 text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-5 text-muted-foreground">
          پس از تغییر رمز، همه نشست‌های فعال خارج می‌شوند.
        </p>
        <Button type="submit" disabled={loading} className="sm:min-w-32">
          {loading ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <KeyRound className="size-4" />
          )}
          {loading ? "در حال ذخیره..." : "ذخیره رمز جدید"}
        </Button>
      </div>
    </form>
  )
}
