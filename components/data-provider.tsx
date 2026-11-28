"use client"

import type React from "react"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { v4 as uuidv4 } from "uuid"
import { addDays } from "date-fns"
import { toast } from "sonner"
import { AlertTriangle, RefreshCw } from "lucide-react"
import type { Teacher, Hall, Grade, LessonHour, Booking, HallClosure, DayNote } from "@/lib/types"
import { parseISODate, toISODate } from "@/lib/schedule"
import { vacationOn } from "@/lib/school-calendar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  type AllData,
  getAllData,
  addTeacherAction,
  renameTeacherAction,
  removeTeacherAction,
  addHallAction,
  renameHallAction,
  removeHallAction,
  addGradeAction,
  renameGradeAction,
  removeGradeAction,
  addLessonHourAction,
  updateLessonHourAction,
  removeLessonHourAction,
  addBookingAction,
  addBookingsAction,
  updateBookingAction,
  removeBookingAction,
  saveDayNoteAction,
  removeDayNoteByDateAction,
  addHallClosureAction,
  removeHallClosureAction,
} from "@/app/actions"

export type NamedKind = "teachers" | "halls" | "grades"

interface DataContextType extends AllData {
  reload: () => Promise<void>
  addNamed: (kind: NamedKind, name: string) => Promise<void>
  renameNamed: (kind: NamedKind, id: string, name: string) => Promise<void>
  removeNamed: (kind: NamedKind, id: string) => Promise<void>
  addHour: (hour: Omit<LessonHour, "id">) => Promise<void>
  updateHour: (hour: LessonHour) => Promise<void>
  removeHour: (id: string) => Promise<void>
  addBooking: (booking: Omit<Booking, "id">) => Promise<void>
  updateBooking: (booking: Booking) => Promise<void>
  removeBooking: (id: string) => Promise<void>
  copyLastWeek: (weekStart: Date) => Promise<void>
  addHallClosure: (closure: Omit<HallClosure, "id">) => Promise<void>
  removeHallClosure: (id: string) => Promise<void>
  saveDayNote: (date: string, note: string) => Promise<void>
  getDayNote: (date: string) => string
}

const DataContext = createContext<DataContextType | undefined>(undefined)

const EMPTY: AllData = { teachers: [], halls: [], grades: [], hours: [], bookings: [], dayNotes: [], hallClosures: [] }

const SAVE_ERROR = "השמירה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב."
const HALL_FULL = "המתקן כבר מלא בשעה הזו (2 קבוצות). בחרו מתקן אחר."
const VACATION = "אין לימודים ביום הזה לפי לוח החופשות של משרד החינוך, לא ניתן לשבץ."

