"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useData } from "@/components/data-provider"
import { type Booking, GROUP_TYPES } from "@/lib/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Ban } from "lucide-react"

interface BookingDialogProps {
  isOpen: boolean
  onClose: () => void
  date: string
  hourId: string
  hourLabel: string
  existingBooking?: Booking
}

function needsAdminCode(bookingDate: string): boolean {
  const now = new Date()
  const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))

  const dayOfWeek = israelTime.getDay() // 0 = Sunday, 5 = Friday
  const hour = israelTime.getHours()

  // Only require admin code for hall changes after Friday 12:00
  if (dayOfWeek === 5 && hour >= 12) {
    return true
  }

  if (dayOfWeek === 6) {
    return true
  }

  return false
}

function getAdminCode(): string {
  const now = new Date()
  const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))

  const day = israelTime.getDate()
  const month = israelTime.getMonth() + 1 // 0-indexed, so add 1
  const year = israelTime.getFullYear()

  const code = day * month + year
  return code.toString()
}

export function BookingDialog({ isOpen, onClose, date, hourId, hourLabel, existingBooking }: BookingDialogProps) {
  const { teachers, halls, grades, addBooking, updateBooking, removeBooking, hours, isHallAvailable, getClosedHalls } =
    useData()

  const [teacherId, setTeacherId] = useState("")
  const [hallId, setHallId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [groupType, setGroupType] = useState<string>("mixed")
  const [lessonContent, setLessonContent] = useState("")
  const [requiresAdminCode, setRequiresAdminCode] = useState(false)
  const [showAdminPrompt, setShowAdminPrompt] = useState(false)
  const [adminCode, setAdminCode] = useState("")
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false)
  const [adminError, setAdminError] = useState("")
  const [originalHallId, setOriginalHallId] = useState("")

  useEffect(() => {
    if (isOpen) {
      if (existingBooking) {
        setTeacherId(existingBooking.teacherId)
        setHallId(existingBooking.hallId)
        setGradeId(existingBooking.gradeId)
        setGroupType(existingBooking.groupType)
        setLessonContent(existingBooking.lessonContent || "")
        setOriginalHallId(existingBooking.hallId)
      } else {
        setTeacherId("")
        setHallId("")
        setGradeId("")
        setGroupType("mixed")
        setLessonContent("")
        setOriginalHallId("")
      }

      setRequiresAdminCode(needsAdminCode(date))
      setIsAdminAuthenticated(false)
      setAdminCode("")
      setAdminError("")
      setShowAdminPrompt(false)
    }
  }, [isOpen, existingBooking, date])

  const handleHallChange = (newHallId: string) => {
    if (requiresAdminCode && !isAdminAuthenticated && originalHallId !== newHallId) {
      setShowAdminPrompt(true)
      setAdminError("")
    } else {
      setHallId(newHallId)
    }
  }

  const handleAdminCodeSubmit = () => {
    const correctCode = getAdminCode()

    if (adminCode === correctCode) {
      setIsAdminAuthenticated(true)
      setShowAdminPrompt(false)
      setAdminError("")
      // Now apply the hall change
      const pendingHallId = document.querySelector<HTMLInputElement>("[data-pending-hall]")?.dataset.pendingHall
      if (pendingHallId) {
        setHallId(pendingHallId)
      }
    } else {
      setAdminError("קוד מנהל שגוי")
    }
  }

  const handleSave = () => {
    if (!teacherId || !gradeId) return

    const bookingData = {
      date,
      hourId,
      teacherId,
      hallId: hallId || "",
      gradeId,
      groupType: groupType as any,
      lessonContent,
    }

    if (existingBooking) {
      updateBooking({ ...bookingData, id: existingBooking.id })
    } else {
      addBooking(bookingData)
    }
    onClose()
  }

  const handleDelete = () => {
    if (existingBooking) {
      const correctCode = getAdminCode()
      const userCode = prompt("נדרש קוד מנהל למחיקת שיבוץ:\n\nהכנס את הקוד")

      if (userCode === correctCode) {
        removeBooking(existingBooking.id)
        onClose()
      } else {
        alert("קוד שגוי - המחיקה בוטלה")
      }
    }
  }

  const currentHour = hours.find((h) => h.id === hourId)
  const availableHalls = halls.filter((hall) => {
    if (!currentHour) return true
    return isHallAvailable(hall.id, date, currentHour.start, currentHour.end)
  })

  const closedHalls = currentHour ? getClosedHalls(date, currentHour.start, currentHour.end) : []

  if (showAdminPrompt) {
    return (
      <Dialog open={isOpen} onOpenChange={() => setShowAdminPrompt(false)}>
        <DialogContent className="sm:max-w-[400px]" dir="rtl">
          <DialogHeader>
            <DialogTitle>נדרש קוד מנהל</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>שינוי אולם לאחר יום שישי בשעה 12:00 דורש קוד מנהל</AlertDescription>
            </Alert>
            <div className="grid gap-2">
              <Label>הכנס קוד מנהל</Label>
              <Input
                type="password"
                placeholder="הכנס קוד"
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAdminCodeSubmit()}
              />
              {adminError && <p className="text-sm text-red-600">{adminError}</p>}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowAdminPrompt(false)}>
              ביטול
            </Button>
            <Button onClick={handleAdminCodeSubmit}>אמת קוד</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>
            {existingBooking ? "עריכת שיבוץ" : "שיבוץ חדש"} - {hourLabel}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label>מורה</Label>
            <Select value={teacherId} onValueChange={setTeacherId}>
              <SelectTrigger>
                <SelectValue placeholder="בחר מורה" />
              </SelectTrigger>
              <SelectContent>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>
              אולם
              {requiresAdminCode && !isAdminAuthenticated && (
                <span className="text-xs text-orange-600 mr-2">(נדרש קוד מנהל לשינוי)</span>
              )}
              {availableHalls.length < halls.length && (
                <span className="text-xs text-red-600 mr-2">(חלק מהאולמות סגורים)</span>
              )}
            </Label>
            <Select
              value={hallId}
              onValueChange={handleHallChange}
              disabled={requiresAdminCode && !isAdminAuthenticated && !!originalHallId}
            >
              <SelectTrigger>
                <SelectValue placeholder="בחר אולם" />
              </SelectTrigger>
              <SelectContent>
                {availableHalls.map((h) => (
                  <SelectItem key={h.id} value={h.id} data-pending-hall={h.id}>
                    {h.name}
                  </SelectItem>
                ))}
                {availableHalls.length === 0 && (
                  <div className="p-2 text-center text-sm text-red-600">אין אולמות זמינים בשעה זו</div>
                )}
              </SelectContent>
            </Select>
            {closedHalls.length > 0 && (
              <Alert variant="destructive" className="py-2">
                <Ban className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  <span className="font-semibold">אולמות סגורים:</span> {closedHalls.map((h) => h.name).join(", ")}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="grid gap-2">
            <Label>כיתה</Label>
            <Select value={gradeId} onValueChange={setGradeId}>
              <SelectTrigger>
                <SelectValue placeholder="בחר כיתה" />
              </SelectTrigger>
              <SelectContent>
                {grades.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>סוג קבוצה</Label>
            <Select value={groupType} onValueChange={setGroupType}>
              <SelectTrigger>
                <SelectValue placeholder="בחר סוג" />
              </SelectTrigger>
              <SelectContent>
                {GROUP_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>תוכן השיעור</Label>
            <Textarea
              placeholder="הכנס תוכן השיעור (אופציונלי)"
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          {existingBooking && (
            <Button variant="destructive" onClick={handleDelete}>
              מחק שיבוץ
            </Button>
          )}
          <Button onClick={handleSave} disabled={!teacherId || !gradeId}>
            שמור
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
