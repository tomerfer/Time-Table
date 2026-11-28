"use client"

import { useEffect, useMemo, useState } from "react"
import { format } from "date-fns"
import { he } from "date-fns/locale"
import { AlertTriangle, Ban, CalendarPlus, Check, Info, KeyRound, Lock, Pencil, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useData } from "@/components/data-provider"
import { type Booking, type GroupType, GROUP_TYPES } from "@/lib/types"
import { adminCodeForToday, hallChangesLocked, hallStatus, parseISODate, timeRange } from "@/lib/schedule"
import { cn } from "@/lib/utils"

const LAST_TEACHER_KEY = "timetable.lastTeacher"

type Props = {
  open: boolean
  onClose: () => void
  date: string
  hourId: string
  existingBooking?: Booking
  defaultTeacherId?: string
}

export function BookingDialog({ open, onClose, date, hourId, existingBooking, defaultTeacherId }: Props) {
  const { teachers, halls, grades, hours, bookings, hallClosures, addBooking, updateBooking, removeBooking } = useData()
  const hour = hours.find((h) => h.id === hourId)

  const [teacherId, setTeacherId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [groupType, setGroupType] = useState<GroupType>("mixed")
  const [hallId, setHallId] = useState("")
  const [lessonContent, setLessonContent] = useState("")
  const [triedSave, setTriedSave] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [locked, setLocked] = useState(false)
  const [code, setCode] = useState("")
  const [codeError, setCodeError] = useState("")

  useEffect(() => {
    if (!open) return
    let remembered = ""
    try {
      remembered = localStorage.getItem(LAST_TEACHER_KEY) || ""
    } catch {}
    const fallbackTeacher = [defaultTeacherId, remembered].find((id) => id && teachers.some((t) => t.id === id)) ?? ""

    setTeacherId(existingBooking?.teacherId ?? fallbackTeacher)
    setGradeId(existingBooking?.gradeId ?? "")
    setGroupType(existingBooking?.groupType ?? "mixed")
    setHallId(existingBooking?.hallId ?? "")
    setLessonContent(existingBooking?.lessonContent ?? "")
    setTriedSave(false)
    setSaving(false)
    setLocked(hallChangesLocked())
    setCode("")
    setCodeError("")
  }, [open, existingBooking, defaultTeacherId, teachers])

  const hallOptions = useMemo(
    () =>
      halls.map((hall) => ({
        hall,
        status: hallStatus(hall, date, hour, bookings, hallClosures, existingBooking?.id),
      })),
    [halls, date, hour, bookings, hallClosures, existingBooking?.id],
  )

  const selectedStatus = hallOptions.find((o) => o.hall.id === hallId)?.status.kind
  // Moving into a hall that already has two groups is blocked (keeping an old over-full booking as it is is allowed).
  const hallBlocked = selectedStatus === "full" && hallId !== existingBooking?.hallId

  const teacherName = (id: string) => teachers.find((t) => t.id === id)?.name ?? "מורה אחר"
  const teacherClash = teacherId
    ? bookings.find((b) => b.date === date && b.hourId === hourId && b.teacherId === teacherId && b.id !== existingBooking?.id)
    : undefined

  const unlock = () => {
    if (code.trim() === adminCodeForToday()) {
      setLocked(false)
      setCodeError("")
    } else {
      setCodeError("הקוד שגוי")
    }
  }

  const save = async () => {
    setTriedSave(true)
    if (!teacherId || !gradeId || hallBlocked) return
    setSaving(true)
    const data = { date, hourId, teacherId, gradeId, groupType, hallId, lessonContent: lessonContent.trim() }
    try {
      if (existingBooking) await updateBooking({ ...data, id: existingBooking.id })
      else await addBooking(data)
      try {
        localStorage.setItem(LAST_TEACHER_KEY, teacherId)
      } catch {}
      onClose()
    } catch {
      setSaving(false)
    }
  }

  const when = `${format(parseISODate(date), "EEEE, d בMMMM", { locale: he })} · שיעור ${hour?.label ?? ""}${
    hour ? ` · ${timeRange(hour.start, hour.end)}` : ""
  }`

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent dir="rtl" showCloseButton={false} className="max-h-[92dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg">
          <DialogHeader className="sticky top-0 z-10 flex-row items-center gap-3 border-b border-border/60 bg-background/95 px-5 py-4 text-start backdrop-blur sm:px-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand text-white shadow-[0_8px_18px_-8px_var(--brand-glow)]">
              {existingBooking ? <Pencil className="size-5" /> : <CalendarPlus className="size-5" />}
            </span>
            <div className="min-w-0 text-start">
              <DialogTitle className="text-xl font-extrabold">{existingBooking ? "עריכת שיבוץ" : "שיבוץ חדש"}</DialogTitle>
              <DialogDescription className="mt-0.5 text-sm">{when}</DialogDescription>
            </div>
          </DialogHeader>

          <div className="grid gap-5 px-5 py-5 sm:px-6">
            {/* Teacher + grade */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="מורה" error={triedSave && !teacherId ? "יש לבחור מורה" : undefined}>
                <Select value={teacherId} onValueChange={setTeacherId} dir="rtl">
                  <SelectTrigger className="h-12 w-full rounded-xl" aria-invalid={triedSave && !teacherId}>
                    <SelectValue placeholder="בחרו מורה" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="כיתה" error={triedSave && !gradeId ? "יש לבחור כיתה" : undefined}>
                <Select value={gradeId} onValueChange={setGradeId} dir="rtl">
                  <SelectTrigger className="h-12 w-full rounded-xl" aria-invalid={triedSave && !gradeId}>
                    <SelectValue placeholder="בחרו כיתה" />
                  </SelectTrigger>
                  <SelectContent>
                    {grades.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            {teacherClash && (
              <Notice tone="warning">
                ל{teacherName(teacherId)} כבר יש שיבוץ בשעה הזו. אפשר לשמור בכל זאת.
              </Notice>
            )}

            {/* Group type */}
            <Field label="קבוצה">
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1" role="radiogroup" aria-label="קבוצה">
                {GROUP_TYPES.map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    role="radio"
                    aria-checked={groupType === g.value}
                    onClick={() => setGroupType(g.value)}
                    className={cn(
                      "h-10 rounded-xl text-sm font-semibold transition",
                      groupType === g.value ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </Field>

            {/* Hall */}
            <Field
              label="מתקן"
              hint={hallId ? undefined : "אפשר לשמור עכשיו ולבחור מתקן אחר כך"}
              action={
                hallId && !locked ? (
                  <button type="button" onClick={() => setHallId("")} className="text-xs text-muted-foreground underline-offset-2 hover:underline">
                    בלי מתקן
                  </button>
                ) : undefined
              }
            >
              {locked && (
                <div className="mb-2 space-y-2 rounded-xl border bg-muted/60 p-3">
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Lock className="size-4 shrink-0" />
                    מיום שישי ב-12:00 בחירת מתקן דורשת קוד מנהל.
                  </p>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      unlock()
                    }}
                  >
                    <Input
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="קוד מנהל"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value)
                        setCodeError("")
                      }}
                      aria-invalid={!!codeError}
                      className="h-10 bg-card"
                    />
                    <Button type="submit" variant="secondary" className="h-10" disabled={!code}>
                      <KeyRound />
                      פתיחה
                    </Button>
                  </form>
                  {codeError && <p className="text-sm text-destructive">{codeError}</p>}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="מתקן">
                {hallOptions.map(({ hall, status }) => {
                  const selected = hallId === hall.id
                  const closed = status.kind === "closed"
                  const full = status.kind === "full"
                  const disabled = locked || ((closed || full) && !selected)
                  return (
                    <button
                      key={hall.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => setHallId(hall.id)}
                      className={cn(
                        "relative flex min-h-[64px] flex-col items-start justify-center rounded-2xl border-2 px-3.5 py-2 text-start transition duration-200",
                        selected ? "border-primary bg-accent shadow-[0_8px_20px_-12px_var(--brand-glow)]" : "border-border/70 bg-card hover:border-primary/40 hover:shadow-soft",
                        disabled && !selected && "cursor-not-allowed opacity-55 hover:border-border",
                        (closed || full) && "bg-muted",
                      )}
                    >
                      <span className="pe-5 text-sm font-semibold leading-tight">{hall.name}</span>
                      <span
                        className={cn(
                          "mt-0.5 flex items-center gap-1 text-xs",
                          status.kind === "free" && "text-success",
                          status.kind === "shared" && "text-accent-foreground",
                          (status.kind === "closed" || status.kind === "full") && "text-destructive",
                        )}
                      >
                        {status.kind === "free" && "פנוי"}
                        {status.kind === "shared" && (
                          <>
                            <Users className="size-3 shrink-0" />
                            <span className="truncate">משותף · {status.bookings.map((b) => teacherName(b.teacherId)).join(", ")}</span>
                          </>
                        )}
                        {status.kind === "full" && (
                          <>
                            <Ban className="size-3 shrink-0" />
                            <span className="truncate">מלא · 2 קבוצות</span>
                          </>
                        )}
                        {status.kind === "closed" && (
                          <>
                            <Ban className="size-3" />
                            סגור{status.closure.reason ? ` · ${status.closure.reason}` : ""}
                          </>
                        )}
                      </span>
                      {selected && (
                        <span className="absolute top-2 end-2 rounded-full bg-brand p-0.5 text-white">
                          <Check className="size-3" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {selectedStatus === "shared" && (
                <Notice tone="info" className="mt-2">
                  המתקן יהיה משותף לשתי קבוצות בשעה הזו. זה המקסימום, קבוצה שלישית לא תוכל להשתבץ.
                </Notice>
              )}
              {selectedStatus === "full" && (
                <Notice tone="danger" className="mt-2">
                  כבר יש 2 קבוצות במתקן הזה בשעה הזו. בחרו מתקן אחר.
                </Notice>
              )}
              {hallOptions.find((o) => o.hall.id === hallId)?.status.kind === "closed" && (
                <Notice tone="danger" className="mt-2">
                  המתקן סגור בשעה הזו. בחרו מתקן אחר.
                </Notice>
              )}
            </Field>

            <Field label="תוכן השיעור" hint="לא חובה">
              <Textarea
                placeholder="למשל: כדורעף – הגשות, מבחן כושר…"
                value={lessonContent}
                onChange={(e) => setLessonContent(e.target.value)}
                rows={2}
                maxLength={300}
                className="resize-none rounded-xl text-base"
              />
            </Field>
          </div>

          <DialogFooter className="sticky bottom-0 flex-row items-center gap-2 border-t border-border/60 bg-background/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:justify-between sm:px-6 sm:py-4">
            {existingBooking ? (
              <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 />
                <span className="hidden sm:inline">מחיקה</span>
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-1 gap-2 sm:flex-none">
              <Button variant="outline" size="lg" onClick={onClose} className="flex-1 sm:flex-none" disabled={saving}>
                ביטול
              </Button>
              <Button size="lg" onClick={save} className="flex-1 sm:min-w-36 sm:flex-none" disabled={saving || hallBlocked}>
                {saving ? "שומר…" : existingBooking ? "שמירת שינויים" : "שיבוץ"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {existingBooking && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="מחיקת השיבוץ"
          description={`השיבוץ של ${teacherName(existingBooking.teacherId)} ב${when} יימחק לכל הצוות.`}
          confirmLabel="מחיקה"
          destructive
          requireCode
          onConfirm={async () => {
            await removeBooking(existingBooking.id)
            onClose()
          }}
        />
      )}
    </>
  )
}

function Field({
  label,
  hint,
  error,
  action,
  children,
}: {
  label: string
  hint?: string
  error?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-sm font-semibold">
          {label}
          {hint && <span className="ms-2 text-xs font-normal text-muted-foreground">{hint}</span>}
        </Label>
        {action}
      </div>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

function Notice({ tone, className, children }: { tone: "warning" | "danger" | "info"; className?: string; children: React.ReactNode }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
        tone === "warning" && "bg-warning-soft text-warning-foreground",
        tone === "danger" && "bg-destructive/10 text-destructive",
        tone === "info" && "bg-accent text-accent-foreground",
        className,
      )}
    >
      {tone === "info" ? <Info className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
      <span>{children}</span>
    </p>
  )
}
