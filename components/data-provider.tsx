"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import type { Teacher, Hall, Grade, LessonHour, Booking, HallClosure, DayNote } from "@/lib/types"
import { v4 as uuidv4 } from "uuid"
import { addDays, format, parseISO, subWeeks } from "date-fns"
import {
  getTeachers,
  addTeacherAction,
  removeTeacherAction,
  getHalls,
  addHallAction,
  removeHallAction,
  getGrades,
  addGradeAction,
  removeGradeAction,
  getLessonHours,
  addLessonHourAction,
  removeLessonHourAction,
  getBookings,
  addBookingAction,
  updateBookingAction,
  removeBookingAction,
  getDayNotes,
  addDayNoteAction,
  updateDayNoteAction,
  getHallClosures,
  addHallClosureAction,
  removeHallClosureAction,
} from "@/app/actions"

interface DataContextType {
  teachers: Teacher[]
  halls: Hall[]
  grades: Grade[]
  hours: LessonHour[]
  bookings: Booking[]
  hallClosures: HallClosure[]
  dayNotes: DayNote[]
  addTeacher: (name: string) => void
  removeTeacher: (id: string) => void
  addHall: (name: string) => void
  removeHall: (id: string) => void
  addGrade: (name: string) => void
  removeGrade: (id: string) => void
  addHour: (start: string, end: string, label: string) => void
  removeHour: (id: string) => void
  addBooking: (booking: Omit<Booking, "id">) => void
  updateBooking: (booking: Booking) => void
  removeBooking: (id: string) => void
  copyLastWeek: (currentWeekStart: Date) => void
  addHallClosure: (closure: Omit<HallClosure, "id">) => void
  removeHallClosure: (id: string) => void
  isHallAvailable: (hallId: string, date: string, hourStart: string, hourEnd: string) => boolean
  getClosedHalls: (date: string, hourStart: string, hourEnd: string) => Hall[]
  updateDayNote: (date: string, note: string) => Promise<void>
  getDayNote: (date: string) => string
}

