"use client"

import { useEffect, useState } from "react"
import { addDays } from "date-fns"
import { BellRing } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { hasSeenNotification, markNotificationAsSeen } from "@/app/actions"
import { israelNow, toISODate } from "@/lib/schedule"

const TYPE = "weekly_reminder"

function browserId() {
  try {
    let id = localStorage.getItem("browserId")
    if (!id) {
      id = `browser_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
      localStorage.setItem("browserId", id)
    }
    return id
  } catch {
    return null
  }
}

/**
 * The weekly reminder: shown once per browser, from Wednesday 10:00 until the
 * Thursday 14:00 deadline (it used to show only between 10:00 and 10:05).
 */
function reminderWindowKey(): string | null {
  const now = israelNow()
  const day = now.getDay()
  const minutes = now.getHours() * 60 + now.getMinutes()
  if (day === 3 && minutes >= 10 * 60) return toISODate(now)
  if (day === 4 && minutes < 14 * 60) return toISODate(addDays(now, -1))
  return null
}

export function NotificationBanner() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const wednesday = reminderWindowKey()
      const id = browserId()
      if (!wednesday || !id) return
      if (await hasSeenNotification(id, wednesday, TYPE)) return
      if (cancelled) return
      setOpen(true)
      markNotificationAsSeen(id, wednesday, TYPE)
    }
    check()
    const interval = setInterval(check, 60_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader className="items-center text-center sm:text-center">
          <div className="mb-2 rounded-full bg-warning-soft p-4 text-warning-foreground">
            <BellRing className="size-8" />
          </div>
          <DialogTitle className="text-2xl">תזכורת לשיבוץ</DialogTitle>
          <DialogDescription className="text-base">שלום לכולם,</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-center text-lg leading-relaxed">
          <p className="font-semibold">מזכירה לכם למלא את שיבוץ המתקנים לשבוע הבא עד יום חמישי ב-14:00.</p>
          <p>תודה רבה,</p>
          <p className="font-bold">אושרת</p>
        </div>
        <Button onClick={() => setOpen(false)} size="lg" className="mt-2 w-full">
          הבנתי
        </Button>
      </DialogContent>
    </Dialog>
  )
}
