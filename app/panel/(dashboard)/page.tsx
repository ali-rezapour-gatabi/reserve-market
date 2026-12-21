"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, isSameDay, startOfDay } from "date-fns";
import {
  CalendarDays,
  CalendarPlus,
  Check,
  CircleCheck,
  CircleDollarSign,
  Clock,
  Eye,
  Hourglass,
  Pencil,
  RefreshCw,
  Trash2,
  Undo2,
} from "lucide-react";

import { DayPicker } from "@/components/day-picker";
import { CreateBook, type CreateBookPrefill } from "@/components/create-book";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EditBook } from "@/components/edit-book";
import { ExportExcelButton } from "@/components/export-excel";
import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toFa, toFaDigits } from "@/lib/jalali";
import { formatNumericDate, formatNumericDateTime } from "@/lib/jalali";
import { useLocalDay } from "@/lib/use-local-day";
import { APPOINTMENT_STATUS_LABELS, weekdayName } from "@/lib/schedule";
import {
  completeDayAppointments,
  createBooking,
  deleteAppointment,
  listBookingSessions,
  listForRange,
  listServices,
  listTherapists,
  reopenDayAppointments,
  setAppointmentStatus,
  updateAppointment,
} from "@/lib/repositories";
import type {
  AppointmentEdit,
  AppointmentRow,
  NewBooking,
  Service,
  Therapist,
} from "@/lib/repositories";
import { AppointmentCards } from "@/components/appointment-card";

const STATUS_STYLES: Record<string, string> = {
  scheduled: "bg-primary/10 text-primary",
  completed: "bg-secondary/30 text-secondary-foreground",
  cancelled: "bg-destructive/10 text-destructive",
  no_show: "bg-muted text-muted-foreground",
};

const STATUS_DOTS: Record<string, string> = {
  scheduled: "bg-primary",
  completed: "bg-secondary-foreground",
  cancelled: "bg-destructive",
  no_show: "bg-muted-foreground",
};

function formatTime(date: Date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return toFaDigits(`${hours}:${minutes}`);
}

function StatusBadge({
  status,
  inProgress,
}: {
  status: string;
  inProgress: boolean;
}) {
  const label = inProgress
    ? "در حال انجام"
    : (APPOINTMENT_STATUS_LABELS[status] ?? status);
  const tone = inProgress
    ? "bg-primary text-primary-foreground"
    : (STATUS_STYLES[status] ?? "bg-muted text-muted-foreground");
  const dot = inProgress
    ? "bg-primary-foreground animate-pulse"
    : (STATUS_DOTS[status] ?? "bg-muted-foreground");

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}
    >
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

type Metric = {
  label: string;
  value: string;
  icon: typeof CalendarDays;
  tone: string;
};

