import { addDays, format, startOfWeek } from "date-fns"
import type { Booking, Hall, HallClosure, LessonHour } from "@/lib/types"

export const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"]
export const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"]

/** The current wall-clock time in Israel, whatever the device's time zone. */
export function israelNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))
}

/** "08:00–08:45" kept left-to-right inside Hebrew text (otherwise it shows as 08:45–08:00). */
export function timeRange(start: string, end: string): string {
  return `⁦${start}–${end}⁩`
}

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd")
}

/** Parses "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") would parse it as UTC). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function weekStartOf(d: Date): Date {
  return startOfWeek(d, { weekStartsOn: 0 })
}

/** Sunday to Thursday of the week that contains `d`. */
export function schoolDays(weekStart: Date): Date[] {
  return Array.from({ length: 5 }, (_, i) => addDays(weekStart, i))
}

/** After Thursday 16:00 the app opens on next week. */
export function initialWeekStart(): Date {
  const now = israelNow()
  const day = now.getDay()
  if (day > 4 || (day === 4 && now.getHours() >= 16)) return weekStartOf(addDays(now, 7 - day))
  return weekStartOf(now)
}

/** Daily admin code: day × month + year (Israel date). */
export function adminCodeForToday(): string {
  const now = israelNow()
  return String(now.getDate() * (now.getMonth() + 1) + now.getFullYear())
}

/** From Friday 12:00 until Saturday night, changing a hall needs the admin code. */
export function hallChangesLocked(): boolean {
  const now = israelNow()
  const day = now.getDay()
  return (day === 5 && now.getHours() >= 12) || day === 6
}

// ---------- Teacher colours ----------

function hashString(s: string) {
  let hash = 0
  for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash)
  return Math.abs(hash)
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0), f(8), f(4)]
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()
}

export type TeacherColor = {
  bg: string
  border: string
  text: string
  /** Word export: soft cell fill. */
  hexBg: string
  /** Word export: strong accent (borders, bullets). */
  hexStrong: string
  /** Word export: deep shade, white text on it stays readable. */
  hexDeep: string
}

// 12 hues spread around the colour wheel so neighbouring teachers never look alike.
const HUES = [212, 145, 28, 280, 350, 180, 48, 255, 95, 320, 5, 195]

function colorFromHue(hue: number): TeacherColor {
  return {
    bg: `hsl(${hue} 85% 95%)`,
    border: `hsl(${hue} 70% 50%)`,
    text: `hsl(${hue} 60% 26%)`,
    hexBg: hslToHex(hue, 80, 92),
    hexStrong: hslToHex(hue, 70, 45),
    hexDeep: hslToHex(hue, 65, 28),
  }
}

/** One distinct colour per teacher, by position in the name-sorted list (stable while the team stays the same). */
export function teacherColors(teachers: { id: string; name: string }[]): (teacherId: string) => TeacherColor {
  const sorted = [...teachers].sort((a, b) => a.name.localeCompare(b.name, "he"))
  const map = new Map(sorted.map((t, i) => [t.id, colorFromHue(HUES[i % HUES.length])]))
  return (id) => map.get(id) ?? colorFromHue(HUES[hashString(id || "none") % HUES.length])
}

// ---------- Halls: closures and double bookings ----------

function rangesOverlap(start1: string, end1: string, start2: string, end2: string) {
  return start1 < end2 && end1 > start2
}

/** The closure that blocks `hallId` on `date` during `hour`, if any. */
export function findClosure(
  closures: HallClosure[],
  hallId: string,
  date: string,
  hour: Pick<LessonHour, "start" | "end">,
): HallClosure | undefined {
  const dayOfWeek = parseISODate(date).getDay()
  return closures.find((c) => {
    if (c.hallId !== hallId) return false
    const dayMatches =
      (c.closureType === "weekly" && c.dayOfWeek === dayOfWeek) ||
      (c.closureType === "oneTime" && c.specificDate === date)
    if (!dayMatches) return false
    if (!c.startTime || !c.endTime) return true
    return rangesOverlap(hour.start, hour.end, c.startTime, c.endTime)
  })
}

/** Two groups may share a hall in the same lesson; a third may not. */
export const HALL_CAPACITY = 2

export type HallStatus =
  | { kind: "free" }
  | { kind: "closed"; closure: HallClosure }
  | { kind: "shared"; bookings: Booking[] }
  | { kind: "full"; bookings: Booking[] }

export function hallStatus(
  hall: Hall,
  date: string,
  hour: LessonHour | undefined,
  bookings: Booking[],
  closures: HallClosure[],
  ignoreBookingId?: string,
): HallStatus {
  if (hour) {
    const closure = findClosure(closures, hall.id, date, hour)
    if (closure) return { kind: "closed", closure }
  }
  const taken = bookings.filter(
    (b) => b.hallId === hall.id && b.date === date && b.hourId === hour?.id && b.id !== ignoreBookingId,
  )
  if (taken.length >= HALL_CAPACITY) return { kind: "full", bookings: taken }
  return taken.length ? { kind: "shared", bookings: taken } : { kind: "free" }
}

export function describeClosure(c: HallClosure): string {
  const when =
    c.closureType === "weekly"
      ? `כל יום ${DAY_NAMES[c.dayOfWeek ?? 0]}`
      : c.specificDate
        ? format(parseISODate(c.specificDate), "dd/MM/yyyy")
        : ""
  const time = c.startTime && c.endTime ? timeRange(c.startTime, c.endTime) : "כל היום"
  return `${when} · ${time}`
}
