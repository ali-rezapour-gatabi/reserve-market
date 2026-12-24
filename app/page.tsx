import {
  ArrowLeft,
  Clock,
  Flower2,
  HeartHandshake,
  Leaf,
  MapPin,
  Phone,
  Sparkles,
  Star,
  Waves,
} from "lucide-react";

import { InstagramIcon } from "@/components/instagram-icon";
import { LandingHeader } from "@/components/landing/landing-header";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

const serviceIcons = {
  therapy: HeartHandshake,
  relax: Flower2,
  sport: Waves,
  stone: Sparkles,
};

export default function HomePage() {
  return (
    <main className="min-h-dvh bg-[#e6efe9] lg:grid lg:place-items-center">
      <div className="relative mx-auto flex h-dvh w-full max-w-[500px] flex-col overflow-hidden bg-background lg:border lg:border-border lg:shadow-2xl lg:shadow-primary/15">
        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain scroll-smooth">
          <LandingHeader />

          <section
            id="home"
            className="relative scroll-mt-16 overflow-hidden px-4 pb-8 pt-7"
          >
            <div className="pointer-events-none absolute -start-20 -top-28 size-64 rounded-full bg-primary/10 blur-3xl" />
            <div className="pointer-events-none absolute -end-16 top-24 size-56 rounded-full bg-accent/20 blur-3xl" />

            <div className="relative">
              <h1 className="mt-4 text-[2rem] font-semibold leading-[1.35] tracking-tight text-center">
                آرامش را به بدن و ذهن
                <span className="relative mx-1 inline-block text-primary">
                  خود
                  <span className="absolute inset-x-0 -bottom-0.5 h-1.5 rounded-full bg-accent/50" />
                </span>
                هدیه دهید
              </h1>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <a
                  href={site.phoneHref}
                  className={buttonVariants({
                    size: "lg",
                    className: "h-12 rounded-xl",
                  })}
                >
                  <Phone className="size-4" />
                  رزرو نوبت
                </a>
                <a
                  href="#services"
                  className={buttonVariants({
                    variant: "outline",
                    size: "lg",
                    className: "h-12 rounded-xl",
                  })}
                >
                  خدمات ما
                  <ArrowLeft className="size-4" />
                </a>
              </div>

              <div className="relative mt-6 overflow-hidden rounded-[1.75rem] bg-primary p-5 text-primary-foreground shadow-xl shadow-primary/20">
                <div className="pointer-events-none absolute -end-12 -top-12 size-44 rounded-full border border-primary-foreground/15" />
                <div className="pointer-events-none absolute -bottom-16 -start-12 size-52 rounded-full border border-primary-foreground/10" />
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.16),transparent_48%)]" />

                <div className="relative flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1 text-[10px]">
                    <Leaf className="size-3" />
                    تجربه اطلس
                  </span>
                  <div className="flex items-center gap-0.5 text-accent">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className="size-3 fill-current"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <p className="relative mt-7 text-[9px] uppercase tracking-[0.28em] text-primary-foreground/60">
                  Atlas Massage
                </p>
                <h2 className="relative mt-2 text-xl font-medium leading-relaxed">
                  یک ساعت برای خودتان،
                  <br />
                  یک روز پرانرژی برای ادامه.
                </h2>

                <div className="relative mt-5 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-primary-foreground/10 p-3 backdrop-blur-sm">
                    <Clock className="size-4 text-accent" />
                    <p className="mt-2 text-[9px] text-primary-foreground/70">
                      ساعت کاری
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium">
                      ۱۰:۰۰ تا ۲۲:۰۰
                    </p>
                  </div>
                  <div className="rounded-xl bg-primary-foreground/10 p-3 backdrop-blur-sm">
                    <MapPin className="size-4 text-accent" />
                    <p className="mt-2 text-[9px] text-primary-foreground/70">
                      آدرس مرکز
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium">
                      {site.addressShort}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section
            id="services"
            className="scroll-mt-16 border-y border-border bg-card/50 py-7"
          >
            <div className="flex items-end justify-between gap-3 px-4">
              <div>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight">
                  برای هر نیاز، یک انتخاب
                </h2>
              </div>
              <a
                href={site.phoneHref}
                className="shrink-0 text-[10px] font-medium text-primary"
              >
                مشاوره رایگان
              </a>
            </div>

            <div className="no-scrollbar -mx-0 mt-4 snap-x snap-mandatory gap-3 grid grid-cols-1 px-4 pb-1">
              {site.services.map((service) => {
                const Icon =
                  serviceIcons[service.icon as keyof typeof serviceIcons] ??
                  Sparkles;

                return (
                  <article
                    key={service.title}
                    className="min-w-[78%] snap-center rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="flex gap-2 items-center">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="size-5" />
                      </span>
                      <h3 className="mt-3 text-md font-semibold">
                        {service.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-6 text-muted-foreground">
                      {service.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          <section id="contact" className="scroll-mt-16 px-4 py-7">
            <span className="text-[10px] font-medium tracking-[0.18em] text-primary">
              تماس با ما
            </span>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight">
              منتظر حضور شما هستیم
            </h2>
            <p className="mt-2 text-[11px] leading-6 text-muted-foreground">
              برای رزرو نوبت، مشاوره یا هر سوالی درباره خدمات، با ما در ارتباط
              باشید.
            </p>

            <div className="mt-4 space-y-2">
              <a
                href={site.phoneHref}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Phone className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[9px] text-muted-foreground">
                    رزرو و مشاوره
                  </span>
                  <span
                    className="mt-0.5 block text-[11px] font-semibold"
                    dir="ltr"
                  >
                    {site.phoneDisplay}
                  </span>
                </span>
              </a>

              <a
                href={site.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <InstagramIcon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[9px] text-muted-foreground">
                    اینستاگرام
                  </span>
                  <span
                    className="mt-0.5 block text-[11px] font-semibold"
                    dir="ltr"
                  >
                    @{site.instagramHandle}
                  </span>
                </span>
              </a>

              <a
                href={site.mapUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MapPin className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[9px] text-muted-foreground">
                    آدرس و موقعیت
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold leading-5">
                    {site.address}
                  </span>
                </span>
              </a>
            </div>

            <div className="mt-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                <Clock className="size-3.5 text-primary" />
                ساعات کاری
              </div>
              <dl className="mt-3 space-y-2">
                {site.hours.map((item) => (
                  <div
                    key={item.day}
                    className="flex items-center justify-between gap-3 text-[10px]"
                  >
                    <dt className="text-muted-foreground">{item.day}</dt>
                    <dd className="font-medium">{item.time}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-3 h-44 overflow-hidden rounded-2xl border border-border bg-muted">
              <iframe
                title="موقعیت اطلس ماساژ روی نقشه"
                src={site.mapEmbedUrl}
                className="h-full w-full"
                loading="lazy"
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                href={site.mapUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({
                  size: "lg",
                  className: "h-11 rounded-xl",
                })}
              >
                <MapPin className="size-4" />
                مسیریابی
              </a>
              <a
                href={site.mobileHref}
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "h-11 rounded-xl",
                })}
              >
                <Phone className="size-4" />
                تماس
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
