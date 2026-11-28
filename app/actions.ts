"use server"

import { neon } from "@neondatabase/serverless"
import type { Teacher, Hall, Grade, LessonHour, Booking, DayNote, HallClosure } from "@/lib/types"
import { devStore } from "@/lib/dev-store"
import { vacationOn } from "@/lib/school-calendar"

function connectionString() {
  return (
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING
  )
}

/** True when running `next dev` without a database: data then lives in memory (lib/dev-store.ts). */
function useDevStore() {
  return !connectionString() && process.env.NODE_ENV === "development"
}

function getSql() {
  const url = connectionString()
  if (!url) {
    throw new Error("No database connection string found. Please check your environment variables.")
  }
  return neon(url)
}

export type AllData = {
  teachers: Teacher[]
  halls: Hall[]
  grades: Grade[]
  hours: LessonHour[]
  bookings: Booking[]
  dayNotes: DayNote[]
  hallClosures: HallClosure[]
}

// One round trip for the whole app (server actions run one after another, so seven separate calls were slow).
export async function getAllData(): Promise<AllData> {
  if (useDevStore()) {
    const s = devStore()
    return structuredClone({
      teachers: s.teachers,
      halls: s.halls,
      grades: s.grades,
      hours: [...s.hours].sort((a, b) => a.start.localeCompare(b.start)),
      bookings: s.bookings,
      dayNotes: s.dayNotes,
      hallClosures: s.closures,
    })
  }

  const sql = getSql()
  const [teachers, halls, grades, hours, bookings, dayNotes, hallClosures] = await Promise.all([
    sql`SELECT id, name FROM teachers ORDER BY name`,
    sql`SELECT id, name FROM halls ORDER BY name`,
    sql`SELECT id, name FROM grades ORDER BY name`,
    sql`SELECT id, label, start_time AS "start", end_time AS "end" FROM lesson_hours ORDER BY start_time`,
    sql`
      SELECT id, date, hour_id AS "hourId", teacher_id AS "teacherId", hall_id AS "hallId",
             grade_id AS "gradeId", group_type AS "groupType", lesson_content AS "lessonContent"
      FROM bookings`,
    sql`SELECT id, TO_CHAR(date::date, 'YYYY-MM-DD') AS date, note FROM day_notes`.catch((error) => {
      console.error("Error fetching day notes:", error)
      return []
    }),
    sql`
      SELECT id, hall_id AS "hallId", closure_type AS "closureType", day_of_week AS "dayOfWeek",
             TO_CHAR(specific_date, 'YYYY-MM-DD') AS "specificDate",
             TO_CHAR(start_time, 'HH24:MI') AS "startTime",
             TO_CHAR(end_time, 'HH24:MI') AS "endTime", reason
      FROM hall_closures`.catch((error) => {
      console.error("Error fetching hall closures:", error)
      return []
    }),
  ])

  return {
    teachers: teachers as Teacher[],
    halls: halls as Hall[],
    grades: grades as Grade[],
    hours: hours as LessonHour[],
    bookings: bookings as Booking[],
    dayNotes: dayNotes as DayNote[],
    // NULL columns come back as null; the app expects undefined for "not set".
    hallClosures: (hallClosures as Record<string, unknown>[]).map((c) => ({
      id: c.id as string,
      hallId: c.hallId as string,
      closureType: c.closureType as HallClosure["closureType"],
      dayOfWeek: c.dayOfWeek == null ? undefined : Number(c.dayOfWeek),
      specificDate: (c.specificDate as string | null) ?? undefined,
      startTime: (c.startTime as string | null) ?? undefined,
      endTime: (c.endTime as string | null) ?? undefined,
      reason: (c.reason as string | null) ?? undefined,
    })),
  }
}

// ---------- Simple name lists: teachers, halls, grades ----------

type NamedTable = "teachers" | "halls" | "grades"

function devList(table: NamedTable) {
  const s = devStore()
  return table === "teachers" ? s.teachers : table === "halls" ? s.halls : s.grades
}

async function addNamed(table: NamedTable, item: { id: string; name: string }) {
  const name = item.name.trim()
  if (!name) throw new Error("Name is required")
  if (useDevStore()) {
    devList(table).push({ id: item.id, name })
    return
  }
  const sql = getSql()
  if (table === "teachers") await sql`INSERT INTO teachers (id, name) VALUES (${item.id}, ${name})`
  if (table === "halls") await sql`INSERT INTO halls (id, name) VALUES (${item.id}, ${name})`
  if (table === "grades") await sql`INSERT INTO grades (id, name) VALUES (${item.id}, ${name})`
}

