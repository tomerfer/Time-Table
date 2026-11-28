"use client"

import { AlertTriangle, Ban, MapPin, Users } from "lucide-react"
import type { Booking } from "@/lib/types"
import { GROUP_TYPES } from "@/lib/types"
import type { TeacherColor } from "@/lib/schedule"
import { cn } from "@/lib/utils"

export type BookingIssue = "noHall" | "doubleBooked" | "closed" | null

type Props = {
  booking: Booking
  teacherName: string
  gradeName: string
  hallName: string
  issue: BookingIssue
  color: TeacherColor
  /** Another group uses the same hall in this lesson. */
  shared?: boolean
  onClick: () => void
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2)
  return parts[0][0] + parts[parts.length - 1][0]
}

export function Avatar({ name, color, className }: { name: string; color: TeacherColor; className?: string }) {
  return (
    <span
      className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold", className)}
      style={{ backgroundColor: color.bg, color: color.text, boxShadow: `inset 0 0 0 1.5px ${color.border}` }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

export function BookingCard({ booking, teacherName, gradeName, hallName, issue, color, shared, onClick }: Props) {
  const group = GROUP_TYPES.find((g) => g.value === booking.groupType)?.label

  return (
    <button
      type="button"
      onClick={onClick}
      className="booking-card group/card relative w-full overflow-hidden rounded-xl border border-border/70 bg-card py-2 ps-3 pe-2 text-start shadow-soft transition duration-200 animate-in fade-in-0 hover:-translate-y-0.5 hover:border-transparent hover:shadow-lift focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
      aria-label={`${teacherName}, ${gradeName}${group ? ` ${group}` : ""}, ${hallName || "בלי מתקן"}. לחצו לעריכה`}
    >
      <span className="absolute inset-y-0 start-0 w-1" style={{ backgroundColor: color.border }} aria-hidden="true" />
      <span
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ background: `linear-gradient(to left, ${color.bg}, transparent 70%)` }}
        aria-hidden="true"
      />

      <div className="relative flex items-center gap-2">
        <Avatar name={teacherName} color={color} />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-bold leading-tight text-foreground">{teacherName}</div>
          <div className="truncate text-[11px] font-medium text-muted-foreground">
            {gradeName}
            {group && <span> · {group}</span>}
          </div>
        </div>
      </div>

      <div
        className={cn(
          "relative mt-2 inline-flex max-w-full items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold",
          issue === null && "bg-muted/80 text-foreground/75",
          issue === "noHall" && "bg-warning-soft text-warning-foreground ring-1 ring-warning/50",
          (issue === "doubleBooked" || issue === "closed") && "bg-destructive/10 text-destructive ring-1 ring-destructive/25",
        )}
      >
        {issue === "noHall" || issue === "doubleBooked" ? (
          <AlertTriangle className="size-3 shrink-0" />
        ) : issue === "closed" ? (
          <Ban className="size-3 shrink-0" />
        ) : (
          <MapPin className="size-3 shrink-0" />
        )}
        <span className="truncate">
          {issue === "noHall" ? "צריך לבחור מתקן" : hallName}
          {issue === "doubleBooked" && " · יותר מ-2 קבוצות"}
          {issue === "closed" && " · סגור"}
        </span>
      </div>

      {shared && issue === null && (
        <div className="relative mt-1 flex items-center gap-1 text-[11px] font-semibold text-accent-foreground">
          <Users className="size-3 shrink-0" />
          <span className="truncate">חולק את האולם עם קבוצה נוספת</span>
        </div>
      )}

      {booking.lessonContent && (
        <div className="relative mt-1.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">{booking.lessonContent}</div>
      )}
    </button>
  )
}
