"use client"

import { useState, useEffect } from "react"
import { useData } from "@/components/data-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Trash2, Plus, Clock, Ban } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { HallClosure } from "@/lib/types"

function getAdminCode(): string {
  const now = new Date()
  const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))

  const day = israelTime.getDate()
  const month = israelTime.getMonth() + 1
  const year = israelTime.getFullYear()

  const code = day * month + year
  return code.toString()
}

export default function SettingsPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [showAuthDialog, setShowAuthDialog] = useState(true)
  const [adminCodeInput, setAdminCodeInput] = useState("")
  const [authError, setAuthError] = useState("")

  const verifyAdminCode = (): boolean => {
    const code = window.prompt("הכנס את הקוד")
    const correctCode = getAdminCode()

    if (code === correctCode) {
      return true
    } else {
      alert("קוד שגוי")
      return false
    }
  }

  useEffect(() => {
    const checkAuth = () => {
      const authKey = `settings_auth_${new Date().toDateString()}`
      const isAuth = sessionStorage.getItem(authKey) === "true"
      if (isAuth) {
        setIsAuthenticated(true)
        setShowAuthDialog(false)
      }
    }

    checkAuth()

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        const authKey = `settings_auth_${new Date().toDateString()}`
        sessionStorage.removeItem(authKey)
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [])

  const handleAdminCodeSubmit = () => {
    const correctCode = getAdminCode()

    if (adminCodeInput === correctCode) {
      const authKey = `settings_auth_${new Date().toDateString()}`
      sessionStorage.setItem(authKey, "true")
      setIsAuthenticated(true)
      setShowAuthDialog(false)
      setAuthError("")
    } else {
      setAuthError("קוד שגוי")
    }
  }

  const {
    teachers,
    addTeacher,
    removeTeacher,
    halls,
    addHall,
    removeHall,
    grades,
    addGrade,
    removeGrade,
    hours,
    addHour,
    removeHour,
    hallClosures,
    addHallClosure,
    removeHallClosure,
  } = useData()

  const [newTeacher, setNewTeacher] = useState("")
  const [newHall, setNewHall] = useState("")
  const [newGrade, setNewGrade] = useState("")
  const [newHour, setNewHour] = useState({ start: "", end: "", label: "" })

  const [showClosureDialog, setShowClosureDialog] = useState(false)
  const [closureForm, setClosureForm] = useState({
    hallId: "",
    closureType: "weekly" as "weekly" | "oneTime",
    dayOfWeek: "",
    specificDate: "",
    startTime: "",
    endTime: "",
    reason: "",
    isAllDay: true,
  })

  const handleAddClosure = () => {
    if (!closureForm.hallId) return
    if (closureForm.closureType === "weekly" && !closureForm.dayOfWeek) return
    if (closureForm.closureType === "oneTime" && !closureForm.specificDate) return

    const closure: Omit<HallClosure, "id"> = {
      hallId: closureForm.hallId,
      closureType: closureForm.closureType,
      reason: closureForm.reason || undefined,
    }

    if (closureForm.closureType === "weekly") {
      closure.dayOfWeek = Number.parseInt(closureForm.dayOfWeek)
    } else {
      closure.specificDate = closureForm.specificDate
    }

    if (!closureForm.isAllDay && closureForm.startTime && closureForm.endTime) {
      closure.startTime = closureForm.startTime
      closure.endTime = closureForm.endTime
    }

    addHallClosure(closure)
    setShowClosureDialog(false)
    setClosureForm({
      hallId: "",
      closureType: "weekly",
      dayOfWeek: "",
      specificDate: "",
      startTime: "",
      endTime: "",
      reason: "",
      isAllDay: true,
    })
  }

  const formatClosure = (closure: HallClosure) => {
    const hall = halls.find((h) => h.id === closure.hallId)
    const hallName = hall?.name || "מתקן לא ידוע"

    const days = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"]

    let timeInfo = ""
    if (closure.closureType === "weekly") {
      const dayName = days[closure.dayOfWeek || 0]
      timeInfo = `כל יום ${dayName}`
    } else {
      const date = new Date(closure.specificDate || "")
      timeInfo = date.toLocaleDateString("he-IL")
    }

    if (closure.startTime && closure.endTime) {
      timeInfo += ` (${closure.startTime}-${closure.endTime})`
    } else {
      timeInfo += " (כל היום)"
    }

    return `${hallName} - ${timeInfo}${closure.reason ? ` - ${closure.reason}` : ""}`
  }

  const handleRemoveTeacher = (id: string) => {
    if (verifyAdminCode()) {
      removeTeacher(id)
    }
  }

  const handleRemoveHall = (id: string) => {
    if (verifyAdminCode()) {
      removeHall(id)
    }
  }

  const handleRemoveGrade = (id: string) => {
    if (verifyAdminCode()) {
      removeGrade(id)
    }
  }

  const handleRemoveHour = (id: string) => {
    if (verifyAdminCode()) {
      removeHour(id)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-center">כניסה לעמוד הגדרות</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="adminCode">הכנס את הקוד</Label>
              <Input
                id="adminCode"
                type="text"
                value={adminCodeInput}
                onChange={(e) => setAdminCodeInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleAdminCodeSubmit()}
                placeholder="הקלד קוד מנהל"
                className="text-center text-lg"
              />
            </div>
            {authError && <p className="text-red-500 text-center text-sm">{authError}</p>}
            <Button onClick={handleAdminCodeSubmit} className="w-full">
              כניסה
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-gray-900">הגדרות מערכת</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Teachers */}
        <Card>
          <CardHeader>
            <CardTitle>מורים</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="שם המורה..."
                value={newTeacher}
                onChange={(e) => setNewTeacher(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newTeacher) {
                    addTeacher(newTeacher)
                    setNewTeacher("")
                  }
                }}
              />
              <Button
                onClick={() => {
                  if (newTeacher) {
                    addTeacher(newTeacher)
                    setNewTeacher("")
                  }
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {teachers.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                  <span>{t.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveTeacher(t.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    title="נדרש קוד מנהל למחיקה"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {teachers.length === 0 && <p className="text-sm text-gray-500 text-center py-4">אין מורים ברשימה</p>}
            </div>
          </CardContent>
        </Card>

        {/* Halls */}
        <Card>
          <CardHeader>
            <CardTitle>מתקנים</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="שם המתקן..."
                value={newHall}
                onChange={(e) => setNewHall(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newHall) {
                    addHall(newHall)
                    setNewHall("")
                  }
                }}
              />
              <Button
                onClick={() => {
                  if (newHall) {
                    addHall(newHall)
                    setNewHall("")
                  }
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {halls.map((h) => (
                <div key={h.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                  <span>{h.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveHall(h.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    title="נדרש קוד מנהל למחיקה"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {halls.length === 0 && <p className="text-sm text-gray-500 text-center py-4">אין מתקנים ברשימה</p>}
            </div>
          </CardContent>
        </Card>

        {/* Grades */}
        <Card>
          <CardHeader>
            <CardTitle>כיתות</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="שם הכיתה (לדוגמה: ז-1)..."
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newGrade) {
                    addGrade(newGrade)
                    setNewGrade("")
                  }
                }}
              />
              <Button
                onClick={() => {
                  if (newGrade) {
                    addGrade(newGrade)
                    setNewGrade("")
                  }
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {grades.map((g) => (
                <div key={g.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                  <span>{g.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveGrade(g.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    title="נדרש קוד מנהל למחיקה"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {grades.length === 0 && <p className="text-sm text-gray-500 text-center py-4">אין כיתות ברשימה</p>}
            </div>
          </CardContent>
        </Card>

        {/* Hours */}
        <Card>
          <CardHeader>
            <CardTitle>שעות שיעורים</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="שם (שיעור 1)"
                value={newHour.label}
                onChange={(e) => setNewHour({ ...newHour, label: e.target.value })}
              />
              <Input
                type="time"
                value={newHour.start}
                onChange={(e) => setNewHour({ ...newHour, start: e.target.value })}
              />
              <Input
                type="time"
                value={newHour.end}
                onChange={(e) => setNewHour({ ...newHour, end: e.target.value })}
              />
            </div>
            <Button
              className="w-full"
              onClick={() => {
                if (newHour.label && newHour.start && newHour.end) {
                  addHour(newHour.start, newHour.end, newHour.label)
                  setNewHour({ start: "", end: "", label: "" })
                }
              }}
            >
              <Plus className="h-4 w-4 ml-2" />
              הוסף שעה
            </Button>

            <div className="space-y-2 max-h-[300px] overflow-y-auto mt-4">
              {hours
                .sort((a, b) => {
                  if (!a.start || !b.start) return 0
                  return a.start.localeCompare(b.start)
                })
                .map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <span className="font-medium">{h.label}</span>
                      <span className="text-sm text-gray-500">
                        ({h.start} - {h.end})
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveHour(h.id)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      title="נדרש קוד מנהל למחיקה"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              {hours.length === 0 && <p className="text-sm text-gray-500 text-center py-4">אין שעות מוגדרות</p>}
            </div>
          </CardContent>
        </Card>

        {/* Hall Closures */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5" />
              סגירת מתקנים
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={() => setShowClosureDialog(true)} className="w-full">
              <Plus className="h-4 w-4 ml-2" />
              הוסף סגירה
            </Button>

            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {hallClosures.map((closure) => (
                <div
                  key={closure.id}
                  className="flex items-center justify-between p-3 bg-red-50 rounded border border-red-200"
                >
                  <span className="text-sm">{formatClosure(closure)}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeHallClosure(closure.id)}
                    className="text-red-600 hover:text-red-800 hover:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {hallClosures.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">אין סגירות מוגדרות</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showClosureDialog} onOpenChange={setShowClosureDialog}>
        <DialogContent className="sm:max-w-[500px]" dir="rtl">
          <DialogHeader>
            <DialogTitle>הוסף סגירת מתקן</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>מתקן</Label>
              <Select value={closureForm.hallId} onValueChange={(v) => setClosureForm({ ...closureForm, hallId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר מתקן" />
                </SelectTrigger>
                <SelectContent>
                  {halls.map((h) => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>סוג סגירה</Label>
              <Select
                value={closureForm.closureType}
                onValueChange={(v) => setClosureForm({ ...closureForm, closureType: v as "weekly" | "oneTime" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">סגירה שבועית קבועה</SelectItem>
                  <SelectItem value="oneTime">סגירה חד פעמית</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {closureForm.closureType === "weekly" ? (
              <div className="grid gap-2">
                <Label>יום בשבוע</Label>
                <Select
                  value={closureForm.dayOfWeek}
                  onValueChange={(v) => setClosureForm({ ...closureForm, dayOfWeek: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר יום" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">ראשון</SelectItem>
                    <SelectItem value="1">שני</SelectItem>
                    <SelectItem value="2">שלישי</SelectItem>
                    <SelectItem value="3">רביעי</SelectItem>
                    <SelectItem value="4">חמישי</SelectItem>
                    <SelectItem value="5">שישי</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="grid gap-2">
                <Label>תאריך</Label>
                <Input
                  type="date"
                  value={closureForm.specificDate}
                  onChange={(e) => setClosureForm({ ...closureForm, specificDate: e.target.value })}
                />
              </div>
            )}

            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={closureForm.isAllDay}
                  onChange={(e) => setClosureForm({ ...closureForm, isAllDay: e.target.checked })}
                  className="h-4 w-4"
                />
                כל היום
              </Label>
            </div>

            {!closureForm.isAllDay && (
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>שעות התחלה</Label>
                  <Input
                    type="time"
                    value={closureForm.startTime}
                    onChange={(e) => setClosureForm({ ...closureForm, startTime: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>שעות סיום</Label>
                  <Input
                    type="time"
                    value={closureForm.endTime}
                    onChange={(e) => setClosureForm({ ...closureForm, endTime: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-2">
              <Label>סיבה (אופציונלי)</Label>
              <Textarea
                placeholder="למשל: שיפוצים, אירוע מיוחד..."
                value={closureForm.reason}
                onChange={(e) => setClosureForm({ ...closureForm, reason: e.target.value })}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClosureDialog(false)}>
              ביטול
            </Button>
            <Button
              onClick={handleAddClosure}
              disabled={
                !closureForm.hallId ||
                (closureForm.closureType === "weekly" && !closureForm.dayOfWeek) ||
                (closureForm.closureType === "oneTime" && !closureForm.specificDate)
              }
            >
              הוסף סגירה
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