function SummaryStrip({
  metrics,
  progress,
}: {
  metrics: Metric[];
  progress: number;
}) {
  return (
    <section
      aria-label="خلاصه نوبت‌های روز"
      className="overflow-hidden rounded-2xl border border-border/70 bg-card"
    >
      <dl className="grid grid-cols-2 divide-border/70 lg:grid-cols-4 lg:divide-x lg:divide-x-reverse">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;

          return (
            <div
              key={metric.label}
              className={`flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5 ${
                index % 2 === 0 ? "border-e border-border/70 lg:border-e-0" : ""
              } ${index < 2 ? "border-b border-border/70 lg:border-b-0" : ""}`}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground sm:size-10">
                <Icon className="size-4 sm:size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <dt className="truncate text-[11px] text-muted-foreground sm:text-xs">
                  {metric.label}
                </dt>
                <dd
                  className={`mt-0.5 break-words text-sm font-bold leading-snug tabular-nums sm:truncate sm:text-lg ${metric.tone}`}
                >
                  {metric.value}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
      <div
        className="h-1 w-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-label="پیشرفت نوبت‌های روز"
      >
        <div
          className="h-full bg-primary transition-[width] duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
    </section>
  );
}

function FocusPanel({
  row,
  inProgress,
  onView,
  onToggleDone,
}: {
  row: AppointmentRow | null;
  inProgress: boolean;
  onView: (row: AppointmentRow) => void;
  onToggleDone: (row: AppointmentRow) => void;
}) {
  if (!row) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Hourglass className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium">نوبت فعالی باقی نمانده</p>
        <p className="text-xs text-muted-foreground">
          نوبت جدیدی که ثبت کنید اینجا نمایش داده می‌شود.
        </p>
      </div>
    );
  }

  const start = new Date(row.start_at);
  const end = new Date(row.end_at);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {inProgress ? "در حال انجام" : "نوبت بعدی"}
        </p>
        <p className="text-lg font-bold leading-snug">{row.full_name}</p>
        <p className="text-sm text-muted-foreground">
          {row.service_names.length > 0
            ? row.service_names.join("، ")
            : "بدون خدمت"}
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm tabular-nums">
        <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
        <span className="font-semibold">{formatTime(start)}</span>
        <span className="text-muted-foreground">تا</span>
        <span className="font-semibold">{formatTime(end)}</span>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          className="flex-1"
          onClick={() => onToggleDone(row)}
        >
          <Check className="size-4" />
          انجام شد
        </Button>
        <Button type="button" variant="outline" onClick={() => onView(row)}>
          <Eye className="size-4" />
          جزئیات
        </Button>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const toast = useToast();
  const session = useSession();
  const isAdmin = session.role === "admin";
  const today = useLocalDay();
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [services, setServices] = useState<Service[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [selectedDayOverride, setSelectedDayOverride] = useState<Date | null>(
    null,
  );
  const selectedDay = selectedDayOverride ?? today;
  const [dayAppointments, setDayAppointments] = useState<AppointmentRow[]>([]);
  const [viewing, setViewing] = useState<AppointmentRow | null>(null);
  const [viewingSessions, setViewingSessions] = useState<AppointmentRow[]>([]);
  const [viewingSessionsLoading, setViewingSessionsLoading] = useState(false);
  const [editing, setEditing] = useState<AppointmentRow | null>(null);
  const [repeatSource, setRepeatSource] = useState<AppointmentRow | null>(null);
  const [revision, setRevision] = useState(0);

  const bumpRevision = useCallback(() => {
    setRevision((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 15_000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      listServices(),
      isAdmin ? listTherapists() : Promise.resolve([] as Therapist[]),
    ])
      .then(([serviceRows, therapistRows]) => {
        if (!active) return;
        setServices(serviceRows);
        setTherapists(therapistRows);
      })
      .catch((error) => {
        if (!active) return;
        setServices([]);
        setTherapists([]);
        toast.error(error instanceof Error ? error.message : "خطای ناشناخته");
      });

    return () => {
      active = false;
    };
  }, [isAdmin, revision, toast]);

  useEffect(() => {
    let active = true;
    const from = startOfDay(selectedDay);
    const to = addDays(from, 1);

    listForRange(from, to)
      .then((rows) => {
        if (active) {
          setDayAppointments(rows);
        }
      })
      .catch(() => {
        if (active) {
          setDayAppointments([]);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedDay, revision]);

  useEffect(() => {
    if (!viewing) return;

    let active = true;

    const loadSessions = async () => {
      try {
        const sessions = viewing.slug
          ? await listBookingSessions(viewing.slug)
          : [viewing];

        if (active) setViewingSessions(sessions);
      } catch {
        if (active) setViewingSessions([viewing]);
      } finally {
        if (active) setViewingSessionsLoading(false);
      }
    };

    loadSessions();

    return () => {
      active = false;
    };
  }, [viewing]);

  const openDetails = (row: AppointmentRow) => {
    setViewingSessions([]);
    setViewingSessionsLoading(true);
    setViewing(row);
  };

  const handleCreate = async (booking: NewBooking) => {
    const count = await createBooking(booking);

    toast.success(`${toFa(count)} جلسه با موفقیت ثبت شد.`);

    bumpRevision();
  };

  const handleEdit = async (id: number, input: AppointmentEdit) => {
    await updateAppointment(id, input);

    toast.success("نوبت با موفقیت ویرایش شد.");

    setEditing(null);
    bumpRevision();
  };

  const isAppointmentInProgress = (row: AppointmentRow) =>
    row.status === "scheduled" &&
    currentTime >= new Date(row.start_at).getTime() &&
    currentTime < new Date(row.end_at).getTime();

  const pendingCount = dayAppointments.filter(
    (row) => row.status === "scheduled",
  ).length;

  const doneCount = dayAppointments.filter(
    (row) => row.status === "completed",
  ).length;

  const dayDone = pendingCount === 0 && doneCount > 0;
  const completedRevenue = dayAppointments.reduce(
    (sum, row) => sum + (row.status === "completed" ? row.price : 0),
    0,
  );
  const progress =
    dayAppointments.length === 0
      ? 0
      : Math.round((doneCount / dayAppointments.length) * 100);

  const inProgressRow = dayAppointments.find(isAppointmentInProgress) ?? null;
  const nextRow =
    dayAppointments
      .filter(
        (row) =>
          row.status === "scheduled" &&
          new Date(row.start_at).getTime() > currentTime,
      )
      .sort(
        (a, b) =>
          new Date(a.start_at).getTime() - new Date(b.start_at).getTime(),
      )[0] ?? null;
  const focusRow = inProgressRow ?? nextRow;

  const isToday = isSameDay(selectedDay, today);

  const dayMetrics: Metric[] = [
    {
      label: "کل نوبت‌ها",
      value: toFa(dayAppointments.length),
      icon: CalendarDays,
      tone: "text-foreground",
    },
    {
      label: "زمان‌بندی‌شده",
      value: toFa(pendingCount),
      icon: RefreshCw,
      tone: "text-primary",
    },
    {
      label: "انجام‌شده",
      value: toFa(doneCount),
      icon: CircleCheck,
      tone: "text-foreground",
    },
    {
      label: "دریافتی روز",
      value: `${toFa(completedRevenue)} تومان`,
      icon: CircleDollarSign,
      tone: "text-foreground",
    },
  ];

  const handleToggleDayDone = async () => {
    const from = startOfDay(selectedDay);
    const to = addDays(from, 1);

    try {
      if (dayDone) {
        const count = await reopenDayAppointments(from, to);

        toast.success(`${toFa(count)} نوبت به حالت زمان‌بندی‌شده بازگشت.`);
      } else {
        const count = await completeDayAppointments(from, to);

        toast.success(`${toFa(count)} نوبت این روز انجام‌شده علامت خورد.`);
      }

      bumpRevision();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "تغییر وضعیت روز با خطا مواجه شد.",
      );
    }
  };

  const handleToggleRowDone = async (row: AppointmentRow) => {
    const nextStatus = row.status === "completed" ? "scheduled" : "completed";

    try {
      await setAppointmentStatus(row.id, nextStatus);

      toast.success(
        nextStatus === "completed"
          ? `نوبت ${row.full_name} انجام‌شده علامت خورد.`
          : `نوبت ${row.full_name} به حالت زمان‌بندی‌شده بازگشت.`,
      );

      bumpRevision();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "تغییر وضعیت نوبت با خطا مواجه شد.",
      );
    }
  };

  const handleDeleteAppointment = async (row: AppointmentRow) => {
    const start = formatNumericDateTime(new Date(row.start_at));
    if (
      !window.confirm(
        `نوبت ${row.full_name} در ${start} حذف شود؟ فقط همین جلسه حذف می‌شود.`,
      )
    ) {
      return;
    }

    try {
      await deleteAppointment(row.id);
      setDayAppointments((current) =>
        current.filter((appointment) => appointment.id !== row.id),
      );
      if (viewing?.id === row.id) {
        setViewing(null);
        setViewingSessions([]);
      }
      toast.success("نوبت حذف شد.");
      bumpRevision();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "حذف نوبت ناموفق بود.",
      );
    }
  };

  const repeatPrefill: CreateBookPrefill | undefined = repeatSource
    ? {
        fullName: repeatSource.full_name,
        phone: repeatSource.phone,
        serviceIds: repeatSource.service_ids,
        therapistId:
          repeatSource.therapist_id === null
            ? ""
            : String(repeatSource.therapist_id),
        notes: repeatSource.notes ?? "",
        time: (() => {
          const start = new Date(repeatSource.start_at);
          return `${String(start.getHours()).padStart(2, "0")}:${String(
            start.getMinutes(),
          ).padStart(2, "0")}`;
        })(),
      }
    : undefined;

  const emptyMessage = `برای ${formatNumericDate(selectedDay)} نوبتی ثبت نشده است.`;

  const columns: DataTableColumn<AppointmentRow>[] = [
    {
      key: "start",
      header: "ساعت",
      accessor: (row) => new Date(row.start_at).getTime(),
      cell: (row) => {
        const start = new Date(row.start_at);
        const end = new Date(row.end_at);

        return (
          <div className="flex flex-col tabular-nums">
            <span className="text-base font-bold">{formatTime(start)}</span>
            <span className="text-xs text-muted-foreground">
              تا {formatTime(end)}
            </span>
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "مشتری",
      accessor: (row) => row.full_name,
      cell: (row) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">{row.full_name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {row.phone.length > 0 ? toFaDigits(row.phone) : "بدون شماره"}
          </span>
        </div>
      ),
    },
    {
      key: "services",
      header: "خدمت",
      accessor: (row) => row.service_names.join("، "),
      cell: (row) => (
        <span className="line-clamp-2 max-w-56 text-sm">
          {row.service_names.length > 0
            ? row.service_names.join("، ")
            : "بدون خدمت"}
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: "therapist",
            header: "متخصص",
            accessor: (row: AppointmentRow) => row.therapist_name ?? "",
            cell: (row: AppointmentRow) =>
              row.therapist_name ? (
                <span>{row.therapist_name}</span>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    {
      key: "price",
      header: "هزینه",
      accessor: (row) => row.price,
      cell: (row) => (
        <span className="whitespace-nowrap text-sm tabular-nums">
          {toFa(row.price)} تومان
        </span>
      ),
    },
    {
      key: "status",
      header: "وضعیت",
      accessor: (row) => APPOINTMENT_STATUS_LABELS[row.status] ?? row.status,
      cell: (row) => (
        <StatusBadge
          status={row.status}
          inProgress={isAppointmentInProgress(row)}
        />
      ),
    },
    {
      key: "actions",
      header: "عملیات",
      sortable: false,
      align: "start",
      cell: (row) => {
        const done = row.status === "completed";
        const toggleable =
          row.status === "completed" || row.status === "scheduled";

        return (
          <div className="flex items-center gap-1">
            {toggleable && (
              <Button
                type="button"
                size="xs"
                variant={done ? "secondary" : "outline"}
                onClick={() => handleToggleRowDone(row)}
                aria-pressed={done}
                title={
                  done
                    ? "بازگرداندن این نوبت به حالت زمان‌بندی‌شده"
                    : "علامت‌زدن این نوبت به‌عنوان انجام‌شده"
                }
              >
                {done ? (
                  <Undo2 className="size-3.5" />
                ) : (
                  <Check className="size-3.5" />
                )}
                {done ? "بازگشت" : "انجام شد"}
              </Button>
            )}

            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={() => openDetails(row)}
              aria-label={`مشاهده جزئیات نوبت ${row.full_name}`}
              title="جزئیات نوبت"
            >
              <Eye className="size-4" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={() => setRepeatSource(row)}
              aria-label={`افزودن نوبت جدید برای ${row.full_name}`}
              title="افزودن نوبت جدید"
            >
              <CalendarPlus className="size-4" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={() => setEditing(row)}
              aria-label={`ویرایش نوبت ${row.full_name}`}
              title="ویرایش نوبت"
            >
              <Pencil className="size-4" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 hover:bg-destructive/10"
              onClick={() => void handleDeleteAppointment(row)}
              aria-label={`حذف نوبت ${row.full_name}`}
              title="حذف همین نوبت"
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <div className="space-y-5 sm:space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {isToday ? "نوبت‌های امروز" : "نوبت‌های روز"}
            </h1>
            <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
              {weekdayName(selectedDay)}، {formatNumericDate(selectedDay)}
            </p>
          </div>

          <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-10 bg-card sm:size-9"
              onClick={bumpRevision}
              aria-label="نوسازی نوبت‌ها"
              title="نوسازی نوبت‌ها"
            >
              <RefreshCw className="size-4" />
            </Button>
            <ExportExcelButton className="h-10 w-full sm:h-9 sm:w-auto" />
            <CreateBook
              services={services}
              therapists={therapists}
              canChooseTherapist={isAdmin}
              onCreate={handleCreate}
              triggerClassName="col-span-2 h-11 w-full sm:col-span-1 sm:h-9 sm:w-auto"
            />
          </div>
        </header>

        <SummaryStrip metrics={dayMetrics} progress={progress} />

        <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <section className="min-w-0 rounded-2xl border border-border/70 bg-card p-3 sm:p-5">
            <div className="lg:hidden">
              <AppointmentCards
                rows={dayAppointments}
                emptyMessage={emptyMessage}
                pageSize={8}
                weekdayName={weekdayName}
                isInProgress={isAppointmentInProgress}
                getStatus={(row) => ({
                  label: APPOINTMENT_STATUS_LABELS[row.status] ?? row.status,
                  className:
                    STATUS_STYLES[row.status] ??
                    "bg-muted text-muted-foreground",
                })}
                toolbar={
                  <DayPicker
                    selected={selectedDay}
                    onSelect={setSelectedDayOverride}
                  />
                }
                onToggleDone={handleToggleRowDone}
                onView={openDetails}
                onRepeat={setRepeatSource}
                onEdit={setEditing}
                onDelete={(row) => void handleDeleteAppointment(row)}
              />
            </div>

            <div className="hidden min-w-0 w-full lg:flex">
              <DataTable
                columns={columns}
                data={dayAppointments}
                getRowId={(row) => row.id}
                initialSort={{ key: "start", dir: "asc" }}
                searchPlaceholder="جستجوی مشتری، خدمت یا متخصص..."
                emptyMessage={emptyMessage}
                pageSize={8}
                compactWhenEmpty
                getRowClassName={(row) =>
                  isAppointmentInProgress(row)
                    ? "bg-primary/5 hover:bg-primary/10"
                    : undefined
                }
                toolbar={
                  <DayPicker
                    selected={selectedDay}
                    onSelect={setSelectedDayOverride}
                  />
                }
              />
            </div>
          </section>

          <aside className="order-first grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem] xl:sticky xl:top-20 xl:order-none xl:grid-cols-1">
            <section
              aria-label="نوبت جاری"
              className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5"
            >
              <FocusPanel
                row={focusRow}
                inProgress={focusRow !== null && focusRow === inProgressRow}
                onView={openDetails}
                onToggleDone={handleToggleRowDone}
              />
            </section>

            <section
              aria-label="پایان کار روز"
              className="space-y-3 rounded-2xl border border-border/70 bg-card p-5"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">پیشرفت روز</span>
                <span className="font-semibold tabular-nums">
                  {toFa(progress)}٪
                </span>
              </div>
              <Button
                type="button"
                variant={dayDone ? "default" : "outline"}
                className="w-full"
                onClick={handleToggleDayDone}
                disabled={dayDone ? doneCount === 0 : pendingCount === 0}
                title={
                  dayDone
                    ? "بازگرداندن نوبت‌های این روز به حالت زمان‌بندی‌شده"
                    : "علامت‌زدن همهٔ نوبت‌های این روز به‌عنوان انجام‌شده"
                }
              >
                {dayDone ? (
                  <Undo2 className="size-4" />
                ) : (
                  <Check className="size-4" />
                )}
                {dayDone ? "بازگشت به زمان‌بندی" : "پایان کار روز"}
              </Button>
            </section>
          </aside>
        </div>
      </div>

      <Dialog
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setViewing(null);
            setViewingSessions([]);
            setViewingSessionsLoading(false);
          }
        }}
      >
        <DialogContent
          dir="rtl"
          className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-2xl sm:w-[calc(100%-2rem)] sm:max-w-3xl"
        >
          <DialogHeader className="pe-12">
            <div className="flex flex-wrap items-center gap-3">
              <DialogTitle className="text-lg font-bold">
                {viewing ? viewing.full_name : "جزئیات نوبت"}
              </DialogTitle>
              {viewing && (
                <StatusBadge
                  status={viewing.status}
                  inProgress={isAppointmentInProgress(viewing)}
                />
              )}
            </div>
          </DialogHeader>

          {viewing && (
            <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {(
                [
                  [
                    "شماره تماس",
                    viewing.phone.length > 0
                      ? toFaDigits(viewing.phone)
                      : "بدون شماره",
                  ],
                  ["متخصص", viewing.therapist_name ?? "—"],
                  ["شروع", formatNumericDateTime(new Date(viewing.start_at))],
                  ["پایان", formatNumericDateTime(new Date(viewing.end_at))],
                  [
                    "خدمات",
                    viewing.service_names.length > 0
                      ? viewing.service_names.join("، ")
                      : "بدون خدمت",
                  ],
                  ["هزینه", `${toFa(viewing.price)} تومان`],
                  [
                    "شماره جلسه",
                    viewingSessionsLoading
                      ? "در حال دریافت..."
                      : `${toFa(
                          Math.max(
                            1,
                            viewingSessions.findIndex(
                              (item) => item.id === viewing.id,
                            ) + 1,
                          ),
                        )} از ${toFa(Math.max(1, viewingSessions.length))}`,
                  ],
                  ["معرفی از", viewing.referral || "—"],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-4 border-b border-border/60 py-3"
                >
                  <dt className="shrink-0 text-sm text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="min-w-0 text-sm font-semibold wrap-break-word tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
              <div className="space-y-1 py-3 sm:col-span-2">
                <dt className="text-sm text-muted-foreground">یادداشت</dt>
                <dd className="rounded-xl bg-muted/50 p-3 text-sm leading-relaxed wrap-break-word">
                  {viewing.notes || "—"}
                </dd>
              </div>
            </dl>
          )}

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">تمام جلسات این رزرو</h3>
            {viewingSessionsLoading ? (
              <p className="text-sm text-muted-foreground">
                در حال دریافت جلسات...
              </p>
            ) : viewingSessions.length > 0 ? (
              <ol className="max-h-72 space-y-2 overflow-y-auto">
                {viewingSessions.map((item, index) => {
                  const current = item.id === viewing?.id;

                  return (
                    <li
                      key={item.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${
                        current
                          ? "border-primary/40 bg-primary/5"
                          : "border-border/60"
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          current
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {toFa(index + 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {item.service_names.join("، ") || "بدون خدمت"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {formatNumericDateTime(new Date(item.start_at))} تا{" "}
                          {formatNumericDateTime(new Date(item.end_at))}
                        </p>
                      </div>
                      <StatusBadge status={item.status} inProgress={false} />
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                جلسه‌ای برای این رزرو پیدا نشد.
              </p>
            )}
          </section>
        </DialogContent>
      </Dialog>

      <CreateBook
        key={repeatSource?.id ?? "no-repeat"}
        services={services}
        therapists={therapists}
        canChooseTherapist={isAdmin}
        onCreate={handleCreate}
        prefill={repeatPrefill}
        open={repeatSource !== null}
        onOpenChange={(value) => {
          if (!value) {
            setRepeatSource(null);
          }
        }}
        title="افزودن نوبت جدید"
      />

      <EditBook
        key={editing?.id ?? "no-edit"}
        appointment={editing}
        open={editing !== null}
        onOpenChange={(value) => {
          if (!value) {
            setEditing(null);
          }
        }}
        services={services}
        canChooseTherapist={isAdmin}
        onSave={handleEdit}
      />
    </>
  );
}