const DataContext = createContext<DataContextType | undefined>(undefined)

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [halls, setHalls] = useState<Hall[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [hours, setHours] = useState<LessonHour[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [hallClosures, setHallClosures] = useState<HallClosure[]>([])
  const [dayNotes, setDayNotes] = useState<DayNote[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [
          fetchedTeachers,
          fetchedHalls,
          fetchedGrades,
          fetchedHours,
          fetchedBookings,
          fetchedDayNotes,
          fetchedClosures,
        ] = await Promise.all([
          getTeachers(),
          getHalls(),
          getGrades(),
          getLessonHours(),
          getBookings(),
          getDayNotes(),
          getHallClosures(),
        ])

        setTeachers(fetchedTeachers)
        setHalls(fetchedHalls)
        setGrades(fetchedGrades)
        setHours(fetchedHours)
        setBookings(fetchedBookings)
        setDayNotes(fetchedDayNotes)
        setHallClosures(fetchedClosures)
      } catch (error) {
        console.error("Failed to load data from database", error)
      } finally {
        setIsLoaded(true)
      }
    }
    loadData()
  }, [])

  const addTeacher = async (name: string) => {
    const newTeacher = { id: uuidv4(), name }
    setTeachers((prev) => [...prev, newTeacher])
    await addTeacherAction(newTeacher)
  }

  const removeTeacher = async (id: string) => {
    setTeachers((prev) => prev.filter((t) => t.id !== id))
    await removeTeacherAction(id)
  }

  const addHall = async (name: string) => {
    const newHall = { id: uuidv4(), name }
    setHalls((prev) => [...prev, newHall])
    await addHallAction(newHall)
  }

  const removeHall = async (id: string) => {
    setHalls((prev) => prev.filter((h) => h.id !== id))
    await removeHallAction(id)
  }

  const addGrade = async (name: string) => {
    const newGrade = { id: uuidv4(), name }
    setGrades((prev) => [...prev, newGrade])
    await addGradeAction(newGrade)
  }

  const removeGrade = async (id: string) => {
    setGrades((prev) => prev.filter((g) => g.id !== id))
    await removeGradeAction(id)
  }

  const addHour = async (start: string, end: string, label: string) => {
    const newHour = { id: uuidv4(), startTime: start, endTime: end, label }
    setHours((prev) => [...prev, newHour])
    await addLessonHourAction(newHour)
  }

  const removeHour = async (id: string) => {
    setHours((prev) => prev.filter((h) => h.id !== id))
    await removeLessonHourAction(id)
  }

  const addBooking = async (booking: Omit<Booking, "id">) => {
    const newBooking = { ...booking, id: uuidv4() }
    setBookings((prev) => [...prev, newBooking])
    await addBookingAction(newBooking)
  }

  const updateBooking = async (booking: Booking) => {
    setBookings((prev) => prev.map((b) => (b.id === booking.id ? booking : b)))
    await updateBookingAction(booking)
  }

  const removeBooking = async (id: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== id))
    await removeBookingAction(id)
  }

  const copyLastWeek = async (currentWeekStart: Date) => {
    const lastWeekStart = subWeeks(currentWeekStart, 1)
    const lastWeekEnd = addDays(lastWeekStart, 6)

    const lastWeekBookings = bookings.filter((b) => {
      const date = parseISO(b.date)
      return date >= lastWeekStart && date <= lastWeekEnd
    })

    if (lastWeekBookings.length === 0) {
      alert("לא נמצאו שיבוצים בשבוע שעבר")
      return
    }

    const newBookings: Booking[] = []
    let skippedCount = 0

    for (const b of lastWeekBookings) {
      const oldDate = parseISO(b.date)
      const newDate = addDays(oldDate, 7)
      const newDateStr = format(newDate, "yyyy-MM-dd")

      const exists = bookings.some(
        (existing) =>
          existing.date === newDateStr &&
          existing.hourId === b.hourId &&
          existing.teacherId === b.teacherId &&
          existing.gradeId === b.gradeId &&
          existing.groupType === b.groupType,
      )

      if (!exists) {
        newBookings.push({
          ...b,
          id: uuidv4(),
          date: newDateStr,
          hallId: "",
        })
      } else {
        skippedCount++
      }
    }

    if (newBookings.length === 0) {
      alert("כל השיבוצים מהשבוע שעבר כבר קיימים בשבווע זה")
      return
    }

    for (const booking of newBookings) {
      await addBookingAction(booking)
    }

    setBookings((prev) => [...prev, ...newBookings])

    const message =
      skippedCount > 0
        ? `הועתקו ${newBookings.length} שיבוצים משבוע שעבר (ללא שמות אולמות). ${skippedCount} שיבוצים דומים כבר היו קיימים ולא הועתקו.`
        : `הועתקו ${newBookings.length} שיבוצים משבוע שעבר (ללא שמות אולמות)`

    alert(message)
  }

  const addHallClosure = async (closure: Omit<HallClosure, "id">) => {
    const newClosure = { ...closure, id: uuidv4() }
    setHallClosures((prev) => [...prev, newClosure])
    await addHallClosureAction(newClosure)
  }

  const removeHallClosure = async (id: string) => {
    setHallClosures((prev) => prev.filter((c) => c.id !== id))
    await removeHallClosureAction(id)
  }

  const isHallAvailable = (hallId: string, date: string, hourStart: string, hourEnd: string): boolean => {
    const targetDate = new Date(date)
    const dayOfWeek = targetDate.getDay()

    for (const closure of hallClosures) {
      if (closure.hallId !== hallId) continue

      if (closure.closureType === "weekly" && closure.dayOfWeek === dayOfWeek) {
        if (!closure.startTime || !closure.endTime) {
          return false
        }
        if (timeRangesOverlap(hourStart, hourEnd, closure.startTime, closure.endTime)) {
          return false
        }
      }

      if (closure.closureType === "oneTime" && closure.specificDate === date) {
        if (!closure.startTime || !closure.endTime) {
          return false
        }
        if (timeRangesOverlap(hourStart, hourEnd, closure.startTime, closure.endTime)) {
          return false
        }
      }
    }

    return true
  }

  const getClosedHalls = (date: string, hourStart: string, hourEnd: string): Hall[] => {
    const targetDate = new Date(date)
    const dayOfWeek = targetDate.getDay()
    const closedHallIds = new Set<string>()

    for (const closure of hallClosures) {
      if (closure.closureType === "weekly" && closure.dayOfWeek === dayOfWeek) {
        if (!closure.startTime || !closure.endTime) {
          closedHallIds.add(closure.hallId)
        } else if (timeRangesOverlap(hourStart, hourEnd, closure.startTime, closure.endTime)) {
          closedHallIds.add(closure.hallId)
        }
      }

      if (closure.closureType === "oneTime" && closure.specificDate === date) {
        if (!closure.startTime || !closure.endTime) {
          closedHallIds.add(closure.hallId)
        } else if (timeRangesOverlap(hourStart, hourEnd, closure.startTime, closure.endTime)) {
          closedHallIds.add(closure.hallId)
        }
      }
    }

    return halls.filter((h) => closedHallIds.has(h.id))
  }

  const updateDayNote = async (date: string, note: string): Promise<void> => {
    try {
      const normalizedDate = date.split("T")[0]
      const existingNote = dayNotes.find((n) => n.date === normalizedDate)

      if (note.trim() === "") {
        if (existingNote) {
          setDayNotes((prev) => prev.filter((n) => n.date !== normalizedDate))
        }
      } else {
        if (existingNote) {
          const updated = { ...existingNote, note }
          setDayNotes((prev) => prev.map((n) => (n.date === normalizedDate ? updated : n)))
          await updateDayNoteAction(updated)
        } else {
          const newNote = { id: uuidv4(), date: normalizedDate, note }
          setDayNotes((prev) => [...prev, newNote])
          await addDayNoteAction(newNote)
        }
      }
    } catch (error) {
      console.error("[v0] Error updating day note:", error)
      throw error
    }
  }

  const getDayNote = (date: string): string => {
    const normalizedDate = date.split("T")[0]
    return dayNotes.find((n) => n.date === normalizedDate)?.note || ""
  }

  const timeRangesOverlap = (start1: string, end1: string, start2: string, end2: string): boolean => {
    return start1 < end2 && end1 > start2
  }

  if (!isLoaded) {
    return null
  }

  return (
    <DataContext.Provider
      value={{
        teachers,
        halls,
        grades,
        hours,
        bookings,
        hallClosures,
        dayNotes,
        addTeacher,
        removeTeacher,
        addHall,
        removeHall,
        addGrade,
        removeGrade,
        addHour,
        removeHour,
        addBooking,
        updateBooking,
        removeBooking,
        copyLastWeek,
        addHallClosure,
        removeHallClosure,
        isHallAvailable,
        getClosedHalls,
        updateDayNote,
        getDayNote,
      }}
    >
      {children}
    </DataContext.Provider>
  )
}

export const useData = () => {
  const context = useContext(DataContext)
  if (!context) throw new Error("useData must be used within a DataProvider")
  return context
}
