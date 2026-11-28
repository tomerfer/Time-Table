"use client"

import Image from "next/image"
import { useEffect, useMemo, useState } from "react"
import { Ban, Building2, Check, Clock, GraduationCap, KeyRound, Pencil, Plus, Search, SlidersHorizontal, Trash2, Users, X } from "lucide-react"
import { Avatar } from "@/components/booking-card"
import { useData, type NamedKind } from "@/components/data-provider"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { HallClosure, LessonHour } from "@/lib/types"
import { DAY_NAMES, adminCodeForToday, describeClosure, israelNow, teacherColors, timeRange, toISODate } from "@/lib/schedule"
import { cn } from "@/lib/utils"

const authKey = () => `settings_auth_${toISODate(israelNow())}`

export default function SettingsPage() {
  const [authed, setAuthed] = useState<boolean | null>(null)

  useEffect(() => {
    try {
      setAuthed(sessionStorage.getItem(authKey()) === "true")
    } catch {
      setAuthed(false)
    }
  }, [])

  if (authed === null) return null
  if (!authed)
    return (
      <AuthGate
        onSuccess={() => {
          try {
            sessionStorage.setItem(authKey(), "true")
          } catch {}
          setAuthed(true)
        }}
      />
    )
  return <SettingsContent />
}

function AuthGate({ onSuccess }: { onSuccess: () => void }) {
  const [code, setCode] = useState("")
  const [error, setError] = useState("")

  return (
    <div className="mx-auto mt-6 max-w-sm rounded-[28px] border border-border/70 bg-card p-7 text-center shadow-lift sm:mt-14">
      <div className="mx-auto mb-4 w-fit">
        <Image src="/logo-or.png" alt="תיכון אור" width={112} height={112} className="size-28 object-contain" priority />
      </div>
      <h1 className="text-2xl font-extrabold">כניסה להגדרות</h1>
      <p className="mt-1 text-sm text-muted-foreground">ההגדרות פתוחות לרכזת בלבד. הזינו את קוד המנהל של היום.</p>
      <form
        className="mt-5 grid gap-3 text-start"
        onSubmit={(e) => {
          e.preventDefault()
          if (code.trim() === adminCodeForToday()) onSuccess()
          else setError("הקוד שגוי. נסו שוב.")
        }}
      >
        <Label htmlFor="settings-code" className="sr-only">
          קוד מנהל
        </Label>
        <Input
          id="settings-code"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="קוד מנהל"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            setError("")
          }}
          aria-invalid={!!error}
          className="h-13 rounded-xl text-center text-lg tracking-widest placeholder:tracking-normal"
        />
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" disabled={!code}>
          <KeyRound />
          כניסה
        </Button>
      </form>
    </div>
  )
}

