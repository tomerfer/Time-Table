export type GroupType = "boys" | "girls" | "mixed"

export interface Teacher {
  id: string
  name: string
}

export interface Hall {
  id: string
  name: string
}

export interface Grade {
  id: string
  name: string
}

export interface LessonHour {
  id: string
  start: string
  end: string
  label: string // e.g., "שיעור 1"
}

export interface Booking {
  id: string
  date: string // YYYY-MM-DD
  hourId: string
  teacherId: string
  hallId: string
  gradeId: string
  groupType: GroupType
  lessonContent?: string
}

export interface DayNote {
  id: string
  date: string // YYYY-MM-DD
  note: string
}

export const GROUP_TYPES: { value: GroupType; label: string }[] = [
  { value: "boys", label: "בנים" },
  { value: "girls", label: "בנות" },
  { value: "mixed", label: "מעורב" },
]

export type ClosureType = "weekly" | "oneTime"

export interface HallClosure {
  id: string
  hallId: string
  closureType: ClosureType
  // For weekly closures
  dayOfWeek?: number // 0=Sunday, 1=Monday, etc.
  // For one-time closures
  specificDate?: string // YYYY-MM-DD
  // Time range (optional - if not provided, means all day)
  startTime?: string // HH:MM
  endTime?: string // HH:MM
  reason?: string // Optional description
}

export interface UserNotification {
  id?: number
  userIdentifier: string
  notificationDate: string
  notificationType: string
  shownAt?: Date
}
