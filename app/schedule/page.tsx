"use client"

import { DialogFooter } from "@/components/ui/dialog"

import type React from "react"
import { MessageSquare, Plus } from "lucide-react" // Import MessageSquare and Plus icons

import { useState, useEffect } from "react"
import { useData } from "@/components/data-provider"
import { Button } from "@/components/ui/button"
import { BookingDialog } from "@/components/booking-dialog"
import { format, startOfWeek, addDays } from "date-fns"
import { he } from "date-fns/locale"
import { ChevronRight, ChevronLeft, Copy, Download } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { GROUP_TYPES } from "@/lib/types"
import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  ShadingType,
  BorderStyle,
} from "docx"
import saveAs from "file-saver"

function getInitialWeek(): Date {
  const now = new Date()
  const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))

  const dayOfWeek = israelTime.getDay() // 0 = Sunday, 4 = Thursday
  const hour = israelTime.getHours()

  // If it's after Thursday 16:00, show next week
  if (dayOfWeek > 4 || (dayOfWeek === 4 && hour >= 16)) {
    return addDays(israelTime, 7 - dayOfWeek)
  }

  return israelTime
}

function getTeacherColor(teacherId: string): string {
  let hash = 0
  for (let i = 0; i < teacherId.length; i++) {
    hash = teacherId.charCodeAt(i) + ((hash << 5) - hash)
  }

  const hue = Math.abs(hash) % 360
  const saturation = 65 + (Math.abs(hash) % 20)
  const lightness = 85 + (Math.abs(hash) % 10)

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

function getTeacherBorderColor(teacherId: string): string {
  let hash = 0
  for (let i = 0; i < teacherId.length; i++) {
    hash = teacherId.charCodeAt(i) + ((hash << 5) - hash)
  }

  const hue = Math.abs(hash) % 360
  const saturation = 65 + (Math.abs(hash) % 20)
  const lightness = 60 + (Math.abs(hash) % 15)

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
  let r, g, b

  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h / 360 + 1 / 3)
    g = hue2rgb(p, q, h / 360)
    b = hue2rgb(p, q, h / 360 - 1 / 3)
  }

  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]
}

const rgbToHex = (r: number, g: number, b: number): string => {
  return ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()
}