function SettingsContent() {
  const { teachers, halls, grades, hours, hallClosures } = useData()

  const tabs = [
    { value: "teachers", label: "מורים", icon: Users, count: teachers.length },
    { value: "halls", label: "מתקנים", icon: Building2, count: halls.length },
    { value: "grades", label: "כיתות", icon: GraduationCap, count: grades.length },
    { value: "hours", label: "שעות", icon: Clock, count: hours.length },
    { value: "closures", label: "סגירות", icon: Ban, count: hallClosures.length },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="relative overflow-hidden rounded-[28px] bg-ink-hero p-5 text-white shadow-lift sm:p-6">
        <div className="relative flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/15">
            <SlidersHorizontal className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">הגדרות</h1>
            <p className="text-sm text-white/65">מה שמשתנה כאן משתנה לכל הצוות מיד.</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="teachers" dir="rtl" className="gap-4">
        <TabsList className="grid h-auto w-full grid-cols-5 rounded-[20px] border border-border/70 bg-card p-1.5 shadow-soft">
          {tabs.map(({ value, label, icon: Icon, count }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-auto flex-col gap-0.5 rounded-2xl px-1 py-2 text-xs font-semibold text-muted-foreground data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:shadow-[0_8px_18px_-8px_var(--brand-glow)] sm:h-11 sm:flex-row sm:gap-1.5 sm:py-1 sm:text-sm"
            >
              <Icon />
              {label}
              <span className="hidden rounded-full bg-current/15 px-1.5 text-xs tabular-nums sm:inline">{count}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="teachers">
          <NamedList kind="teachers" noun="מורה" placeholder="שם המורה החדש" />
        </TabsContent>
        <TabsContent value="halls">
          <NamedList kind="halls" noun="מתקן" placeholder="שם המתקן החדש (למשל: אולם גדול)" />
        </TabsContent>
        <TabsContent value="grades">
          <NamedList kind="grades" noun="כיתה" placeholder="שם הכיתה החדשה (למשל: י'2)" />
        </TabsContent>
        <TabsContent value="hours">
          <HoursEditor />
        </TabsContent>
        <TabsContent value="closures">
          <ClosuresEditor />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------------- Teachers / halls / grades ----------------

function NamedList({ kind, noun, placeholder }: { kind: NamedKind; noun: string; placeholder: string }) {
  const data = useData()
  const items = data[kind]
  const [newName, setNewName] = useState("")
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null)

  const key = kind === "teachers" ? "teacherId" : kind === "halls" ? "hallId" : "gradeId"
  const colorOf = useMemo(() => teacherColors(data.teachers), [data.teachers])
  const today = toISODate(israelNow())
  const futureUse = (id: string) => data.bookings.filter((b) => b[key] === id && b.date >= today).length

  const exists = (name: string, exceptId?: string) =>
    items.some((i) => i.name.trim() === name.trim() && i.id !== exceptId)

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.name.localeCompare(b.name, "he")).filter((i) => i.name.includes(query.trim())),
    [items, query],
  )

  const add = () => {
    const name = newName.trim()
    if (!name || exists(name)) return
    data.addNamed(kind, name)
    setNewName("")
  }

  const saveEdit = () => {
    if (!editing) return
    const name = editing.name.trim()
    const original = items.find((i) => i.id === editing.id)?.name
    if (name && name !== original && !exists(name, editing.id)) data.renameNamed(kind, editing.id, name)
    setEditing(null)
  }

  const duplicate = newName.trim() !== "" && exists(newName)

  return (
    <section className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-soft">
      <form
        className="flex gap-2 border-b border-border/60 bg-muted/40 p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={placeholder}
          className="h-12 rounded-xl bg-card text-base"
          aria-invalid={duplicate}
          maxLength={60}
        />
        <Button type="submit" className="h-12 px-5" disabled={!newName.trim() || duplicate}>
          <Plus />
          הוספה
        </Button>
      </form>
      {duplicate && <p className="px-4 pt-2 text-sm text-destructive">כבר יש {noun} בשם הזה.</p>}

      {items.length > 8 && (
        <div className="relative px-3 pt-3">
          <Search className="pointer-events-none absolute top-1/2 start-6 mt-1.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="חיפוש…" className="h-10 ps-9" />
        </div>
      )}

      {items.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">עוד אין כאן אף {noun}. הוסיפו את הראשון למעלה.</p>
      ) : sorted.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">לא נמצא {noun} בשם הזה.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {sorted.map((item) => (
            <li key={item.id} className="flex min-h-16 items-center gap-3 px-4 py-1.5 transition hover:bg-muted/40">
              {editing?.id === item.id ? (
                <form
                  className="flex flex-1 items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault()
                    saveEdit()
                  }}
                >
                  <Input
                    autoFocus
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                    className="h-10 text-base"
                    maxLength={60}
                    aria-label={`שם ה${noun}`}
                  />
                  <Button type="submit" size="icon" aria-label="שמירה">
                    <Check />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(null)} aria-label="ביטול">
                    <X />
                  </Button>
                </form>
              ) : (
                <>
                  {kind === "teachers" ? (
                    <Avatar name={item.name} color={colorOf(item.id)} className="size-9 text-xs" />
                  ) : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                      {kind === "halls" ? <Building2 className="size-4" /> : <GraduationCap className="size-4" />}
                    </span>
                  )}
                  <span className="flex-1 truncate font-semibold">{item.name}</span>
                  <Button variant="ghost" size="icon" onClick={() => setEditing({ id: item.id, name: item.name })} aria-label={`שינוי שם: ${item.name}`}>
                    <Pencil className="text-muted-foreground" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setToDelete(item)}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`מחיקה: ${item.name}`}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`מחיקת ${toDelete?.name ?? ""}`}
        description={
          toDelete && futureUse(toDelete.id) > 0 ? (
            <>
              יש <strong>{futureUse(toDelete.id)} שיבוצים עתידיים</strong> עם ה{noun} הזה. הם יישארו במערכת, אבל יוצגו בלי שם.
            </>
          ) : (
            `ה${noun} יוסר מהרשימות של כל הצוות.`
          )
        }
        confirmLabel="מחיקה"
        destructive
        onConfirm={async () => { if (toDelete) await data.removeNamed(kind, toDelete.id) }}
      />
    </section>
  )
}

// ---------------- Lesson hours ----------------

const emptyHour = { label: "", start: "", end: "" }