async function renameNamed(table: NamedTable, id: string, newName: string) {
  const name = newName.trim()
  if (!name) throw new Error("Name is required")
  if (useDevStore()) {
    const row = devList(table).find((r) => r.id === id)
    if (row) row.name = name
    return
  }
  const sql = getSql()
  if (table === "teachers") await sql`UPDATE teachers SET name = ${name} WHERE id = ${id}`
  if (table === "halls") await sql`UPDATE halls SET name = ${name} WHERE id = ${id}`
  if (table === "grades") await sql`UPDATE grades SET name = ${name} WHERE id = ${id}`
}

async function removeNamed(table: NamedTable, id: string) {
  if (useDevStore()) {
    const list = devList(table)
    const i = list.findIndex((r) => r.id === id)
    if (i >= 0) list.splice(i, 1)
    return
  }
  const sql = getSql()
  if (table === "teachers") await sql`DELETE FROM teachers WHERE id = ${id}`
  if (table === "halls") await sql`DELETE FROM halls WHERE id = ${id}`
  if (table === "grades") await sql`DELETE FROM grades WHERE id = ${id}`
}

export async function addTeacherAction(teacher: Teacher) {
  await addNamed("teachers", teacher)
}
export async function renameTeacherAction(id: string, name: string) {
  await renameNamed("teachers", id, name)
}
export async function removeTeacherAction(id: string) {
  await removeNamed("teachers", id)
}

export async function addHallAction(hall: Hall) {
  await addNamed("halls", hall)
}
export async function renameHallAction(id: string, name: string) {
  await renameNamed("halls", id, name)
}
export async function removeHallAction(id: string) {
  await removeNamed("halls", id)
}

export async function addGradeAction(grade: Grade) {
  await addNamed("grades", grade)
}
export async function renameGradeAction(id: string, name: string) {
  await renameNamed("grades", id, name)
}
export async function removeGradeAction(id: string) {
  await removeNamed("grades", id)
}

// ---------- Lesson hours ----------

export async function addLessonHourAction(lessonHour: LessonHour) {
  if (useDevStore()) {
    devStore().hours.push({ ...lessonHour })
    return
  }
  const sql = getSql()
  await sql`
    INSERT INTO lesson_hours (id, label, start_time, end_time)
    VALUES (${lessonHour.id}, ${lessonHour.label}, ${lessonHour.start}, ${lessonHour.end})
  `
}

export async function updateLessonHourAction(lessonHour: LessonHour) {
  if (useDevStore()) {
    const row = devStore().hours.find((h) => h.id === lessonHour.id)
    if (row) Object.assign(row, lessonHour)
    return
  }
  const sql = getSql()
  await sql`
    UPDATE lesson_hours
    SET label = ${lessonHour.label}, start_time = ${lessonHour.start}, end_time = ${lessonHour.end}
    WHERE id = ${lessonHour.id}
  `
}

export async function removeLessonHourAction(id: string) {
  if (useDevStore()) {
    const s = devStore()
    s.hours = s.hours.filter((h) => h.id !== id)
    return
  }
  const sql = getSql()
  await sql`DELETE FROM lesson_hours WHERE id = ${id}`
}

// ---------- Bookings ----------

/** Result of a booking save. Errors are returned (not thrown) so the app can show the real reason. */
export type SaveResult = { error?: "hall_full" | "vacation" }

const HALL_CAPACITY = 2

/**
 * Two groups may share a hall in the same lesson, a third may not. Checked on the server too,
 * so two teachers saving at the same moment cannot both get the last place.
 * A booking that keeps the hall it already had is never blocked.
 */
async function hallIsFull(booking: Booking): Promise<boolean> {
  if (!booking.hallId) return false
  if (useDevStore()) {
    const all = devStore().bookings
    if (all.find((b) => b.id === booking.id)?.hallId === booking.hallId) return false
    const others = all.filter(
      (b) => b.id !== booking.id && b.date === booking.date && b.hourId === booking.hourId && b.hallId === booking.hallId,
    )
    return others.length >= HALL_CAPACITY
  }
  const sql = getSql()
  const current = await sql`SELECT hall_id FROM bookings WHERE id = ${booking.id}`
  if (current[0]?.hall_id === booking.hallId) return false
  const others = await sql`
    SELECT COUNT(*)::int AS count FROM bookings
    WHERE date = ${booking.date} AND hour_id = ${booking.hourId} AND hall_id = ${booking.hallId} AND id <> ${booking.id}
  `
  return (others[0]?.count ?? 0) >= HALL_CAPACITY
}

