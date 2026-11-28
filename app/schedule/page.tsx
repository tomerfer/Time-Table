"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { addDays, differenceInCalendarWeeks, format, isSameDay } from "date-fns"
import { he } from "date-fns/locale"
import { toast } from "sonner"
import {
  AlertTriangle,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileDown,
  LayoutGrid,
  Lock,
  Palmtree,
  Info,
  MapPin,
  Users,
  MoreVertical,
  NotebookPen,
  Plus,
  Printer,
  Settings,
  X,
} from "lucide-react"
import Link from "next/link"
import { useData } from "@/components/data-provider"
import { BookingDialog } from "@/components/booking-dialog"
import { BookingCard, type BookingIssue } from "@/components/booking-card"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { DayNoteDialog } from "@/components/day-note-dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Booking, LessonHour } from "@/lib/types"
import type { TeacherColor } from "@/lib/schedule"
import {
  findClosure,
  HALL_CAPACITY,
  hallChangesLocked,
  initialWeekStart,
  israelNow,
  schoolDays,
  teacherColors,
  DAY_NAMES,
  toISODate,
  weekStartOf,
} from "@/lib/schedule"
import { calendarFor, SCHOOL_CALENDAR_SOURCE, vacationOn } from "@/lib/school-calendar"
import { type ExportMode, exportTimetablesPdf } from "@/lib/export-pdf"
import { cn } from "@/lib/utils"

type Slot = { date: string; hourId: string; booking?: Booking }

const FILTER_KEY = "timetable.filters"

const GLASS =
  "shrink-0 border-white/15 bg-white/10 text-white shadow-none backdrop-blur hover:border-white/25 hover:bg-white/20 hover:text-white"
const FILTER = "h-11 w-[calc(50%-0.25rem)] justify-start gap-2 rounded-xl border-border/80 bg-card font-medium shadow-soft sm:w-56 [&>svg:last-child]:ms-auto"

function rangeLabel(from: Date, to: Date) {
  if (from.getMonth() === to.getMonth()) return `${format(from, "d")}–${format(to, "d בMMMM yyyy", { locale: he })}`
  return `${format(from, "d בMMMM", { locale: he })} – ${format(to, "d בMMMM yyyy", { locale: he })}`
}

function weekLabel(weekStart: Date) {
  const diff = differenceInCalendarWeeks(weekStart, weekStartOf(israelNow()))
  if (diff === 0) return "השבוע"
  if (diff === 1) return "שבוע הבא"
  if (diff === -1) return "שבוע שעבר"
  return diff > 0 ? `בעוד ${diff} שבועות` : `לפני ${-diff} שבועות`
}