function HoursEditor() {
  const { hours, bookings, addHour, updateHour, removeHour } = useData()
  const [form, setForm] = useState(emptyHour)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<LessonHour | null>(null)
  const [tried, setTried] = useState(false)
  const nextLabel = String(hours.length + 1)

  const error = (() => {
    if (!form.start || !form.end) return "יש למלא שעת התחלה ושעת סיום"
    if (form.start >= form.end) return "שעת הסיום צריכה להיות אחרי שעת ההתחלה"
    const overlap = hours.find((h) => h.id !== editingId && form.start < h.end && form.end > h.start)
    if (overlap) return `השעות חופפות לשיעור ${overlap.label} (${timeRange(overlap.start, overlap.end)})`
    return ""
  })()

  const submit = () => {
    setTried(true)
    if (error) return
    const hour = { label: form.label.trim() || nextLabel, start: form.start, end: form.end }
    if (editingId) updateHour({ ...hour, id: editingId })
    else addHour(hour)
    setForm(emptyHour)
    setEditingId(null)
    setTried(false)
  }

  const today = toISODate(israelNow())

  return (
    <section className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-soft">
      <form
        className="grid gap-3 border-b bg-muted/40 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="hour-label" className="text-xs">
            מספר שיעור
          </Label>
          <Input id="hour-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder={nextLabel} className="h-11 bg-card" maxLength={10} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="hour-start" className="text-xs">
            התחלה
          </Label>
          <Input id="hour-start" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className="h-11 bg-card" />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="hour-end" className="text-xs">
            סיום
          </Label>
          <Input id="hour-end" type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className="h-11 bg-card" />
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="h-11 flex-1">
            {editingId ? <Check /> : <Plus />}
            {editingId ? "שמירה" : "הוספה"}
          </Button>
          {editingId && (
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              onClick={() => {
                setEditingId(null)
                setForm(emptyHour)
                setTried(false)
              }}
            >
              ביטול
            </Button>
          )}
        </div>
        {tried && error && <p className="text-sm text-destructive sm:col-span-4">{error}</p>}
      </form>

      {hours.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">עוד אין שעות שיעורים. הוסיפו את השיעור הראשון למעלה.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {hours.map((h) => (
            <li key={h.id} className={cn("flex min-h-14 items-center gap-3 px-3 py-1.5", editingId === h.id && "bg-accent")}>
              <span className="flex size-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{h.label}</span>
              <span className="flex-1 font-medium tabular-nums" dir="ltr" style={{ textAlign: "right" }}>
                {h.start} – {h.end}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`עריכת שיעור ${h.label}`}
                onClick={() => {
                  setEditingId(h.id)
                  setForm({ label: h.label, start: h.start, end: h.end })
                }}
              >
                <Pencil className="text-muted-foreground" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`מחיקת שיעור ${h.label}`}
                onClick={() => setToDelete(h)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`מחיקת שיעור ${toDelete?.label ?? ""}`}
        description={(() => {
          const n = toDelete ? bookings.filter((b) => b.hourId === toDelete.id && b.date >= today).length : 0
          return n
            ? `יש ${n} שיבוצים עתידיים בשעה הזו. הם לא יופיעו יותר במערכת השעות.`
            : "השורה תוסר ממערכת השעות של כל הצוות."
        })()}
        confirmLabel="מחיקה"
        destructive
        onConfirm={async () => { if (toDelete) await removeHour(toDelete.id) }}
      />
    </section>
  )
}

// ---------------- Hall closures ----------------

const emptyClosure = {
  hallId: "",
  closureType: "weekly" as HallClosure["closureType"],
  dayOfWeek: 0,
  specificDate: "",
  allDay: true,
  startTime: "",
  endTime: "",
  reason: "",
}