export async function addBookingAction(booking: Booking): Promise<SaveResult> {
  // No new bookings on official school holidays (lib/school-calendar.ts).
  if (vacationOn(booking.date)) return { error: "vacation" }
  if (await hallIsFull(booking)) return { error: "hall_full" }
  if (useDevStore()) {
    devStore().bookings.push({ ...booking })
    return {}
  }
  const sql = getSql()
  await sql`
    INSERT INTO bookings (id, date, hour_id, teacher_id, hall_id, grade_id, group_type, lesson_content)
    VALUES (
      ${booking.id}, ${booking.date}, ${booking.hourId}, ${booking.teacherId},
      ${booking.hallId}, ${booking.gradeId}, ${booking.groupType}, ${booking.lessonContent || null}
    )
  `
  return {}
}

/** Adds many bookings in one call (used by "copy last week"). */
export async function addBookingsAction(bookings: Booking[]) {
  for (const booking of bookings) {
    await addBookingAction(booking)
  }
}

export async function updateBookingAction(booking: Booking): Promise<SaveResult> {
  if (await hallIsFull(booking)) return { error: "hall_full" }
  if (useDevStore()) {
    const row = devStore().bookings.find((b) => b.id === booking.id)
    if (row) Object.assign(row, booking)
    return {}
  }
  const sql = getSql()
  await sql`
    UPDATE bookings
    SET teacher_id = ${booking.teacherId}, hall_id = ${booking.hallId}, grade_id = ${booking.gradeId},
        group_type = ${booking.groupType}, lesson_content = ${booking.lessonContent || null}
    WHERE id = ${booking.id}
  `
  return {}
}

export async function removeBookingAction(id: string) {
  if (useDevStore()) {
    const s = devStore()
    s.bookings = s.bookings.filter((b) => b.id !== id)
    return
  }
  const sql = getSql()
  await sql`DELETE FROM bookings WHERE id = ${id}`
}

// ---------- Day notes ----------

export async function saveDayNoteAction(dayNote: DayNote) {
  if (useDevStore()) {
    const s = devStore()
    const row = s.dayNotes.find((n) => n.date === dayNote.date)
    if (row) row.note = dayNote.note
    else s.dayNotes.push({ ...dayNote })
    return
  }
  const sql = getSql()
  await sql`
    INSERT INTO day_notes (id, date, note)
    VALUES (${dayNote.id}, ${dayNote.date}, ${dayNote.note})
    ON CONFLICT (date) DO UPDATE SET note = ${dayNote.note}
  `
}

export async function removeDayNoteByDateAction(date: string) {
  if (useDevStore()) {
    const s = devStore()
    s.dayNotes = s.dayNotes.filter((n) => n.date !== date)
    return
  }
  const sql = getSql()
  await sql`DELETE FROM day_notes WHERE date = ${date}`
}

// ---------- Hall closures ----------

export async function addHallClosureAction(closure: HallClosure) {
  if (useDevStore()) {
    devStore().closures.push({ ...closure })
    return
  }
  const sql = getSql()
  // `??` and not `||`: day 0 is Sunday and must be kept.
  await sql`
    INSERT INTO hall_closures (id, hall_id, closure_type, day_of_week, specific_date, start_time, end_time, reason)
    VALUES (
      ${closure.id}, ${closure.hallId}, ${closure.closureType}, ${closure.dayOfWeek ?? null},
      ${closure.specificDate || null}, ${closure.startTime || null}, ${closure.endTime || null},
      ${closure.reason || null}
    )
  `
}

export async function removeHallClosureAction(id: string) {
  if (useDevStore()) {
    const s = devStore()
    s.closures = s.closures.filter((c) => c.id !== id)
    return
  }
  const sql = getSql()
  await sql`DELETE FROM hall_closures WHERE id = ${id}`
}

// ---------- Reminder pop-up ----------

export async function hasSeenNotification(userId: string, date: string, type: string): Promise<boolean> {
  if (useDevStore()) return devStore().seen.has(`${userId}|${date}|${type}`)
  try {
    const sql = getSql()
    const result = await sql`
      SELECT COUNT(*)::int AS count FROM user_notifications
      WHERE user_identifier = ${userId} AND notification_date = ${date} AND notification_type = ${type}
    `
    return (result[0]?.count ?? 0) > 0
  } catch (error) {
    console.error("Error checking notification:", error)
    return false
  }
}

export async function markNotificationAsSeen(userId: string, date: string, type: string) {
  if (useDevStore()) {
    devStore().seen.add(`${userId}|${date}|${type}`)
    return
  }
  try {
    const sql = getSql()
    await sql`
      INSERT INTO user_notifications (user_identifier, notification_date, notification_type)
      VALUES (${userId}, ${date}, ${type})
      ON CONFLICT (user_identifier, notification_date, notification_type) DO NOTHING
    `
  } catch (error) {
    console.error("Error marking notification as seen:", error)
  }
}