const sortHours = (hours: LessonHour[]) => [...hours].sort((a, b) => a.start.localeCompare(b.start))

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AllData>(EMPTY)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const dataRef = useRef(data)
  dataRef.current = data

  const reload = useCallback(async () => {
    try {
      const fresh = await getAllData()
      setData({ ...fresh, hours: sortHours(fresh.hours) })
      setStatus("ready")
    } catch (error) {
      console.error("Failed to load data", error)
      setStatus((s) => (s === "ready" ? s : "error"))
    }
  }, [])

  useEffect(() => {
    reload()
    // Other teachers book at the same time: refresh when the tab comes back into view.
    const onVisible = () => document.visibilityState === "visible" && reload()
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [reload])

  /** Updates the screen at once, saves in the background, and rolls back with a message if saving fails. */
  const optimistic = useCallback(
    async (change: (d: AllData) => AllData, save: () => Promise<unknown>, success?: string) => {
      const before = dataRef.current
      setData((d) => change(d))
      let result: unknown
      try {
        result = await save()
      } catch (error) {
        console.error(error)
        setData(before)
        toast.error(SAVE_ERROR)
        throw error
      }
      if (result && typeof result === "object" && "error" in result && result.error) {
        setData(before)
        toast.error(result.error === "hall_full" ? HALL_FULL : result.error === "vacation" ? VACATION : SAVE_ERROR)
        // Someone else may have just taken the place: refresh so the screen shows it.
        reload()
        throw new Error(String(result.error))
      }
      if (success) toast.success(success)
    },
    [reload],
  )

  const quiet = (p: Promise<void>) => p.catch(() => undefined)

  const addNamed = (kind: NamedKind, name: string) => {
    const item = { id: uuidv4(), name: name.trim() }
    const save = kind === "teachers" ? addTeacherAction : kind === "halls" ? addHallAction : addGradeAction
    return quiet(optimistic((d) => ({ ...d, [kind]: [...d[kind], item] }), () => save(item)))
  }

  const renameNamed = (kind: NamedKind, id: string, name: string) => {
    const save = kind === "teachers" ? renameTeacherAction : kind === "halls" ? renameHallAction : renameGradeAction
    return quiet(
      optimistic(
        (d) => ({ ...d, [kind]: d[kind].map((r) => (r.id === id ? { ...r, name: name.trim() } : r)) }),
        () => save(id, name),
      ),
    )
  }

  const removeNamed = (kind: NamedKind, id: string) => {
    const save = kind === "teachers" ? removeTeacherAction : kind === "halls" ? removeHallAction : removeGradeAction
    return quiet(
      optimistic(
        (d) => ({
          ...d,
          [kind]: d[kind].filter((r) => r.id !== id),
          hallClosures: kind === "halls" ? d.hallClosures.filter((c) => c.hallId !== id) : d.hallClosures,
        }),
        () => save(id),
        "נמחק",
      ),
    )
  }

  const addHour = (hour: Omit<LessonHour, "id">) => {
    const item = { ...hour, id: uuidv4() }
    return quiet(
      optimistic((d) => ({ ...d, hours: sortHours([...d.hours, item]) }), () => addLessonHourAction(item)),
    )
  }

  const updateHour = (hour: LessonHour) =>
    quiet(
      optimistic(
        (d) => ({ ...d, hours: sortHours(d.hours.map((h) => (h.id === hour.id ? hour : h))) }),
        () => updateLessonHourAction(hour),
      ),
    )

  const removeHour = (id: string) =>
    quiet(optimistic((d) => ({ ...d, hours: d.hours.filter((h) => h.id !== id) }), () => removeLessonHourAction(id), "נמחק"))

  const addBooking = (booking: Omit<Booking, "id">) => {
    const item = { ...booking, id: uuidv4() }
    return optimistic((d) => ({ ...d, bookings: [...d.bookings, item] }), () => addBookingAction(item), "השיבוץ נשמר")
  }

  const updateBooking = (booking: Booking) =>
    optimistic(
      (d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === booking.id ? booking : b)) }),
      () => updateBookingAction(booking),
      "השינויים נשמרו",
    )

  const removeBooking = (id: string) =>
    optimistic(
      (d) => ({ ...d, bookings: d.bookings.filter((b) => b.id !== id) }),
      () => removeBookingAction(id),
      "השיבוץ נמחק",
    )

  const copyLastWeek = async (weekStart: Date) => {
    const { bookings } = dataRef.current
    const from = toISODate(addDays(weekStart, -7))
    const to = toISODate(addDays(weekStart, -1))
    const lastWeek = bookings.filter((b) => b.date >= from && b.date <= to)

    if (lastWeek.length === 0) {
      toast.info("לא נמצאו שיבוצים בשבוע הקודם")
      return
    }

    const fresh: Booking[] = []
    for (const b of lastWeek) {
      const date = toISODate(addDays(parseISODate(b.date), 7))
      const exists = bookings.some(
        (e) =>
          e.date === date &&
          e.hourId === b.hourId &&
          e.teacherId === b.teacherId &&
          e.gradeId === b.gradeId &&
          e.groupType === b.groupType,
      )
      // Official holidays (lib/school-calendar.ts) are skipped.
      if (!exists && !vacationOn(date)) fresh.push({ ...b, id: uuidv4(), date, hallId: "" })
    }
    const onVacation = lastWeek.filter((b) => vacationOn(toISODate(addDays(parseISODate(b.date), 7)))).length
    const skipped = lastWeek.length - fresh.length - onVacation

    if (fresh.length === 0) {
      toast.info(onVacation ? "אין מה להעתיק: הימים האלה הם חופשה לפי לוח משרד החינוך, או שהשיבוצים כבר קיימים" : "כל השיבוצים מהשבוע הקודם כבר קיימים בשבוע הזה")
      return
    }

    await quiet(
      optimistic(
        (d) => ({ ...d, bookings: [...d.bookings, ...fresh] }),
        () => addBookingsAction(fresh),
        `הועתקו ${fresh.length} שיבוצים, בלי מתקנים${skipped ? ` (${skipped} כבר היו קיימים)` : ""}${onVacation ? ` · ${onVacation} לא הועתקו כי הם בימי חופשה` : ""}. כל מורה בוחר מתקן.`,
      ),
    )
  }

  const addHallClosure = (closure: Omit<HallClosure, "id">) => {
    const item = { ...closure, id: uuidv4() }
    return quiet(
      optimistic((d) => ({ ...d, hallClosures: [...d.hallClosures, item] }), () => addHallClosureAction(item), "הסגירה נוספה"),
    )
  }

  const removeHallClosure = (id: string) =>
    quiet(
      optimistic(
        (d) => ({ ...d, hallClosures: d.hallClosures.filter((c) => c.id !== id) }),
        () => removeHallClosureAction(id),
        "הסגירה הוסרה",
      ),
    )

  const saveDayNote = (date: string, note: string) => {
    const text = note.trim()
    const existing = dataRef.current.dayNotes.find((n) => n.date === date)
    if (!text) {
      if (!existing) return Promise.resolve()
      return optimistic(
        (d) => ({ ...d, dayNotes: d.dayNotes.filter((n) => n.date !== date) }),
        () => removeDayNoteByDateAction(date),
        "ההערה נמחקה",
      )
    }
    const item = { id: existing?.id ?? uuidv4(), date, note: text }
    return optimistic(
      (d) => ({ ...d, dayNotes: [...d.dayNotes.filter((n) => n.date !== date), item] }),
      () => saveDayNoteAction(item),
      "ההערה נשמרה",
    )
  }

  const getDayNote = (date: string) => data.dayNotes.find((n) => n.date === date)?.note ?? ""

  if (status === "loading") return <LoadingScreen />
  if (status === "error") return <ErrorScreen onRetry={() => (setStatus("loading"), reload())} />

  return (
    <DataContext.Provider
      value={{
        ...data,
        reload,
        addNamed,
        renameNamed,
        removeNamed,
        addHour,
        updateHour,
        removeHour,
        addBooking,
        updateBooking,
        removeBooking,
        copyLastWeek,
        addHallClosure,
        removeHallClosure,
        saveDayNote,
        getDayNote,
      }}
    >
      {children}
    </DataContext.Provider>
  )
}

function LoadingScreen() {
  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-4 p-4" aria-busy="true" aria-label="טוען">
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 36 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    </div>
  )
}

function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-10 text-center">
      <div className="rounded-full bg-destructive/10 p-4 text-destructive">
        <AlertTriangle className="size-8" />
      </div>
      <h1 className="text-xl font-bold">לא הצלחנו לטעון את המערכת</h1>
      <p className="text-muted-foreground">ייתכן שיש בעיה בחיבור לאינטרנט. נסו שוב בעוד רגע.</p>
      <Button onClick={onRetry} size="lg">
        <RefreshCw className="size-4" />
        נסו שוב
      </Button>
    </div>
  )
}

export const useData = () => {
  const context = useContext(DataContext)
  if (!context) throw new Error("useData must be used within a DataProvider")
  return context
}