function ClosuresEditor() {
  const { halls, hallClosures, addHallClosure, removeHallClosure } = useData()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyClosure)
  const [tried, setTried] = useState(false)
  const [toDelete, setToDelete] = useState<HallClosure | null>(null)

  const hallName = (id: string) => halls.find((h) => h.id === id)?.name ?? "מתקן שנמחק"

  const error = (() => {
    if (!form.hallId) return "יש לבחור מתקן"
    if (form.closureType === "oneTime" && !form.specificDate) return "יש לבחור תאריך"
    if (!form.allDay && (!form.startTime || !form.endTime)) return "יש לבחור שעת התחלה ושעת סיום"
    if (!form.allDay && form.startTime >= form.endTime) return "שעת הסיום צריכה להיות אחרי שעת ההתחלה"
    return ""
  })()

  const submit = () => {
    setTried(true)
    if (error) return
    const closure: Omit<HallClosure, "id"> = {
      hallId: form.hallId,
      closureType: form.closureType,
      reason: form.reason.trim() || undefined,
      ...(form.closureType === "weekly" ? { dayOfWeek: form.dayOfWeek } : { specificDate: form.specificDate }),
      ...(form.allDay ? {} : { startTime: form.startTime, endTime: form.endTime }),
    }
    addHallClosure(closure)
    setOpen(false)
  }

  const today = toISODate(israelNow())
  const sorted = [...hallClosures].sort((a, b) => hallName(a.hallId).localeCompare(hallName(b.hallId), "he"))

  return (
    <section className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-soft">
      <div className="flex items-center justify-between gap-3 border-b bg-muted/40 p-3">
        <p className="text-sm text-muted-foreground">מתקן סגור לא יוצע לשיבוץ בשעות הסגירה.</p>
        <Button
          className="h-11 shrink-0"
          onClick={() => {
            setForm(emptyClosure)
            setTried(false)
            setOpen(true)
          }}
          disabled={halls.length === 0}
        >
          <Plus />
          סגירה חדשה
        </Button>
      </div>

      {sorted.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">אין סגירות. כל המתקנים פתוחים לשיבוץ.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {sorted.map((c) => {
            const past = c.closureType === "oneTime" && !!c.specificDate && c.specificDate < today
            return (
              <li key={c.id} className={cn("flex min-h-16 items-center gap-3 px-3 py-2", past && "opacity-55")}>
                <span className="rounded-full bg-destructive/10 p-2 text-destructive">
                  <Ban className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{hallName(c.hallId)}</div>
                  <div className="text-sm text-muted-foreground">
                    {describeClosure(c)}
                    {c.reason && ` · ${c.reason}`}
                    {past && " · עבר"}
                  </div>
                </div>
                <span className="hidden rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground sm:inline">
                  {c.closureType === "weekly" ? "קבוע" : "חד-פעמי"}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`הסרת הסגירה של ${hallName(c.hallId)}`}
                  onClick={() => setToDelete(c)}
                >
                  <Trash2 />
                </Button>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>סגירת מתקן</DialogTitle>
            <DialogDescription>בזמן הסגירה המתקן יסומן &quot;סגור&quot; ולא יהיה אפשר לשבץ אותו.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label>מתקן</Label>
              <Select value={form.hallId} onValueChange={(v) => setForm({ ...form, hallId: v })} dir="rtl">
                <SelectTrigger className="h-11 w-full" aria-invalid={tried && !form.hallId}>
                  <SelectValue placeholder="בחרו מתקן" />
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

            <div className="grid gap-1.5">
              <Label>תדירות</Label>
              <Segmented
                value={form.closureType}
                onChange={(v) => setForm({ ...form, closureType: v })}
                options={[
                  { value: "weekly", label: "כל שבוע" },
                  { value: "oneTime", label: "פעם אחת" },
                ]}
              />
            </div>

            {form.closureType === "weekly" ? (
              <div className="grid gap-1.5">
                <Label>יום</Label>
                <div className="grid grid-cols-6 gap-1">
                  {DAY_NAMES.slice(0, 6).map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={form.dayOfWeek === i}
                      onClick={() => setForm({ ...form, dayOfWeek: i })}
                      className={cn(
                        "h-10 rounded-lg border text-sm font-medium transition",
                        form.dayOfWeek === i ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/40",
                      )}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-1.5">
                <Label htmlFor="closure-date">תאריך</Label>
                <Input
                  id="closure-date"
                  type="date"
                  min={today}
                  value={form.specificDate}
                  onChange={(e) => setForm({ ...form, specificDate: e.target.value })}
                  className="h-11"
                  aria-invalid={tried && !form.specificDate}
                />
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border p-3">
              <Label htmlFor="closure-all-day" className="cursor-pointer">
                כל היום
              </Label>
              <Switch id="closure-all-day" checked={form.allDay} onCheckedChange={(v) => setForm({ ...form, allDay: v })} dir="rtl" />
            </div>

            {!form.allDay && (
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="closure-start">משעה</Label>
                  <Input id="closure-start" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="h-11" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="closure-end">עד שעה</Label>
                  <Input id="closure-end" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="h-11" />
                </div>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="closure-reason">
                סיבה <span className="text-xs font-normal text-muted-foreground">לא חובה, מוצגת למורים</span>
              </Label>
              <Textarea
                id="closure-reason"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="למשל: שיפוצים, אירוע בית ספרי…"
                rows={2}
                maxLength={120}
                className="resize-none"
              />
            </div>

            {tried && error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              ביטול
            </Button>
            <Button onClick={submit}>הוספת הסגירה</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="הסרת הסגירה"
        description={toDelete ? `${hallName(toDelete.hallId)} יהיה פתוח לשיבוץ ב${describeClosure(toDelete)}.` : ""}
        confirmLabel="הסרה"
        destructive
        onConfirm={async () => { if (toDelete) await removeHallClosure(toDelete.id) }}
      />
    </section>
  )
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-10 rounded-lg text-sm font-medium transition",
            value === o.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
