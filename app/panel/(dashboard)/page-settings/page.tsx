"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  AtSign,
  Clock,
  Globe,
  ImageOff,
  ImagePlus,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { toFa } from "@/lib/jalali";
import {
  getLandingPageSettings,
  listAllServices,
  saveLandingPageSettings,
  uploadLandingImage,
} from "@/lib/repositories";
import type { Service, WorkingHour } from "@/lib/repositories";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

type SelectedService = {
  serviceId: number;
  imageFilename: string | null;
};

function imageUrl(filename: string) {
  return `/api/uploads/${encodeURIComponent(filename)}`;
}

export default function PageSettingsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [mapEmbedUrl, setMapEmbedUrl] = useState("");
  const [hours, setHours] = useState<WorkingHour[]>([]);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [selected, setSelected] = useState<SelectedService[]>([]);
  const [addServiceId, setAddServiceId] = useState("");
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputs = useRef<Record<number, HTMLInputElement | null>>({});

  const load = useCallback(() => {
    Promise.all([getLandingPageSettings(), listAllServices()])
      .then(([settings, services]) => {
        setAddress(settings.address);
        setPhone(settings.phone);
        setInstagram(settings.instagram);
        setMapUrl(settings.mapUrl);
        setMapEmbedUrl(settings.mapEmbedUrl);
        setHours(settings.hours);
        setAllServices(services);
        setSelected(
          settings.services.map((item) => ({
            serviceId: item.service_id,
            imageFilename: item.image_filename,
          })),
        );
      })
      .catch((error) =>
        toast.error(
          error instanceof Error
            ? error.message
            : "بارگیری تنظیمات ناموفق بود.",
        ),
      )
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const serviceById = useMemo(() => {
    const map = new Map<number, Service>();

    for (const service of allServices) {
      map.set(service.id, service);
    }

    return map;
  }, [allServices]);

  const availableServices = useMemo(
    () =>
      allServices.filter(
        (service) => !selected.some((item) => item.serviceId === service.id),
      ),
    [allServices, selected],
  );

  const addService = (value: string) => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || serviceById.size === 0) {
      return;
    }

    if (!serviceById.has(id)) {
      return;
    }

    if (selected.some((item) => item.serviceId === id)) {
      setAddServiceId("");
      return;
    }

    setSelected((current) => [
      ...current,
      { serviceId: id, imageFilename: null },
    ]);
    setAddServiceId("");
  };

  const removeService = (serviceId: number) => {
    setSelected((current) =>
      current.filter((item) => item.serviceId !== serviceId),
    );
  };

  const moveService = (index: number, direction: -1 | 1) => {
    setSelected((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;

      return next;
    });
  };

  const clearImage = (serviceId: number) => {
    setSelected((current) =>
      current.map((item) =>
        item.serviceId === serviceId ? { ...item, imageFilename: null } : item,
      ),
    );

    const input = fileInputs.current[serviceId];
    if (input) {
      input.value = "";
    }
  };

  const handleImageChange = async (
    serviceId: number,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      toast.error(
        "فرمت تصویر پشتیبانی نمی‌شود. فقط JPG، PNG، WEBP، GIF یا AVIF مجاز است.",
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("حجم تصویر نباید بیشتر از ۵ مگابایت باشد.");
      event.target.value = "";
      return;
    }

    try {
      setUploadingId(serviceId);
      const filename = await uploadLandingImage(file);

      setSelected((current) =>
        current.map((item) =>
          item.serviceId === serviceId
            ? { ...item, imageFilename: filename }
            : item,
        ),
      );
      toast.success(
        "تصویر بارگذاری شد. برای ثبت نهایی، تغییرات را ذخیره کنید.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "بارگذاری تصویر ناموفق بود.",
      );
      event.target.value = "";
    } finally {
      setUploadingId(null);
    }
  };

  const updateHour = (index: number, key: keyof WorkingHour, value: string) => {
    setHours((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    );
  };

  const addHourRow = () => {
    setHours((current) => [...current, { day: "", time: "" }]);
  };

  const removeHourRow = (index: number) => {
    setHours((current) =>
      current.length <= 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const handleSave = async () => {
    if (!address.trim()) {
      toast.error("آدرس مرکز را وارد کنید.");
      return;
    }

    try {
      setSaving(true);
      const settings = await saveLandingPageSettings({
        address: address.trim(),
        phone: phone.trim(),
        instagram: instagram.trim(),
        hours,
        mapUrl: mapUrl.trim(),
        mapEmbedUrl: mapEmbedUrl.trim(),
        services: selected.map((item) => ({
          service_id: item.serviceId,
          image_filename: item.imageFilename,
        })),
      });

      setAddress(settings.address);
      setPhone(settings.phone);
      setInstagram(settings.instagram);
      setHours(settings.hours);
      setMapUrl(settings.mapUrl);
      setMapEmbedUrl(settings.mapEmbedUrl);
      setSelected(
        settings.services.map((item) => ({
          serviceId: item.service_id,
          imageFilename: item.image_filename,
        })),
      );
      toast.success("تنظیمات صفحه اصلی ذخیره شد.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "ذخیره تنظیمات ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card p-10 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        در حال بارگیری تنظیمات صفحه...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="flex items-center justify-between rounded-2xl bg-card p-3 sticky top-14 z-1000">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Globe className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-bold sm:text-xl">مدیریت صفحه اصلی</h1>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || uploadingId !== null}
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
        </Button>
      </section>

      <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Phone className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold">اطلاعات تماس و اینستاگرام</h2>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="landing-phone" className="text-sm font-medium">
              شماره همراه<span className="text-destructive"> *</span>
            </Label>
            <Input
              id="landing-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={20}
              placeholder="09123456789"
              className="h-11 rounded-xl text-left"
            />
            <p className="text-[11px] text-muted-foreground">
              شماره موبایل با ۰۹ شروع شود؛ ارقام فارسی هم پذیرفته می‌شود.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="landing-instagram" className="text-sm font-medium">
              اکانت اینستاگرام<span className="text-destructive"> *</span>
            </Label>
            <div className="relative">
              <AtSign
                className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="landing-instagram"
                dir="ltr"
                value={instagram}
                onChange={(event) => setInstagram(event.target.value)}
                maxLength={100}
                placeholder="atlas.massage"
                className="h-11 rounded-xl ps-9 text-left"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MapPin className="size-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold">آدرس و موقعیت روی نقشه</h2>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="landing-address" className="text-sm font-medium">
            آدرس<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="landing-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="آدرس کامل مرکز را وارد کنید..."
            className="min-h-20 resize-none rounded-xl"
          />
          <p className="text-[11px] text-muted-foreground">
            {toFa(address.length)} از ۵۰۰ کاراکتر
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="landing-map-url" className="text-sm font-medium">
            لینک موقعیت روی نقشه (مسیریابی)
          </Label>
          <Input
            id="landing-map-url"
            dir="ltr"
            value={mapUrl}
            onChange={(event) => setMapUrl(event.target.value)}
            maxLength={2000}
            placeholder="https://maps.google.com/?q=..."
            className="h-11 rounded-xl text-left"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="landing-map-embed" className="text-sm font-medium">
            لینک نمایش نقشه داخل صفحه (Embed)
          </Label>
          <Textarea
            id="landing-map-embed"
            dir="ltr"
            value={mapEmbedUrl}
            onChange={(event) => setMapEmbedUrl(event.target.value)}
            maxLength={4000}
            rows={2}
            placeholder="https://www.openstreetmap.org/export/embed.html?..."
            className="min-h-20 resize-none rounded-xl text-left"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Clock className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold">ساعات کاری</h2>
              <p className="text-xs text-muted-foreground">
                روزها و ساعت‌های کاری نمایش‌داده‌شده در صفحه اصلی را تنظیم کنید.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addHourRow}
            disabled={hours.length >= 14}
          >
            <Plus className="size-4" />
            افزودن ردیف
          </Button>
        </div>

        <div className="space-y-2.5">
          {hours.map((item, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <div className="flex flex-col gap-1">
                <Label
                  htmlFor={`landing-hour-day-${index}`}
                  className="text-[11px] text-muted-foreground"
                >
                  روز یا بازه روزها
                </Label>
                <Input
                  id={`landing-hour-day-${index}`}
                  value={item.day}
                  onChange={(event) =>
                    updateHour(index, "day", event.target.value)
                  }
                  maxLength={60}
                  placeholder="مثلاً شنبه تا چهارشنبه"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label
                  htmlFor={`landing-hour-time-${index}`}
                  className="text-[11px] text-muted-foreground"
                >
                  ساعت
                </Label>
                <Input
                  id={`landing-hour-time-${index}`}
                  value={item.time}
                  onChange={(event) =>
                    updateHour(index, "time", event.target.value)
                  }
                  maxLength={60}
                  placeholder="مثلاً ۱۰:۰۰ تا ۲۲:۰۰"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-10 hover:bg-destructive/10"
                  disabled={hours.length <= 1}
                  onClick={() => removeHourRow(index)}
                  aria-label={`حذف ردیف ${index + 1} ساعات کاری`}
                  title="حذف ردیف"
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold">بخش خدمات</h2>
          </div>

          <div className="w-full sm:w-64">
            <Select
              items={availableServices.map((service) => ({
                value: String(service.id),
                label: service.name,
              }))}
              value={addServiceId}
              onValueChange={(value) => {
                const next = value ? String(value) : "";
                setAddServiceId(next);
                if (next) addService(next);
              }}
            >
              <SelectTrigger
                id="landing-add-service"
                className="h-10 w-full rounded-xl"
                disabled={availableServices.length === 0}
              >
                <SelectValue placeholder="افزودن خدمت به صفحه..." />
              </SelectTrigger>
              <SelectContent>
                {availableServices.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    خدمت دیگری برای افزودن وجود ندارد
                  </SelectItem>
                ) : (
                  availableServices.map((service) => (
                    <SelectItem key={service.id} value={String(service.id)}>
                      {service.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selected.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ImagePlus className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium">هنوز خدمتی انتخاب نشده است</p>
            <p className="text-xs text-muted-foreground">
              در صورت انتخاب نشدن خدمت، خدمات پیش‌فرض قبلی در صفحه اصلی نمایش
              داده می‌شوند.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {selected.map((item, index) => {
              const service = serviceById.get(item.serviceId);

              if (!service) {
                return null;
              }

              const uploading = uploadingId === item.serviceId;

              return (
                <article
                  key={item.serviceId}
                  className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-background/60 p-3 sm:flex-row sm:items-center sm:p-4"
                >
                  <div className="relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/40 sm:h-24 sm:w-36">
                    {item.imageFilename ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl(item.imageFilename)}
                        alt={`تصویر ${service.name}`}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-muted-foreground">
                        <ImageOff className="size-5" aria-hidden="true" />
                        <span className="text-[10px]">بدون تصویر</span>
                      </div>
                    )}

                    {uploading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                        <Loader2 className="size-5 animate-spin text-primary" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                        {toFa(index + 1)}
                      </span>
                      <h3 className="truncate text-sm font-bold">
                        {service.name}
                      </h3>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {service.description || "بدون توضیحات"}
                    </p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {toFa(service.duration_minutes)} دقیقه ·{" "}
                      {toFa(service.price)} تومان
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-stretch">
                    <input
                      ref={(node) => {
                        fileInputs.current[item.serviceId] = node;
                      }}
                      id={`service-image-${item.serviceId}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="sr-only"
                      onChange={(event) =>
                        void handleImageChange(item.serviceId, event)
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploading}
                      onClick={() =>
                        fileInputs.current[item.serviceId]?.click()
                      }
                    >
                      {uploading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ImagePlus className="size-4" />
                      )}
                      {item.imageFilename ? "تغییر عکس" : "افزودن عکس"}
                    </Button>

                    {item.imageFilename && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={uploading}
                        onClick={() => clearImage(item.serviceId)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                        حذف عکس
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 sm:flex-col">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === 0}
                      onClick={() => moveService(index, -1)}
                      aria-label={`انتقال ${service.name} به بالا`}
                      title="انتقال به بالا"
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === selected.length - 1}
                      onClick={() => moveService(index, 1)}
                      aria-label={`انتقال ${service.name} به پایین`}
                      title="انتقال به پایین"
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 hover:bg-destructive/10"
                      onClick={() => removeService(item.serviceId)}
                      aria-label={`حذف ${service.name} از صفحه`}
                      title="حذف از صفحه اصلی"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Plus className="size-3.5" aria-hidden="true" />
          تصاویر در مسیر پوشه دیتابیس (پوشه uploads کنار فایل دیتابیس) ذخیره
          می‌شوند.
        </p>
      </section>
    </div>
  );
}
