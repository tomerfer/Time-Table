"use client"

import { useEffect, useState } from "react"
import { format } from "date-fns"
import { he } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useData } from "@/components/data-provider"
import { parseISODate } from "@/lib/schedule"

export function DayNoteDialog({ date, onClose }: { date: string | null; onClose: () => void }) {
  const { getDayNote, saveDayNote } = useData()
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const existing = date ? getDayNote(date) : ""

  useEffect(() => {
    if (date) {
      setText(getDayNote(date))
      setBusy(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const save = async (value: string) => {
    if (!date) return
    setBusy(true)
    try {
      await saveDayNote(date, value)
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Dialog open={!!date} onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>הערה ליום {date && format(parseISODate(date), "EEEE, d בMMMM", { locale: he })}</DialogTitle>
          <DialogDescription>ההערה מופיעה לכל הצוות בראש היום (למשל: טיול שכבתי, יום ספורט, מבחנים).</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="כתבו הערה ליום הזה…"
          rows={4}
          maxLength={300}
          className="resize-none text-base"
          autoFocus
          disabled={busy}
        />
        <DialogFooter className="gap-2 sm:justify-between">
          {existing ? (
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => save("")} disabled={busy}>
              מחיקת ההערה
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose} disabled={busy}>
              ביטול
            </Button>
            <Button onClick={() => save(text)} disabled={busy || text.trim() === existing.trim()}>
              {busy ? "שומר…" : "שמירה"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