export default function SchedulePage() {
  const { hours, bookings, teachers, halls, grades, copyLastWeek, getDayNote, updateDayNote } = useData()
  const [currentDate, setCurrentDate] = useState<Date | null>(null)
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("all")
  const [selectedHallId, setSelectedHallId] = useState<string>("all")
  const [selectedSlot, setSelectedSlot] = useState<{
    date: string
    hourId: string
    hourLabel: string
    booking?: any
  } | null>(null)
  const [editingNoteDate, setEditingNoteDate] = useState<string | null>(null)
  const [noteText, setNoteText] = useState("")
  const [savingNote, setSavingNote] = useState(false)

  useEffect(() => {
    setCurrentDate(getInitialWeek())
  }, [])

  if (!currentDate) {
    return null
  }

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 }) // 0 = Sunday
  const weekDays = Array.from({ length: 5 }).map((_, i) => addDays(weekStart, i))

  const handlePrevWeek = () => setCurrentDate(addDays(currentDate, -7))
  const handleNextWeek = () => setCurrentDate(addDays(currentDate, 7))
  const handleToday = () => setCurrentDate(getInitialWeek())

  const openNoteEditor = (date: string) => {
    setNoteText(getDayNote(date))
    setEditingNoteDate(date)
  }

  const getBookings = (date: Date, hourId: string) => {
    const dateStr = format(date, "yyyy-MM-dd")
    let filtered = bookings.filter((b) => b.date === dateStr && b.hourId === hourId)

    if (selectedTeacherId !== "all") {
      filtered = filtered.filter((b) => b.teacherId === selectedTeacherId)
    }

    if (selectedHallId !== "all") {
      filtered = filtered.filter((b) => b.hallId === selectedHallId)
    }

    return filtered
  }

  const getTeacherName = (id: string) => teachers.find((t) => t.id === id)?.name || "???"
  const getHallName = (id: string) => {
    if (!id) return "לא נבחר"
    return halls.find((h) => h.id === id)?.name || "???"
  }
  const getGradeName = (id: string) => grades.find((g) => g.id === id)?.name || "???"
  const getGroupLabel = (type: string) => {
    const groupType = GROUP_TYPES.find((g) => g.value === type)
    return groupType?.label || type
  }

  const handleExportToWord = async () => {
    try {
      const borders = {
        top: { style: BorderStyle.SINGLE, size: 1, color: "000000" },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: "000000" },
        left: { style: BorderStyle.SINGLE, size: 1, color: "000000" },
        right: { style: BorderStyle.SINGLE, size: 1, color: "000000" },
      }

      // Create array of all bookings with their time and day info
      const allBookings: Array<{
        hour: (typeof hours)[0]
        day: Date
        dayStr: string
        booking: any
      }> = []

      hours.forEach((hour) => {
        weekDays.forEach((day) => {
          const dateStr = format(day, "yyyy-MM-dd")
          const dayBookings = getBookings(day, hour.id)
          dayBookings.forEach((booking) => {
            allBookings.push({ hour, day, dayStr: dateStr, booking })
          })
        })
      })

      const rows: TableRow[] = [
        // Header row
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ text: "יום", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
            new TableCell({
              children: [new Paragraph({ text: "שעה", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
            new TableCell({
              children: [new Paragraph({ text: "מורה", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
            new TableCell({
              children: [new Paragraph({ text: "כיתה/קבוצה", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
            new TableCell({
              children: [new Paragraph({ text: "מתקן", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
            new TableCell({
              children: [new Paragraph({ text: "תוכן שיעור", alignment: AlignmentType.CENTER })],
              shading: { fill: "4B5563", type: ShadingType.CLEAR },
              borders,
            }),
          ],
        }),
      ]

      // Add a row for each booking
      allBookings.forEach(({ hour, day, dayStr, booking }) => {
        // Get teacher color and convert to hex
        const teacherColor = getTeacherColor(booking.teacherId)
        let cellColor = "FFFFFF"

        // Parse the HSL color from Tailwind
        const hslMatch = teacherColor.match(/(\d+)\s+(\d+)%\s+(\d+)%/)
        if (hslMatch) {
          const h = Number.parseInt(hslMatch[1])
          const s = Number.parseInt(hslMatch[2]) / 100
          const l = Number.parseInt(hslMatch[3]) / 100
          const rgb = hslToRgb(h, s, l)
          cellColor = rgbToHex(rgb[0], rgb[1], rgb[2])
        }

        rows.push(
          new TableRow({
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    text: format(day, "EEEE d/M", { locale: he }),
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                borders,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    text: `${hour.start}-${hour.end}`,
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                borders,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    text: getTeacherName(booking.teacherId),
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                shading: { fill: cellColor, type: ShadingType.CLEAR },
                borders,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    text: `${getGradeName(booking.gradeId)}${booking.groupType ? ` - ${getGroupLabel(booking.groupType)}` : ""}`,
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                shading: { fill: cellColor, type: ShadingType.CLEAR },
                borders,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    text: getHallName(booking.hallId),
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                shading: { fill: cellColor, type: ShadingType.CLEAR },
                borders,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    text: booking.lessonContent || "",
                    alignment: AlignmentType.CENTER,
                  }),
                ],
                shading: { fill: cellColor, type: ShadingType.CLEAR },
                borders,
              }),
            ],
          }),
        )
      })

      const doc = new Document({
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: 720,
                  right: 720,
                  bottom: 720,
                  left: 720,
                },
              },
            },
            children: [
              new Paragraph({
                text: `מערכת שיבוצים - ${format(weekStart, "d MMMM", { locale: he })} עד ${format(addDays(weekStart, 4), "d MMMM yyyy", { locale: he })}`,
                alignment: AlignmentType.CENTER,
                spacing: { after: 300 },
              }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows,
              }),
            ],
          },
        ],
      })

      const blob = await Packer.toBlob(doc)
      saveAs(blob, `מערכת-שיבוצים-${format(weekStart, "yyyy-MM-dd")}.docx`)
      toast({ title: "הקובץ הורד בהצלחה" })
    } catch (error) {
      console.error("Error exporting to Word:", error)
      toast({
        title: "שגיאה בייצוא",
        description: "לא הצלחנו לייצא את הקובץ",
        variant: "destructive",
      })
    }
  }

  const openNoteDialog = (date: string) => {
    setEditingNoteDate(date)
    setNoteText(getDayNote(date))
  }

  const saveNote = async () => {
    if (editingNoteDate) {
      setSavingNote(true)
      try {
        await updateDayNote(editingNoteDate, noteText)
        setEditingNoteDate(null)
        setNoteText("")
      } catch (error) {
        console.error("Failed to save note", error)
        alert("שגיאה בשמירת ההערה")
      } finally {
        setSavingNote(false)
      }
    }
  }

  const handleCellClick = (date: Date, hourId: string) => {
    const dateStr = format(date, "yyyy-MM-dd")
    setSelectedSlot({
      date: dateStr,
      hourId: hourId,
      hourLabel: `${hours.find((h) => h.id === hourId)?.label} (${format(date, "EEEE", { locale: he })})`,
      booking: undefined, // New booking when clicking empty space
    })
  }

  const handleBookingClick = (e: React.MouseEvent, date: Date, hourId: string, booking: any) => {
    e.stopPropagation() // Prevent cell click from also firing
    const dateStr = format(date, "yyyy-MM-dd")
    setSelectedSlot({
      date: dateStr,
      hourId: hourId,
      hourLabel: `${hours.find((h) => h.id === hourId)?.label} (${format(date, "EEEE", { locale: he })})`,
      booking: booking, // Pass existing booking for editing
    })
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4 bg-white p-4 rounded-lg shadow-sm border no-print">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevWeek}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <div className="text-lg font-semibold min-w-[200px] text-center">
            {format(weekStart, "d MMMM", { locale: he })} -{" "}
            {format(addDays(weekStart, 4), "d MMMM yyyy", { locale: he })}
          </div>
          <Button variant="outline" size="icon" onClick={handleNextWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleToday} className="mr-2">
            היום
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Label className="text-sm font-medium whitespace-nowrap">סינון לפי מורה:</Label>
            <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="כל המורים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל המורים</SelectItem>
                {teachers.map((teacher) => (
                  <SelectItem key={teacher.id} value={teacher.id}>
                    {teacher.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Label className="text-sm font-medium whitespace-nowrap">סינון לפי מתקן:</Label>
            <Select value={selectedHallId} onValueChange={setSelectedHallId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="כל המתקנים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל המתקנים</SelectItem>
                {halls.map((hall) => (
                  <SelectItem key={hall.id} value={hall.id}>
                    {hall.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              onClick={async () => {
                const adminCode = prompt("הכנס את הקוד:")
                if (!adminCode) return

                const now = new Date()
                const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))
                const day = israelTime.getDate()
                const month = israelTime.getMonth() + 1
                const year = israelTime.getFullYear()
                const expectedCode = (day * month + year).toString()

                if (adminCode !== expectedCode) {
                  alert("קוד שגוי")
                  return
                }

                if (confirm("האם אתה בטוח שברצונך להעתיק את השיבוצים משבוע שעבר? (ללא שמות אולמות)")) {
                  copyLastWeek(weekStart)
                }
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <Copy className="h-4 w-4" />
              <span className="hidden sm:inline">העתק משבוע שעבר</span>
              <span className="sm:hidden">העתק</span>
            </Button>

            <Button variant="default" onClick={handleExportToWord} className="flex items-center gap-2 w-full sm:w-auto">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">ייצוא ל-Word</span>
              <span className="sm:hidden">ייצוא</span>
            </Button>
          </div>
        </div>
      </div>

      <div id="schedule-print-container" className="bg-white rounded-lg shadow border overflow-hidden">
        <div className="overflow-auto border rounded-lg bg-card relative" style={{ maxHeight: "calc(100vh - 240px)" }}>
          <div id="schedule-table" className="min-w-max">
            <div className="sticky top-0 z-20 bg-card">
              <div className="flex border-b bg-muted/50">
                <div className="w-28 flex-shrink-0 p-2 font-semibold text-right border-l sticky right-0 bg-muted/50 z-30">
                  שעה
                </div>

                {weekDays.map((day) => {
                  const dateStr = format(day, "yyyy-MM-dd")
                  const note = getDayNote(dateStr)
                  return (
                    <div
                      key={dateStr}
                      className="flex-1 min-w-[160px] p-1 font-semibold text-center border-l bg-muted/50"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span className="text-sm font-medium">{format(day, "EEEE", { locale: he })}</span>
                        <button
                          onClick={() => openNoteDialog(dateStr)}
                          className="text-muted-foreground hover:text-primary transition-colors"
                          title={note ? "ערוך הערה" : "הוסף הערה"}
                        >
                          {note ? (
                            <MessageSquare className="h-3.5 w-3.5 text-yellow-500" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <div className="text-[10px] text-muted-foreground">{format(day, "d/M", { locale: he })}</div>
                      {note && (
                        <div className="text-[9px] text-yellow-600 bg-yellow-50 rounded px-1 mt-0.5 truncate max-w-full" title={note}>
                          {note}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {hours.map((hour) => (
              <div key={hour.id} className="flex border-b hover:bg-muted/30 transition-colors">
                <div className="w-28 flex-shrink-0 p-1 font-medium text-right border-l sticky right-0 bg-background z-10">
                  <div className="text-sm font-bold">
                    {hour.start} - {hour.end}
                  </div>
                  <div className="text-[10px] text-muted-foreground">שעה {hour.label}</div>
                </div>

                {weekDays.map((day) => {
                  const dateStr = format(day, "yyyy-MM-dd")
                  const dayBookings = getBookings(day, hour.id)
                  const dayNote = getDayNote(dateStr)

                  return (
                    <div
                      key={`${dateStr}-${hour.id}`}
                      className="flex-1 min-w-[160px] p-1 border-l hover:bg-muted/50 transition-colors relative group"
                    >
                      <div className="space-y-1">
                        {dayBookings.length === 0 ? (
                          <div className="text-xs text-muted-foreground text-center py-2">-</div>
                        ) : (
                          dayBookings.map((booking) => (
                            <div
                              key={booking.id}
                              onClick={(e) => handleBookingClick(e, day, hour.id, booking)}
                              className="text-[10px] p-1.5 rounded border-r-4 break-words cursor-pointer hover:opacity-80 transition-opacity"
                              style={{
                                backgroundColor: getTeacherColor(booking.teacherId),
                                borderRightColor: getTeacherBorderColor(booking.teacherId),
                              }}
                            >
                              <div className="font-semibold text-xs">{getTeacherName(booking.teacherId)}</div>
                              <div className="text-[10px]">
                                {getGradeName(booking.gradeId)}{" "}
                                {booking.groupType ? `- ${getGroupLabel(booking.groupType)}` : ""}
                              </div>
                              <div className="text-[10px] text-muted-foreground">{getHallName(booking.hallId)}</div>
                              {booking.lessonContent && (
                                <div className="text-[10px] mt-0.5 italic text-foreground/70 line-clamp-2">
                                  {booking.lessonContent}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      {dayNote && (
                        <div className="absolute top-0 right-0 w-2 h-2 bg-amber-400 rounded-full" title={dayNote}></div>
                      )}

                      <button
                        className="absolute bottom-1 left-1 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary/80 shadow-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleCellClick(day, hour.id)
                        }}
                        title="הוסף שיבוץ"
                      >
                        <span className="text-lg font-bold leading-none">+</span>
                      </button>

                      <button
                        className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] px-1.5 py-0.5 bg-amber-100 hover:bg-amber-200 rounded"
                        onClick={(e) => {
                          e.stopPropagation()
                          openNoteDialog(dateStr)
                        }}
                        title={dayNote || "הוסף הערה"}
                      >
                        📝
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedSlot && (
        <BookingDialog
          isOpen={!!selectedSlot}
          onClose={() => setSelectedSlot(null)}
          date={selectedSlot.date}
          hourId={selectedSlot.hourId}
          hourLabel={selectedSlot.hourLabel}
          existingBooking={selectedSlot.booking}
        />
      )}

      <Dialog open={!!editingNoteDate} onOpenChange={() => setEditingNoteDate(null)}>
        <DialogContent className="sm:max-w-[425px]" dir="rtl">
          <DialogHeader>
            <DialogTitle>
              הערה ליום {editingNoteDate && format(new Date(editingNoteDate), "EEEE d/M", { locale: he })}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="הכנס הערה ליום זה..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={4}
              className="resize-none"
              disabled={savingNote}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setEditingNoteDate(null)}
              disabled={savingNote}
            >
              ביטול
            </Button>
            <Button
              onClick={async () => {
                if (editingNoteDate) {
                  setSavingNote(true)
                  await updateDayNote(editingNoteDate, noteText)
                  setSavingNote(false)
                  setEditingNoteDate(null)
                }
              }}
              disabled={savingNote}
            >
              {savingNote ? "שומר..." : "שמור"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
