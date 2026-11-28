"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { hasSeenNotification, markNotificationAsSeen } from "@/app/actions"

export function NotificationBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const checkNotification = async () => {
      const now = new Date()

      // Convert to Israel timezone
      const israelTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }))

      const dayOfWeek = israelTime.getDay() // 0=Sunday, 3=Wednesday
      const hour = israelTime.getHours()
      const minutes = israelTime.getMinutes()

      // Check if it's Wednesday (3) at 10:00
      if (dayOfWeek === 3 && hour === 10 && minutes >= 0 && minutes < 5) {
        const today = israelTime.toISOString().split("T")[0]

        // Generate a user identifier (using browser fingerprint or session)
        const userId = getBrowserId()

        // Check if already shown today via database
        const alreadySeen = await hasSeenNotification(userId, today, "weekly_reminder")

        if (!alreadySeen) {
          setShow(true)
          await markNotificationAsSeen(userId, today, "weekly_reminder")
        }
      }
    }

    // Check immediately
    checkNotification()

    // Check every minute
    const interval = setInterval(checkNotification, 60000)

    return () => clearInterval(interval)
  }, [])

  const getBrowserId = () => {
    let browserId = localStorage.getItem("browserId")
    if (!browserId) {
      browserId = `browser_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      localStorage.setItem("browserId", browserId)
    }
    return browserId
  }

  if (!show) return null

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 relative animate-in fade-in zoom-in duration-300">
        <Button variant="ghost" size="icon" className="absolute left-2 top-2" onClick={() => setShow(false)}>
          <X className="h-4 w-4" />
        </Button>

        <div className="text-center space-y-4 mt-2">
          <div className="text-4xl">📢</div>
          <h2 className="text-2xl font-bold text-primary">תזכורת חשובה</h2>
          <div className="text-right space-y-2 text-lg leading-relaxed">
            <p>שלום לכולם,</p>
            <p className="font-semibold">מזכירה לכם למלא את שיבוץ המתקנים לשבוע הבא עד מחר ב-14:00.</p>
            <p>תודה רבה,</p>
            <p className="font-bold">אושרת</p>
          </div>
          <Button onClick={() => setShow(false)} className="w-full mt-4" size="lg">
            הבנתי
          </Button>
        </div>
      </div>
    </div>
  )
}
