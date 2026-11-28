// In-memory data used ONLY by `next dev` when no database connection string is set.
// Lets the app be run and checked locally without touching the real Neon database.
// Never used in production (see getDb in app/actions.ts).

import type { Booking, DayNote, Grade, Hall, HallClosure, LessonHour, Teacher } from "@/lib/types"

type DevStore = {
  teachers: Teacher[]
  halls: Hall[]
  grades: Grade[]
  hours: LessonHour[]
  bookings: Booking[]
  dayNotes: DayNote[]
  closures: HallClosure[]
  seen: Set<string>
}

function isoDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function seed(): DevStore {
  const teachers: Teacher[] = [
    { id: "t1", name: "דנה כהן" },
    { id: "t2", name: "יוסי לוי" },
    { id: "t3", name: "מיכל אברהם" },
    { id: "t4", name: "אורי שפירא" },
    { id: "t5", name: "רונית בן דוד" },
  ]
  const halls: Hall[] = [
    { id: "h1", name: "אולם גדול" },
    { id: "h2", name: "אולם קטן" },
    { id: "h3", name: "מגרש כדורסל" },
    { id: "h4", name: "חדר כושר" },
    { id: "h5", name: "מגרש דשא" },
  ]
  const grades: Grade[] = ["ט'1", "ט'2", "י'1", "י'2", "י\"א 1", "י\"ב 1"].map((name, i) => ({ id: `g${i + 1}`, name }))
  const hours: LessonHour[] = [
    ["08:00", "08:45"],
    ["08:50", "09:35"],
    ["09:50", "10:35"],
    ["10:40", "11:25"],
    ["11:40", "12:25"],
    ["12:30", "13:15"],
    ["13:25", "14:10"],
    ["14:15", "15:00"],
  ].map(([start, end], i) => ({ id: `hr${i + 1}`, start, end, label: String(i + 1) }))

  const now = new Date()
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  const day = (offset: number) => isoDate(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + offset))

  const b = (
    id: string,
    d: number,
    hourId: string,
    teacherId: string,
    hallId: string,
    gradeId: string,
    groupType: Booking["groupType"],
    lessonContent?: string,
  ): Booking => ({ id, date: day(d), hourId, teacherId, hallId, gradeId, groupType, lessonContent })

  const bookings: Booking[] = [
    b("b1", 0, "hr1", "t1", "h1", "g1", "girls", "כדורעף - הגשות"),
    b("b2", 0, "hr1", "t2", "h3", "g2", "boys"),
    b("b3", 0, "hr2", "t3", "h1", "g3", "mixed", "מבחן כושר"),
    b("b4", 1, "hr3", "t1", "h2", "g4", "girls"),
    b("b5", 1, "hr3", "t4", "h2", "g5", "boys", "כדורסל"),
    b("b6", 2, "hr2", "t5", "h4", "g6", "mixed"),
    b("b7", 2, "hr5", "t2", "", "g1", "boys"),
    b("b8", 3, "hr4", "t3", "h5", "g2", "girls", "אתלטיקה - ריצת 2000"),
    b("b9", 4, "hr1", "t4", "h1", "g3", "boys"),
    b("b10", 7, "hr2", "t1", "h1", "g1", "girls"),
  ]

  return {
    teachers,
    halls,
    grades,
    hours,
    bookings,
    dayNotes: [{ id: "n1", date: day(2), note: "יום ספורט שכבתי לשכבת י'" }],
    closures: [
      { id: "c1", hallId: "h5", closureType: "weekly", dayOfWeek: 0, startTime: "12:00", endTime: "15:00", reason: "השקיה" },
    ],
    seen: new Set(),
  }
}

const globalForStore = globalThis as unknown as { __timetableDevStore?: DevStore }

export function devStore(): DevStore {
  if (!globalForStore.__timetableDevStore) globalForStore.__timetableDevStore = seed()
  return globalForStore.__timetableDevStore
}