export default function SchedulePage() {
  const { hours, bookings, teachers, halls, grades, hallClosures, dayNotes, copyLastWeek, getDayNote } = useData()

  const [weekStart, setWeekStart] = useState<Date>(() => initialWeekStart())
  const [teacherFilter, setTeacherFilter] = useState("all")
  const [hallFilter, setHallFilter] = useState("all")
  const [onlyIssues, setOnlyIssues] = useState(false)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [noteDate, setNoteDate] = useState<string | null>(null)
  const [confirmCopy, setConfirmCopy] = useState(false)
  const [mobileDay, setMobileDay] = useState(0)
  const [today, setToday] = useState<Date | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)

  // Phone: swipe between days (right-to-left layout, so a swipe to the right goes forward).
  const goDay = (delta: number) => {
    const next = mobileDay + delta
    if (next >= 0 && next <= 4) return setMobileDay(next)
    setWeekStart(addDays(weekStart, delta > 0 ? 7 : -7))
    pendingDay.current = delta > 0 ? 0 : 4
  }
  const pendingDay = useRef<number | null>(null)

  // Remember the filters on this device (a teacher usually looks at her own bookings).
  useEffect(() => {
    setToday(israelNow())
    try {
      const saved = JSON.parse(localStorage.getItem(FILTER_KEY) || "{}")
      if (saved.teacher && teachers.some((t) => t.id === saved.teacher)) setTeacherFilter(saved.teacher)
      if (saved.hall && halls.some((h) => h.id === saved.hall)) setHallFilter(saved.hall)
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ teacher: teacherFilter, hall: hallFilter }))
    } catch {}
  }, [teacherFilter, hallFilter])

  const days = useMemo(() => schoolDays(weekStart), [weekStart])

  // On the phone, open on today when it is in the shown week.
  useEffect(() => {
    if (!today) return
    if (pendingDay.current !== null) {
      setMobileDay(pendingDay.current)
      pendingDay.current = null
      return
    }
    const i = days.findIndex((d) => isSameDay(d, today))
    setMobileDay(i >= 0 ? i : 0)
  }, [days, today])

  const names = useMemo(() => {
    const t = new Map(teachers.map((x) => [x.id, x.name]))
    const g = new Map(grades.map((x) => [x.id, x.name]))
    const h = new Map(halls.map((x) => [x.id, x.name]))
    return {
      teacher: (id: string) => t.get(id) ?? "מורה שנמחק",
      grade: (id: string) => g.get(id) ?? "כיתה שנמחקה",
      hall: (id: string) => (id ? (h.get(id) ?? "מתקן שנמחק") : ""),
    }
  }, [teachers, grades, halls])

  const colorOf = useMemo(() => teacherColors(teachers), [teachers])

  const hourById = useMemo(() => new Map(hours.map((h) => [h.id, h])), [hours])

  const weekDates = useMemo(() => new Set(days.map(toISODate)), [days])
  const weekBookings = useMemo(() => bookings.filter((b) => weekDates.has(b.date)), [bookings, weekDates])

  const hallCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const b of weekBookings) {
      if (!b.hallId) continue
      const key = `${b.date}|${b.hourId}|${b.hallId}`
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return counts
  }, [weekBookings])
  const sharedOf = (b: Booking) => !!b.hallId && (hallCounts.get(`${b.date}|${b.hourId}|${b.hallId}`) ?? 0) > 1

  const issueOf = useMemo(() => {
    const counts = hallCounts
    return (b: Booking): BookingIssue => {
      if (!b.hallId) return "noHall"
      const hour = hourById.get(b.hourId)
      if (hour && findClosure(hallClosures, b.hallId, b.date, hour)) return "closed"
      if ((counts.get(`${b.date}|${b.hourId}|${b.hallId}`) ?? 0) > HALL_CAPACITY) return "doubleBooked"
      return null
    }
  }, [hallCounts, hallClosures, hourById])

  const visible = useMemo(
    () =>
      weekBookings.filter(
        (b) =>
          (teacherFilter === "all" || b.teacherId === teacherFilter) &&
          (hallFilter === "all" || b.hallId === hallFilter) &&
          (!onlyIssues || issueOf(b) !== null),
      ),
    [weekBookings, teacherFilter, hallFilter, onlyIssues, issueOf],
  )

  const cellBookings = (date: string, hourId: string) => visible.filter((b) => b.date === date && b.hourId === hourId)

  const stats = useMemo(() => {
    const mine = teacherFilter === "all" ? weekBookings : weekBookings.filter((b) => b.teacherId === teacherFilter)
    return {
      total: mine.length,
      issues: mine.filter((b) => issueOf(b) !== null).length,
      teachers: new Set(weekBookings.map((b) => b.teacherId)).size,
    }
  }, [weekBookings, teacherFilter, issueOf])

  const filtered = teacherFilter !== "all" || hallFilter !== "all" || onlyIssues
  const isCurrentWeek = today ? isSameDay(weekStart, weekStartOf(today)) : false
  const locked = today ? hallChangesLocked() : false
  const setupMissing = hours.length === 0 || teachers.length === 0 || halls.length === 0 || grades.length === 0

  /** One designed timetable page per teacher / per hall. A teacher or hall chosen in the filter exports only that one. */
  const exportPdf = async (mode: ExportMode) => {
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "he")
    const entities =
      mode === "teacher"
        ? teachers.filter((t) => teacherFilter === "all" || t.id === teacherFilter).sort(byName)
        : halls.filter((h) => hallFilter === "all" || h.id === hallFilter).sort(byName)
    const id = toast.loading("מכין PDF מעוצב…")
    try {
      const pages = await exportTimetablesPdf({ mode, entities, days, hours, bookings, notes: dayNotes, lookup: names, colorOf })
      const what = mode === "teacher" ? "מורים" : "מתקנים"
      if (pages === 0) toast.info("אין שיבוצים לייצוא בשבוע הזה", { id })
      else toast.success(pages === 1 ? "ה-PDF ירד" : `ה-PDF ירד · ${pages} ${what}, עמוד לכל אחד`, { id })
    } catch (e) {
      console.error(e)
      toast.error("יצירת ה-PDF נכשלה", { id })
    }
  }

  const exportItems = (
    <>
      <DropdownMenuItem onSelect={() => exportPdf("teacher")} className="rounded-xl py-2.5">
        <Users />
        <div>
          <div>{teacherFilter !== "all" ? `מערכת של ${names.teacher(teacherFilter)}` : "לפי מורה"}</div>
          <div className="text-xs text-muted-foreground">{teacherFilter !== "all" ? "עמוד אחד" : "עמוד לכל מורה"}</div>
        </div>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => exportPdf("hall")} className="rounded-xl py-2.5">
        <MapPin />
        <div>
          <div>{hallFilter !== "all" ? `מערכת של ${names.hall(hallFilter)}` : "לפי מתקן"}</div>
          <div className="text-xs text-muted-foreground">{hallFilter !== "all" ? "עמוד אחד" : "עמוד לכל מתקן"}</div>
        </div>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => exportPdf("all")} className="rounded-xl py-2.5">
        <LayoutGrid />
        <div>
          <div>הכול בדף אחד</div>
          <div className="text-xs text-muted-foreground">כל המורים וכל המתקנים</div>
        </div>
      </DropdownMenuItem>
    </>
  )

  const openNew = (date: string, hourId: string) => {
    const vacation = vacationOn(date)
    if (vacation) {
      toast.info(`אין לימודים ביום הזה (${vacation.title}), לא ניתן לשבץ.`)
      return
    }
    setSlot({ date, hourId })
  }
  const openEdit = (b: Booking) => setSlot({ date: b.date, hourId: b.hourId, booking: b })

  return (
    <div className="space-y-4">
      {/* Print header */}
      <div className="hidden items-center justify-between border-b pb-2 print:flex">
        <h1 className="text-lg font-bold">
          שיבוץ מתקנים · צוות חנ&quot;ג · {rangeLabel(days[0], days[4])}
        </h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-or.png" alt="תיכון אור" className="h-14 w-auto" />
      </div>

      {/* ---------- Week hero ---------- */}
      <section className="no-print relative overflow-hidden rounded-[28px] bg-ink-hero p-4 text-white shadow-lift sm:p-6">
        <CourtLines />
        <div className="relative flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:gap-3">
            <Button variant="outline" size="icon" className={GLASS} onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="השבוע הקודם">
              <ChevronLeft className="rotate-180" />
            </Button>
            <div className="min-w-0 flex-1 text-center sm:min-w-[260px] sm:flex-none">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white/85 ring-1 ring-white/15">
                <span className={cn("size-1.5 rounded-full", isCurrentWeek ? "bg-emerald-400" : "bg-white/50")} />
                {today ? weekLabel(weekStart) : " "}
              </span>
              <div className="mt-1 truncate text-xl font-extrabold tracking-tight sm:text-[28px] sm:leading-9">
                <span className="sm:hidden" dir="ltr">
                  {format(days[4], "d/M")} – {format(days[0], "d/M")}
                </span>
                <span className="hidden sm:inline">{rangeLabel(days[0], days[4])}</span>
              </div>
            </div>
            <Button variant="outline" size="icon" className={GLASS} onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="השבוע הבא">
              <ChevronRight className="rotate-180" />
            </Button>
            {!isCurrentWeek && (
              <Button
                variant="ghost"
                size="sm"
                className="hidden text-white/80 hover:bg-white/10 hover:text-white sm:inline-flex"
                onClick={() => setWeekStart(weekStartOf(israelNow()))}
              >
                <CalendarCheck />
                לשבוע הנוכחי
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu dir="rtl">
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className={cn(GLASS, "hidden sm:inline-flex")}>
                  <FileDown />
                  ייצוא ל-PDF
                  <ChevronDown className="size-3.5 opacity-70" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
                <DropdownMenuLabel className="text-xs text-muted-foreground">מערכת שעות מעוצבת ל-PDF</DropdownMenuLabel>
                {exportItems}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu dir="rtl">
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className={GLASS} aria-label="פעולות נוספות">
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
                {!isCurrentWeek && (
                  <DropdownMenuItem onSelect={() => setWeekStart(weekStartOf(israelNow()))} className="rounded-xl py-2.5 sm:hidden">
                    <CalendarCheck />
                    לשבוע הנוכחי
                  </DropdownMenuItem>
                )}
                <div className="sm:hidden">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">ייצוא ל-PDF</DropdownMenuLabel>
                  {exportItems}
                  <DropdownMenuSeparator />
                </div>
                <DropdownMenuItem onSelect={() => window.print()} className="rounded-xl py-2.5">
                  <Printer />
                  הדפסה
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setConfirmCopy(true)} className="rounded-xl py-2.5">
                  <Copy />
                  העתקה מהשבוע הקודם
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Quick stats */}
        <div className="relative mt-4 grid grid-cols-3 gap-2 sm:mt-6 sm:flex sm:items-end sm:gap-3">
          <StatTile value={stats.total} label={teacherFilter !== "all" ? "השיבוצים שלך" : "שיבוצים השבוע"} />
          <StatTile value={stats.teachers} label="מורים משובצים" />
          <StatTile
            value={stats.issues}
            label="דורשים טיפול"
            tone={stats.issues ? "warning" : "ok"}
            pressed={onlyIssues}
            onClick={stats.issues ? () => setOnlyIssues((v) => !v) : undefined}
          />
          {locked && (
            <p className="col-span-3 flex items-center gap-2 text-xs text-white/65 sm:ms-auto sm:pb-1 sm:text-sm">
              <Lock className="size-3.5 shrink-0" />
              <span className="sm:hidden">שינוי מתקן נעול עד מוצ״ש (קוד מנהל)</span>
              <span className="hidden sm:inline">שינוי מתקן נעול עד מוצאי שבת · נדרש קוד מנהל</span>
            </p>
          )}
        </div>
      </section>

      {/* ---------- Filters ---------- */}
      <section className="no-print flex flex-wrap items-center gap-2">
        <Select value={teacherFilter} onValueChange={setTeacherFilter} dir="rtl">
          <SelectTrigger
            className={cn(FILTER, teacherFilter !== "all" && "border-primary/50 bg-accent text-accent-foreground")}
            aria-label="סינון לפי מורה"
          >
            <Users className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-2xl">
            <SelectItem value="all">כל המורים</SelectItem>
            {teachers.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={hallFilter} onValueChange={setHallFilter} dir="rtl">
          <SelectTrigger
            className={cn(FILTER, hallFilter !== "all" && "border-primary/50 bg-accent text-accent-foreground")}
            aria-label="סינון לפי מתקן"
          >
            <MapPin className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-2xl">
            <SelectItem value="all">כל המתקנים</SelectItem>
            {halls.map((h) => (
              <SelectItem key={h.id} value={h.id}>
                {h.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              setTeacherFilter("all")
              setHallFilter("all")
              setOnlyIssues(false)
            }}
          >
            <X />
            ניקוי סינון
          </Button>
        )}
      </section>

      {setupMissing ? (
        <EmptySetup />
      ) : (
        <>
          {/* ---------- Phone: one day at a time ---------- */}
          <section
            className="space-y-3 md:hidden"
            onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
            onTouchEnd={(e) => {
              const start = touch.current
              touch.current = null
              if (!start) return
              const dx = e.changedTouches[0].clientX - start.x
              const dy = e.changedTouches[0].clientY - start.y
              if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goDay(dx > 0 ? 1 : -1)
            }}
          >
            <div className="no-print grid grid-cols-5 gap-1.5 rounded-[22px] border border-border/70 bg-card/80 p-1.5 shadow-soft backdrop-blur" role="tablist" aria-label="בחירת יום">
              {days.map((d, i) => {
                const date = toISODate(d)
                const count = visible.filter((b) => b.date === date).length
                const isToday = today ? isSameDay(d, today) : false
                const vacation = vacationOn(date)
                return (
                  <button
                    key={date}
                    role="tab"
                    aria-selected={mobileDay === i}
                    onClick={() => setMobileDay(i)}
                    className={cn(
                      "relative flex flex-col items-center rounded-2xl py-2.5 transition duration-200",
                      mobileDay === i
                        ? "bg-brand text-white shadow-[0_8px_18px_-8px_var(--brand-glow)]"
                        : vacation
                          ? "bg-rose-50 text-rose-900"
                          : "text-foreground active:bg-muted",
                    )}
                  >
                    <span className="text-[11px] font-semibold opacity-80">{DAY_NAMES[d.getDay()]}</span>
                    <span className="text-xl font-extrabold leading-tight tabular-nums">{format(d, "d")}</span>
                    <span className={cn("text-[10px]", mobileDay === i ? "opacity-90" : "text-muted-foreground")}>
                      {vacation ? "חופשה" : count ? `${count} שיבוצים` : "פנוי"}
                    </span>
                    {isToday && mobileDay !== i && <span className="absolute top-1.5 size-1.5 rounded-full bg-primary" />}
                  </button>
                )
              })}
            </div>

            <CalendarChips date={toISODate(days[mobileDay])} size="lg" />
            <DayNoteBar date={toISODate(days[mobileDay])} note={getDayNote(toISODate(days[mobileDay]))} onEdit={setNoteDate} />

            {vacationOn(toISODate(days[mobileDay])) && visible.every((b) => b.date !== toISODate(days[mobileDay])) ? (
              <VacationCard title={vacationOn(toISODate(days[mobileDay]))?.title ?? ""} />
            ) : (
            <div className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-soft">
              {hours.map((hour) => (
                <MobileHourRow
                  key={hour.id}
                  hour={hour}
                  date={toISODate(days[mobileDay])}
                  items={cellBookings(toISODate(days[mobileDay]), hour.id)}
                  names={names}
                  issueOf={issueOf}
                  colorOf={colorOf}
                  sharedOf={sharedOf}
                  onAdd={openNew}
                  onEdit={openEdit}
                  vacation={!!vacationOn(toISODate(days[mobileDay]))}
                />
              ))}
            </div>
            )}
          </section>

          {/* ---------- Desktop / tablet: the whole week ---------- */}
          <section
            id="schedule-grid"
            className="hidden max-h-[calc(100dvh-13rem)] overflow-auto rounded-[24px] border border-border/70 bg-card shadow-soft md:block print:block"
          >
            <div className="grid min-w-[700px] grid-cols-[64px_repeat(5,minmax(0,1fr))] lg:grid-cols-[92px_repeat(5,minmax(0,1fr))]">
              {/* Header row */}
              <div className="sticky top-0 right-0 z-30 flex items-end border-b border-e border-border/60 bg-card/95 p-2 text-xs font-semibold tracking-wide text-muted-foreground backdrop-blur lg:p-3">
                שעה
              </div>
              {days.map((d) => {
                const date = toISODate(d)
                const isToday = today ? isSameDay(d, today) : false
                const note = getDayNote(date)
                const vacation = vacationOn(date)
                return (
                  <div
                    key={date}
                    className={cn(
                      "sticky top-0 z-20 border-b border-e border-border/60 bg-card/95 p-2 backdrop-blur last:border-e-0 lg:p-3",
                      isToday && "bg-accent/95",
                      vacation && "bg-rose-50/95",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex min-w-0 flex-col xl:flex-row xl:items-baseline xl:gap-1.5">
                        <span className={cn("font-bold", isToday && "text-brand")}>
                          <span className="hidden xl:inline">יום </span>
                          {DAY_NAMES[d.getDay()]}
                        </span>
                        <span className="text-sm font-medium tabular-nums text-muted-foreground">{format(d, "d/M")}</span>
                        {isToday && <span className="w-fit rounded-full bg-brand px-2 py-px text-[10px] font-bold text-white shadow-[0_4px_10px_-4px_var(--brand-glow)]">היום</span>}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="no-print size-7 text-muted-foreground"
                        onClick={() => setNoteDate(date)}
                        aria-label={note ? "עריכת הערת היום" : "הוספת הערה ליום"}
                        title={note ? "עריכת הערה" : "הוספת הערה"}
                      >
                        <NotebookPen className="size-4" />
                      </Button>
                    </div>
                    <CalendarChips date={date} />
                    {note && (
                      <button
                        type="button"
                        onClick={() => setNoteDate(date)}
                        className="mt-1.5 line-clamp-2 w-full rounded-lg bg-warning-soft px-2 py-1 text-start text-xs font-semibold text-warning-foreground ring-1 ring-warning/40"
                        title={note}
                      >
                        {note}
                      </button>
                    )}
                  </div>
                )
              })}

              {/* Hour rows */}
              {hours.map((hour) => (
                <div key={hour.id} className="grid-row contents">
                  <div className="sticky right-0 z-10 border-b border-e border-border/60 bg-card p-2 lg:p-3">
                    <div className="text-[11px] font-semibold text-muted-foreground">שיעור {hour.label}</div>
                    <div className="text-base font-extrabold tabular-nums leading-tight">{hour.start}</div>
                    <div className="text-xs tabular-nums text-muted-foreground">{hour.end}</div>
                  </div>
                  {days.map((d) => {
                    const date = toISODate(d)
                    const items = cellBookings(date, hour.id)
                    const isToday = today ? isSameDay(d, today) : false
                    const vacation = vacationOn(date)
                    return (
                      <div
                        key={date}
                        className={cn(
                          "group/cell relative min-h-[88px] min-w-0 border-b border-e border-border/60 p-1 last:border-e-0 lg:p-2",
                          isToday && "bg-accent/40",
                          vacation && "bg-[repeating-linear-gradient(135deg,#fff1f2_0_10px,#fff_10px_20px)]",
                        )}
                      >
                        <div className="space-y-1.5">
                          {items.map((b) => (
                            <BookingCard
                              key={b.id}
                              booking={b}
                              teacherName={names.teacher(b.teacherId)}
                              gradeName={names.grade(b.gradeId)}
                              hallName={names.hall(b.hallId)}
                              issue={issueOf(b)}
                              color={colorOf(b.teacherId)}
                              shared={sharedOf(b)}
                              onClick={() => openEdit(b)}
                            />
                          ))}
                        </div>
                        {vacation ? (
                          items.length === 0 && (
                            <div className="grid h-[70px] place-items-center text-xs font-bold text-rose-400">חופשה</div>
                          )
                        ) : (
                        <button
                          type="button"
                          onClick={() => openNew(date, hour.id)}
                          aria-label={`שיבוץ חדש, ${format(d, "EEEE", { locale: he })} שיעור ${hour.label}`}
                          className={cn(
                            "no-print flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-transparent text-sm font-semibold text-muted-foreground opacity-0 transition hover:border-primary/40 hover:bg-accent hover:text-primary focus-visible:opacity-100 group-hover/cell:opacity-100 [@media(hover:none)]:opacity-60",
                            items.length ? "mt-1.5 h-8" : "h-[70px]",
                          )}
                        >
                          <Plus className="size-4" />
                          שיבוץ
                        </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </section>

          {visible.length === 0 && filtered && (
            <p className="no-print rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">
              אין שיבוצים שמתאימים לסינון בשבוע הזה.
            </p>
          )}
        </>
      )}

      {slot && (
        <BookingDialog
          open={!!slot}
          onClose={() => setSlot(null)}
          date={slot.date}
          hourId={slot.hourId}
          existingBooking={slot.booking}
          defaultTeacherId={teacherFilter !== "all" ? teacherFilter : undefined}
        />
      )}

      <DayNoteDialog date={noteDate} onClose={() => setNoteDate(null)} />

      <ConfirmDialog
        open={confirmCopy}
        onOpenChange={setConfirmCopy}
        title="העתקה מהשבוע הקודם"
        description={
          <>
            כל השיבוצים של השבוע הקודם יועתקו לשבוע הזה, <strong>בלי המתקנים</strong>. כל מורה יבחר מתקן לשיבוצים שלו. שיבוצים
            שכבר קיימים לא יועתקו פעמיים.
          </>
        }
        confirmLabel="העתקה"
        requireCode
        onConfirm={() => copyLastWeek(weekStart)}
      />
    </div>
  )
}

function StatTile({
  value,
  label,
  tone,
  pressed,
  onClick,
}: {
  value: number
  label: string
  tone?: "warning" | "ok"
  pressed?: boolean
  onClick?: () => void
}) {
  const className = cn(
    "rounded-2xl px-3 py-2.5 text-start ring-1 transition sm:min-w-[150px] sm:px-4 sm:py-3",
    pressed ? "bg-warning text-ink ring-warning" : "bg-white/8 ring-white/12",
    onClick && !pressed && "hover:bg-white/14",
  )
  const body = (
    <>
      <div className="flex items-center gap-2 text-2xl font-extrabold tabular-nums leading-none sm:text-[28px]">
        {value}
        {tone === "warning" && !pressed && <span className="size-2 rounded-full bg-warning shadow-[0_0_12px_var(--warning)]" />}
        {tone === "ok" && <span className="size-2 rounded-full bg-emerald-400" />}
      </div>
      <div className={cn("mt-1 text-[11px] font-medium sm:text-xs", pressed ? "text-ink/75" : "text-white/65")}>{label}</div>
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={pressed} className={className}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Faint basketball-court lines in the hero background. */
function CourtLines() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full opacity-[0.07]"
      viewBox="0 0 400 160"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g fill="none" stroke="white" strokeWidth="1.5">
        <rect x="8" y="8" width="384" height="144" rx="4" />
        <line x1="200" y1="8" x2="200" y2="152" />
        <circle cx="200" cy="80" r="26" />
        <path d="M8 40h50a40 40 0 0 1 0 80H8" />
        <path d="M392 40h-50a40 40 0 0 0 0 80h50" />
      </g>
    </svg>
  )
}

/** Official Ministry of Education calendar entries for a day (holidays, memorial days, fast days). */
function CalendarChips({ date, size = "sm" }: { date: string; size?: "sm" | "lg" }) {
  const entries = calendarFor(date)
  if (entries.length === 0) return null
  return (
    <div className={cn("flex flex-col gap-1", size === "sm" ? "mt-1.5" : "")}>
      {entries.map((e) => (
        <a
          key={e.title}
          href={SCHOOL_CALENDAR_SOURCE.url}
          target="_blank"
          rel="noreferrer"
          title={`${e.title} · מקור: ${SCHOOL_CALENDAR_SOURCE.title}`}
          className={cn(
            "flex items-start gap-1.5 rounded-lg font-bold ring-1",
            size === "sm" ? "px-2 py-1 text-[11px] leading-snug" : "px-3 py-2.5 text-sm",
            e.kind === "vacation" ? "bg-rose-50 text-rose-800 ring-rose-200" : "bg-sky-50 text-sky-900 ring-sky-200",
          )}
        >
          {e.kind === "vacation" ? (
            <Palmtree className={cn("shrink-0", size === "sm" ? "mt-px size-3" : "mt-0.5 size-4")} />
          ) : (
            <Info className={cn("shrink-0", size === "sm" ? "mt-px size-3" : "mt-0.5 size-4")} />
          )}
          <span>{e.kind === "vacation" ? `חופשה · ${e.title}` : e.title}</span>
        </a>
      ))}
    </div>
  )
}

function VacationCard({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[22px] bg-[repeating-linear-gradient(135deg,#fff1f2_0_14px,#fff_14px_28px)] p-8 text-center ring-1 ring-rose-200">
      <span className="grid size-12 place-items-center rounded-2xl bg-rose-100 text-rose-700">
        <Palmtree className="size-6" />
      </span>
      <div className="text-lg font-extrabold text-rose-900">אין לימודים</div>
      <div className="text-sm font-semibold text-rose-800">{title}</div>
    </div>
  )
}

function DayNoteBar({ date, note, onEdit }: { date: string; note: string; onEdit: (d: string) => void }) {
  if (!note) {
    return (
      <button
        type="button"
        onClick={() => onEdit(date)}
        className="no-print flex w-full items-center justify-center gap-2 rounded-xl border border-dashed py-2 text-sm text-muted-foreground hover:bg-card"
      >
        <NotebookPen className="size-4" />
        הוספת הערה ליום
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={() => onEdit(date)}
      className="flex w-full items-start gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-start text-sm font-medium text-warning-foreground ring-1 ring-warning/40"
    >
      <NotebookPen className="mt-0.5 size-4 shrink-0" />
      {note}
    </button>
  )
}

function MobileHourRow({
  hour,
  date,
  items,
  names,
  issueOf,
  colorOf,
  sharedOf,
  onAdd,
  onEdit,
  vacation,
}: {
  vacation?: boolean
  hour: LessonHour
  date: string
  items: Booking[]
  names: { teacher: (id: string) => string; grade: (id: string) => string; hall: (id: string) => string }
  issueOf: (b: Booking) => BookingIssue
  colorOf: (teacherId: string) => TeacherColor
  sharedOf: (b: Booking) => boolean
  onAdd: (date: string, hourId: string) => void
  onEdit: (b: Booking) => void
}) {
  return (
    <div className="flex gap-3 border-b border-border/60 p-3 last:border-b-0">
      <div className="w-14 shrink-0 pt-1">
        <div className="text-[11px] font-semibold text-muted-foreground">שיעור {hour.label}</div>
        <div className="text-base font-extrabold tabular-nums leading-tight">{hour.start}</div>
        <div className="text-[11px] tabular-nums text-muted-foreground">{hour.end}</div>
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        {items.map((b) => (
          <BookingCard
            key={b.id}
            booking={b}
            teacherName={names.teacher(b.teacherId)}
            gradeName={names.grade(b.gradeId)}
            hallName={names.hall(b.hallId)}
            issue={issueOf(b)}
            color={colorOf(b.teacherId)}
            shared={sharedOf(b)}
            onClick={() => onEdit(b)}
          />
        ))}
        {!vacation && (
        <button
          type="button"
          onClick={() => onAdd(date, hour.id)}
          className={cn(
            "no-print flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border text-sm font-semibold text-muted-foreground active:bg-accent active:text-primary",
            items.length ? "h-9" : "h-12",
          )}
        >
          <Plus className="size-4" />
          שיבוץ
        </button>
        )}
      </div>
    </div>
  )
}

function EmptySetup() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-10 text-center">
      <div className="rounded-full bg-accent p-4 text-primary">
        <Settings className="size-7" />
      </div>
      <h2 className="text-lg font-bold">המערכת עוד לא מוכנה לשיבוץ</h2>
      <p className="max-w-sm text-muted-foreground">
        כדי להתחיל צריך להגדיר מורים, מתקנים, כיתות ושעות שיעורים בעמוד ההגדרות.
      </p>
      <Button asChild>
        <Link href="/settings">להגדרות</Link>
      </Button>
    </div>
  )
}
