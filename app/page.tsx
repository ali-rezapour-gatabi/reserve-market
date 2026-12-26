import {
  ArrowLeft,
  ArrowUpLeft,
  Flower2,
  HeartHandshake,
  MapPin,
  Phone,
  Waves,
  Clock3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { InstagramIcon } from "@/components/instagram-icon";
import { LandingHeader } from "@/components/landing/landing-header";
import { getLandingPageContent } from "@/lib/server/landing";

export const dynamic = "force-dynamic";

const serviceIcons = {
  therapy: HeartHandshake,
  relax: Flower2,
  sport: Waves,
};

function getIcon(name?: string | null) {
  return serviceIcons[name as keyof typeof serviceIcons];
}

export default async function HomePage() {
  const content = getLandingPageContent();

  const contacts = [
    {
      label: "رزرو و مشاوره",
      value: content.phoneDisplay,
      href: content.phoneHref,
      Icon: Phone,
      ltr: true,
    },
    {
      label: "اینستاگرام",
      value: `@${content.instagramHandle}`,
      href: content.instagramUrl,
      Icon: InstagramIcon,
      ltr: true,
      external: true,
    },
    {
      label: "آدرس مجموعه",
      value: content.address,
      href: content.mapUrl,
      Icon: MapPin,
      external: true,
    },
  ];

  return (
    <main className="min-h-dvh bg-[#e8e9df] lg:grid lg:place-items-center">
      <div className="relative mx-auto flex h-dvh w-full max-w-[500px] flex-col overflow-hidden bg-[#faf9f5] text-[#24372d] lg:shadow-2xl">
        {/* Scrollable Content */}
        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain pb-32">
          <LandingHeader
            phoneHref={content.phoneHref}
            mapUrl={content.mapUrl}
            instagramUrl={content.instagramUrl}
          />

          {/* HERO */}
          <section id="home" className="px-4 pt-5 scroll-mt-16">
            <div className="relative min-h-[510px] overflow-hidden rounded-[2rem] bg-[#19392d]">
              {/* Decorative background */}
              <div className="absolute -right-20 -top-20 size-72 rounded-full border border-white/10" />
              <div className="absolute -right-10 -top-10 size-52 rounded-full border border-white/10" />

              <div className="absolute bottom-[-80px] left-[-70px] size-64 rounded-full bg-[#d7b982]/10 blur-3xl" />

              {/* Hero Content */}
              <div className="relative z-10 flex min-h-[510px] flex-col justify-between p-6 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 backdrop-blur-md">
                    <span className="size-1.5 rounded-full bg-[#d9bd87]" />
                    <span className="text-[11px] tracking-wide text-white/80">
                      تجربه‌ای متفاوت از آرامش
                    </span>
                  </div>

                  <Flower2 className="size-8 text-[#d9bd87] stroke-[1.2]" />
                </div>

                <div className="py-10">
                  <p className="mb-5 text-xs tracking-[0.25em] text-[#d9bd87]">
                    ATLAS MASSAGE
                  </p>

                  <h1 className="text-[2.5rem] font-semibold leading-[1.8] tracking-tight">
                    آرامش،
                    <br />
                    <span className="font-normal text-[#d9bd87]">
                      از همین لحظه
                    </span>
                    <br />
                    آغاز می‌شود.
                  </h1>

                  <p className="mt-5 max-w-[280px] text-sm leading-8 text-white/65">
                    لحظاتی برای رهایی از خستگی، بازیابی انرژی و بازگشت به آرامش
                    درونی.
                  </p>

                  <div className="mt-9 flex gap-3">
                    <a
                      href={content.phoneHref}
                      className="flex h-13 flex-1 items-center justify-center gap-2 rounded-full bg-[#d9bd87] px-4 text-sm font-bold text-[#19392d] transition active:scale-95"
                    >
                      <Phone className="size-4" />
                      رزرو نوبت
                    </a>

                    <a
                      href="#services"
                      className="flex size-13 items-center justify-center rounded-full border border-white/25 transition hover:bg-white/10"
                      aria-label="مشاهده خدمات"
                    >
                      <ArrowLeft className="size-5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/15 pt-5">
                  <span className="text-[11px] text-white/50">
                    آرامش جسم، تعادل ذهن
                  </span>
                  <span className="text-xs tracking-widest text-[#d9bd87]">
                    EST. WELLNESS
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="px-6 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#e9e9df]">
              <Flower2 className="size-6 text-[#56725e]" />
            </div>

            <h2 className="mt-4 text-2xl font-semibold leading-[1.9]">
              گاهی تنها چیزی که نیاز دارید،
              <br />
              کمی زمان برای خودتان است.
            </h2>

            <p className="mx-auto mt-4 max-w-[320px] text-sm leading-8 text-[#788078]">
              در اطلس ماساژ، فضایی برای آرامش و تجدید انرژی فراهم کرده‌ایم تا از
              هیاهوی روزمره فاصله بگیرید و دوباره به خودتان برسید.
            </p>

            <div className="mx-auto mt-7 h-px w-16 bg-[#c6ad7c]" />
          </section>

          {/* SERVICES */}
          <section
            id="services"
            className="scroll-mt-16 bg-[#f0f0e9] px-4 py-12"
          >
            <div className="flex items-end justify-between px-1">
              <h2 className="mt-2 text-3xl font-semibold">خدمات ما</h2>

              <Flower2 className="mb-1 size-8 text-[#a6a991] stroke-[1.2]" />
            </div>

            <p className="mt-3 px-1 text-sm leading-7 text-[#788078]">
              تجربه‌ای متناسب با نیاز بدن و آرامش ذهن شما.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3">
              {content.services.map((service, index) => {
                const Icon = getIcon(service.icon);
                const wide = index % 3 === 0;

                return (
                  <a
                    key={service.id}
                    href={content.phoneHref}
                    className={`group relative flex flex-col justify-end overflow-hidden rounded-[1.6rem] bg-[#345444] ${
                      wide ? "col-span-2 min-h-[280px]" : "min-h-[235px]"
                    }`}
                  >
                    {service.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={service.image_url}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-110"
                      />
                    ) : null}

                    <div className="absolute inset-0 bg-gradient-to-t from-[#10291f] via-[#10291f]/50 to-transparent" />

                    <div className="relative p-4 text-white">
                      <h3 className="text-lg font-semibold leading-8">
                        {service.title}
                      </h3>

                      <p className="mt-1 line-clamp-3 text-xs leading-6 text-white/70">
                        {service.description}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t border-white/20 pt-3">
                        <span className="text-xs font-medium text-[#e2c99a]">
                          رزرو و دریافت مشاوره
                        </span>
                        <ArrowLeft className="size-4 text-[#e2c99a] transition-transform group-hover:-translate-x-1" />
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>

          <section className="px-5 py-14">
            <h2 className="mt-3 text-center text-2xl font-semibold">
              تجربه‌ای برای حال بهتر شما
            </h2>

            <div className="mt-8 space-y-3">
              {[
                {
                  Icon: HeartHandshake,
                  title: "توجه به نیاز شما",
                  desc: "انتخاب خدمات متناسب با شرایط و خواسته‌های شما.",
                },
                {
                  Icon: Sparkles,
                  title: "فضایی برای آرامش",
                  desc: "تجربه‌ای دلنشین برای فاصله گرفتن از روزمرگی.",
                },
                {
                  Icon: ShieldCheck,
                  title: "تجربه‌ای حرفه‌ای",
                  desc: "توجه به کیفیت خدمات و رضایت مراجعه‌کنندگان.",
                },
              ].map(({ Icon, title, desc }) => (
                <div
                  key={title}
                  className="flex items-center gap-4 rounded-2xl border border-[#e9e9df] bg-white p-4"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#edf0e9]">
                    <Icon className="size-5 text-[#45634f]" />
                  </div>

                  <div>
                    <h3 className="text-sm font-bold">{title}</h3>
                    <p className="mt-1 text-xs leading-6 text-[#858c83]">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section
            id="contact"
            className="scroll-mt-16 bg-[#19392d] px-5 pb-10 pt-12 text-white"
          >
            <div className="text-center">
              <Flower2 className="mx-auto size-9 text-[#d9bd87] stroke-[1.2]" />

              <h2 className="mt-3 text-2xl font-semibold">منتظرتان هستیم</h2>

              <p className="mt-3 text-sm leading-7 text-white/55">
                برای رزرو نوبت یا دریافت اطلاعات بیشتر با ما در ارتباط باشید.
              </p>
            </div>

            {/* Working Hours */}
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="mb-5 flex items-center gap-2">
                <Clock3 className="size-4 text-[#d9bd87]" />
                <h3 className="text-sm font-bold">ساعات کاری</h3>
              </div>

              <dl className="space-y-4">
                {content.hours.map((item) => (
                  <div
                    key={item.day}
                    className="flex justify-between gap-3 border-b border-white/10 pb-3 text-sm last:border-0 last:pb-0"
                  >
                    <dt className="text-white/55">{item.day}</dt>
                    <dd className="font-semibold">{item.time}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="mt-4 space-y-2">
              {contacts.map(({ label, value, href, Icon, ltr, external }) => (
                <a
                  key={label}
                  href={href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noreferrer" : undefined}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 p-4 transition hover:bg-white/5"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#d9bd87] text-[#19392d]">
                    <Icon className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p dir={ltr ? "ltr" : undefined} className="mt-1 text-base">
                      {value}
                    </p>
                  </div>

                  <ArrowUpLeft className="size-4 shrink-0 text-white/35" />
                </a>
              ))}
            </div>

            {/* Map */}
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">
              <iframe
                title="موقعیت اطلس ماساژ روی نقشه"
                src={content.mapEmbedUrl}
                className="h-56 w-full"
                loading="lazy"
              />
            </div>

            {/* Footer */}
            <div className="mt-9 border-t border-white/10 pt-6 text-center">
              <p className="text-lg font-semibold tracking-widest text-[#d9bd87]">
                ATLAS MASSAGE
              </p>
              <p className="mt-3 text-[11px] text-white/35">
                آرامش جسم، تعادل ذهن
              </p>
              <p className="mt-5 text-[10px] text-white/25">
                © {new Date().getFullYear()} Atlas Massage. All rights reserved.
              </p>
            </div>
          </section>
        </div>

        {/* FLOATING BOTTOM NAVIGATION */}
        <nav
          aria-label="دسترسی سریع"
          className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex items-center gap-2 rounded-full border border-white/10 bg-[#19392d]/95 p-2 shadow-[0_12px_40px_rgba(15,35,25,0.3)] backdrop-blur-xl"
        >
          <a
            href={content.phoneHref}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#d9bd87] text-sm font-bold text-[#19392d] transition active:scale-95"
          >
            <Phone className="size-4" />
            تماس و رزرو
          </a>

          <a
            href="#services"
            aria-label="خدمات"
            className="flex size-12 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10"
          >
            <Flower2 className="size-5" />
          </a>

          <a
            href={content.mapUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="مسیریابی"
            className="flex size-12 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10"
          >
            <MapPin className="size-5" />
          </a>
        </nav>
      </div>
    </main>
  );
}
