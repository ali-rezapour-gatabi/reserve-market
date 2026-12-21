"use client"

import { useState } from "react"
import { CalendarDays, ChevronDown } from "lucide-react"

import { JalaliCalendar } from "@/components/jalali-calendar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { formatNumericDate } from "@/lib/jalali"
import { useLocalDay } from "@/lib/use-local-day"

type DayPickerProps = {
  selected: Date | null
  onSelect: (date: Date) => void
  className?: string
}

export function DayPicker({ selected, onSelect, className }: DayPickerProps) {
  const today = useLocalDay()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label={`انتخاب روز، ${formatNumericDate(selected ?? today)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "h-11 justify-between gap-2 rounded-lg bg-background px-3 text-sm font-semibold tabular-nums lg:h-12",
          className
        )}
      >
        <span className="flex items-center gap-2 whitespace-nowrap">
          <CalendarDays className="size-4 text-primary" aria-hidden="true" />
          {formatNumericDate(selected ?? today)}
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-w-sm gap-4">
          <DialogHeader>
            <DialogTitle>انتخاب تاریخ</DialogTitle>
          </DialogHeader>
          <JalaliCalendar
            selected={selected ? [selected] : []}
            initialMonth={selected ?? today}
            onSelect={(day) => {
              onSelect(day)
              setOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
