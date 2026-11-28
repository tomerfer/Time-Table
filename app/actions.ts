"use server"

import { neon } from "@neondatabase/serverless"
import type { Teacher, Hall, Grade, LessonHour, Booking, DayNote, HallClosure } from "@/lib/types"

function getSql() {
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING

  if (!connectionString) {
    throw new Error("No database connection string found. Please check your environment variables.")
  }

  return neon(connectionString)
}

// Teachers
export async function getTeachers(): Promise<Teacher[]> {
  const sql = getSql()
  const data = await sql`SELECT * FROM teachers`
  return data as Teacher[]
}

export async function addTeacherAction(teacher: Teacher) {
  const sql = getSql()
  await sql`INSERT INTO teachers (id, name) VALUES (${teacher.id}, ${teacher.name})`
}

export async function removeTeacherAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM teachers WHERE id = ${id}`
}

// Halls
export async function getHalls(): Promise<Hall[]> {
  const sql = getSql()
  const data = await sql`SELECT * FROM halls`
  return data as Hall[]
}

export async function addHallAction(hall: Hall) {
  const sql = getSql()
  await sql`INSERT INTO halls (id, name) VALUES (${hall.id}, ${hall.name})`
}

export async function removeHallAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM halls WHERE id = ${id}`
}

// Grades
export async function getGrades(): Promise<Grade[]> {
  const sql = getSql()
  const data = await sql`SELECT * FROM grades`
  return data as Grade[]
}

export async function addGradeAction(grade: Grade) {
  const sql = getSql()
  await sql`INSERT INTO grades (id, name) VALUES (${grade.id}, ${grade.name})`
}

export async function removeGradeAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM grades WHERE id = ${id}`
}

// Lesson Hours
export async function getLessonHours(): Promise<LessonHour[]> {
  const sql = getSql()
  const data = await sql`
    SELECT 
      id,
      label,
      start_time as "start",
      end_time as "end"
    FROM lesson_hours 
    ORDER BY start_time
  `
  return data as LessonHour[]
}

export async function addLessonHourAction(lessonHour: LessonHour) {
  const sql = getSql()
  await sql`
    INSERT INTO lesson_hours (id, label, start_time, end_time) 
    VALUES (${lessonHour.id}, ${lessonHour.label}, ${lessonHour.start}, ${lessonHour.end})
  `
}

export async function removeLessonHourAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM lesson_hours WHERE id = ${id}`
}

// Bookings
export async function getBookings(): Promise<Booking[]> {
  const sql = getSql()
  const data = await sql`
    SELECT 
      id,
      date,
      hour_id as "hourId",
      teacher_id as "teacherId",
      hall_id as "hallId", 
      grade_id as "gradeId",
      group_type as "groupType",
      lesson_content as "lessonContent"
    FROM bookings
  `
  return data as Booking[]
}

export async function addBookingAction(booking: Booking) {
  const sql = getSql()
  await sql`
    INSERT INTO bookings (id, date, hour_id, teacher_id, hall_id, grade_id, group_type, lesson_content) 
    VALUES (
      ${booking.id}, 
      ${booking.date}, 
      ${booking.hourId}, 
      ${booking.teacherId}, 
      ${booking.hallId}, 
      ${booking.gradeId}, 
      ${booking.groupType},
      ${booking.lessonContent || null}
    )
  `
}

export async function updateBookingAction(booking: Booking) {
  const sql = getSql()
  await sql`
    UPDATE bookings 
    SET 
      teacher_id = ${booking.teacherId}, 
      hall_id = ${booking.hallId}, 
      grade_id = ${booking.gradeId}, 
      group_type = ${booking.groupType},
      lesson_content = ${booking.lessonContent || null}
    WHERE id = ${booking.id}
  `
}

export async function removeBookingAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM bookings WHERE id = ${id}`
}

// Day Notes
export async function getDayNotes(): Promise<DayNote[]> {
  const sql = getSql()
  try {
    const data = await sql`
      SELECT id, TO_CHAR(date, 'YYYY-MM-DD') as date, note 
      FROM day_notes
    `
    return data as DayNote[]
  } catch (error) {
    console.error("[v0] Error fetching day notes:", error)
    return []
  }
}

export async function addDayNoteAction(dayNote: DayNote) {
  const sql = getSql()
  await sql`
    INSERT INTO day_notes (id, date, note) 
    VALUES (${dayNote.id}, ${dayNote.date}, ${dayNote.note})
    ON CONFLICT (date) 
    DO UPDATE SET note = ${dayNote.note}
  `
}

export async function updateDayNoteAction(dayNote: DayNote) {
  const sql = getSql()
  await sql`
    INSERT INTO day_notes (id, date, note) 
    VALUES (${dayNote.id}, ${dayNote.date}, ${dayNote.note})
    ON CONFLICT (date) 
    DO UPDATE SET note = ${dayNote.note}
  `
}

export async function removeDayNoteAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM day_notes WHERE id = ${id}`
}

// Hall Closures
export async function getHallClosures(): Promise<HallClosure[]> {
  const sql = getSql()
  try {
    const data = await sql`
      SELECT 
        id, 
        hall_id as "hallId",
        closure_type as "closureType",
        day_of_week as "dayOfWeek",
        TO_CHAR(specific_date, 'YYYY-MM-DD') as "specificDate",
        TO_CHAR(start_time, 'HH24:MI') as "startTime",
        TO_CHAR(end_time, 'HH24:MI') as "endTime",
        reason
      FROM hall_closures
    `
    return data as HallClosure[]
  } catch (error) {
    console.error("[v0] Error fetching hall closures:", error)
    return []
  }
}

export async function addHallClosureAction(closure: HallClosure) {
  const sql = getSql()
  await sql`
    INSERT INTO hall_closures (
      id, 
      hall_id, 
      closure_type, 
      day_of_week, 
      specific_date, 
      start_time, 
      end_time, 
      reason
    ) 
    VALUES (
      ${closure.id}, 
      ${closure.hallId}, 
      ${closure.closureType}, 
      ${closure.dayOfWeek || null}, 
      ${closure.specificDate || null}, 
      ${closure.startTime || null}, 
      ${closure.endTime || null}, 
      ${closure.reason || null}
    )
  `
}

export async function removeHallClosureAction(id: string) {
  const sql = getSql()
  await sql`DELETE FROM hall_closures WHERE id = ${id}`
}

// User Notifications
export async function hasSeenNotification(userId: string, date: string, type: string): Promise<boolean> {
  const sql = getSql()
  try {
    const result = await sql`
      SELECT COUNT(*) as count 
      FROM user_notifications 
      WHERE user_identifier = ${userId} 
        AND notification_date = ${date}
        AND notification_type = ${type}
    `
    return result[0]?.count > 0
  } catch (error) {
    console.error("[v0] Error checking notification:", error)
    return false
  }
}

export async function markNotificationAsSeen(userId: string, date: string, type: string) {
  const sql = getSql()
  try {
    await sql`
      INSERT INTO user_notifications (user_identifier, notification_date, notification_type) 
      VALUES (${userId}, ${date}, ${type})
      ON CONFLICT (user_identifier, notification_date, notification_type) 
      DO NOTHING
    `
  } catch (error) {
    console.error("[v0] Error marking notification as seen:", error)
  }
}
