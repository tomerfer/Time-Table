/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react"
import { format } from "date-fns"
import { he } from "date-fns/locale"
import type { Booking, DayNote, LessonHour } from "@/lib/types"
import { GROUP_TYPES } from "@/lib/types"
import { DAY_NAMES, type TeacherColor, toISODate } from "@/lib/schedule"
import { calendarFor, vacationOn } from "@/lib/school-calendar"

/** teacher / hall: a page each. all: one overview page of every teacher and facility. */
export type PrintMode = "teacher" | "hall" | "all"

export type PrintLookup = {
  teacher: (id: string) => string
  grade: (id: string) => string
  hall: (id: string) => string
}

export type PrintProps = {
  mode: PrintMode
  pages: { id: string; name: string }[]
  days: Date[]
  hours: LessonHour[]
  week: Booking[]
  notes: DayNote[]
  lookup: PrintLookup
  colorOf: (teacherId: string) => TeacherColor
}

/** A4 landscape at 96 dpi. */
export const PAGE_W = 1123
export const PAGE_H = 794

// Pastel weekday colours, each with a deep text colour of the same hue (high contrast).
const DAYS = [
  { bg: "#E0E7FF", ink: "#312E81" },
  { bg: "#CCFBF1", ink: "#134E4A" },
  { bg: "#FFEDD5", ink: "#7C2D12" },
  { bg: "#FCE7F3", ink: "#831843" },
  { bg: "#EDE9FE", ink: "#4C1D95" },
]
const LAVENDER = { bg: "#EEF0FF", border: "#A5B4FC", ink: "#3730A3" }

const groupOf = (b: Booking) => GROUP_TYPES.find((g) => g.value === b.groupType)?.label

function Pin() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}

function SharedPill({ text }: { text: string }) {
  return (
    <span
      style={{ background: LAVENDER.bg, color: LAVENDER.ink, boxShadow: `inset 0 0 0 1px ${LAVENDER.border}` }}
      className="inline-flex items-center gap-1 rounded-full px-2 py-[1px] text-[10.5px] font-bold"
    >
      ↔ {text}
    </span>
  )
}

function TeacherLesson({ b, lookup, color, shared }: { b: Booking; lookup: PrintLookup; color: TeacherColor; shared: boolean }) {
  const group = groupOf(b)
  return (
    <div className="flex h-full flex-col justify-center gap-[2px] text-center">
      <div className="text-[14.5px] font-extrabold leading-tight" style={{ color: color.text }}>
        {lookup.grade(b.gradeId)}
        {group && <span className="text-[12px] font-semibold text-slate-600"> · {group}</span>}
      </div>
      {b.hallId ? (
        <div className="flex items-center justify-center gap-1 text-[12px] font-bold text-slate-700">
          <Pin />
          {lookup.hall(b.hallId)}
        </div>
      ) : (
        <div className="mx-auto rounded-full bg-rose-100 px-2 text-[11px] font-bold text-rose-800">מתקן לא נבחר</div>
      )}
      {shared && (
        <div>
          <SharedPill text="חולק את האולם עם קבוצה נוספת" />
        </div>
      )}
      {b.lessonContent && <div className="truncate text-[11px] italic text-slate-600">{b.lessonContent}</div>}
    </div>
  )
}

function HallLesson({ items, lookup, colorOf }: { items: Booking[]; lookup: PrintLookup; colorOf: PrintProps["colorOf"] }) {
  if (items.length === 1) {
    const b = items[0]
    const c = colorOf(b.teacherId)
    const group = groupOf(b)
    return (
      <div className="flex h-full flex-col justify-center gap-[2px] text-center">
        <div className="text-[14px] font-extrabold leading-tight" style={{ color: c.text }}>
          {lookup.teacher(b.teacherId)}
        </div>
        <div className="text-[12px] font-semibold text-slate-600">
          {lookup.grade(b.gradeId)}
          {group && ` · ${group}`}
        </div>
        {b.lessonContent && <div className="truncate text-[11px] italic text-slate-600">{b.lessonContent}</div>}
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col justify-center gap-[2px] text-center">
      <div>
        <SharedPill text={`${items.length} קבוצות חולקות את האולם`} />
      </div>
      {items.map((b) => {
        const c = colorOf(b.teacherId)
        const group = groupOf(b)
        return (
          <div key={b.id} className="flex items-center justify-center gap-1.5 truncate text-[12px] leading-tight">
            <span className="size-2 shrink-0 rounded-full" style={{ background: c.border }} />
            <span className="font-extrabold" style={{ color: c.text }}>
              {lookup.teacher(b.teacherId)}
            </span>
            <span className="truncate font-medium text-slate-600">
              {lookup.grade(b.gradeId)}
              {group && ` · ${group}`}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** One lesson in the all-in-one overview: teacher colour, teacher, facility, class. */
function OverviewChip({ b, lookup, color }: { b: Booking; lookup: PrintLookup; color: TeacherColor }) {
  const group = groupOf(b)
  // Two short lines, nothing truncated: teacher + facility, then class + group.
  return (
    <div
      className="rounded-lg px-2 py-[3px] text-start leading-tight"
      style={{ background: color.bg, boxShadow: `inset -3px 0 0 ${color.border}` }}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 text-[11px]">
        <span className="font-extrabold" style={{ color: color.text }}>
          {lookup.teacher(b.teacherId)}
        </span>
        {b.hallId ? (
          <span className="flex items-center gap-0.5 font-bold text-slate-700">
            <Pin />
            {lookup.hall(b.hallId)}
          </span>
        ) : (
          <span className="rounded-full bg-rose-100 px-1.5 font-bold text-rose-800">ללא מתקן</span>
        )}
      </div>
      <div className="text-[10.5px] font-medium text-slate-600">
        {lookup.grade(b.gradeId)}
        {group && ` · ${group}`}
      </div>
    </div>
  )
}

function Page({ entity, props }: { entity: { id: string; name: string }; props: PrintProps }) {
  const { mode, days, hours, week, notes, lookup, colorOf } = props
  const dates = days.map(toISODate)
  const mine = mode === "all" ? week : week.filter((b) => (mode === "teacher" ? b.teacherId === entity.id : b.hallId === entity.id))
  const noteOf = (date: string) => notes.find((n) => n.date === date)?.note ?? ""
  const hasNotes = dates.some((d) => noteOf(d) || calendarFor(d).length > 0)
  const accent: TeacherColor | null = mode === "teacher" ? colorOf(entity.id) : null
  const heroBg = accent ? accent.bg : LAVENDER.bg
  const heroInk = accent ? accent.text : LAVENDER.ink
  const heroLine = accent ? accent.border : LAVENDER.border
  const range = `${format(days[0], "d בMMMM", { locale: he })} – ${format(days[days.length - 1], "d בMMMM yyyy", { locale: he })}`
  const teachersHere = [...new Set(mine.map((b) => b.teacherId))].sort((a, b) =>
    lookup.teacher(a).localeCompare(lookup.teacher(b), "he"),
  )

  const gridStyle: CSSProperties = {
    gridTemplateColumns: "92px repeat(5, minmax(0, 1fr))",
    // Rows grow to fit their lessons; spare height is shared out evenly.
    gridTemplateRows: `auto ${hasNotes ? "auto " : ""}repeat(${hours.length}, minmax(min-content, 1fr))`,
  }

  return (
    <div
      data-print-page
      dir="rtl"
      className="flex flex-col gap-3 overflow-hidden font-sans text-slate-800"
      style={{
        width: PAGE_W,
        height: PAGE_H,
        padding: "26px 30px 18px",
        background: `radial-gradient(70% 60% at 100% 0%, ${heroBg} 0%, transparent 60%), radial-gradient(60% 60% at 0% 100%, #F0FDFA 0%, transparent 60%), #FBFBFE`,
      }}
    >
      {/* Header */}
      <header
        className="flex items-center gap-4 rounded-[26px] px-5 py-3.5"
        style={{ background: `linear-gradient(135deg, ${heroBg}, #FFFFFF 85%)`, boxShadow: `inset 0 0 0 1.5px ${heroLine}55, 0 6px 20px -12px ${heroLine}` }}
      >
        <div className="grid size-[62px] shrink-0 place-items-center rounded-[18px] bg-white p-1.5 shadow-sm ring-1 ring-black/5">
          <img src="/logo-or.png" alt="" className="size-full object-contain" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[30px] font-black leading-none tracking-tight" style={{ color: heroInk }}>
            {entity.name}
          </div>
          <div className="mt-1.5 text-[13.5px] font-medium text-slate-600">
            {mode === "teacher" ? "מערכת שעות אישית" : mode === "hall" ? "מערכת שעות מתקן" : "כל המורים וכל המתקנים"} · {range}
          </div>
        </div>
        <div className="rounded-[20px] bg-white/80 px-5 py-2 text-center shadow-sm ring-1 ring-black/5">
          <div className="text-[28px] font-black leading-none" style={{ color: heroInk }}>
            {mine.length}
          </div>
          <div className="mt-1 text-[11.5px] font-semibold text-slate-600">{mine.length === 1 ? "שיעור השבוע" : "שיעורים השבוע"}</div>
        </div>
      </header>

      {/* Timetable */}
      <div data-print-grid-box className="relative min-h-0 flex-1">
      <div data-print-grid className="grid h-full gap-[6px]" style={gridStyle}>
        <div className="grid place-items-center rounded-2xl bg-slate-800 text-[13px] font-bold text-white">שעה</div>
        {days.map((d, i) => (
          <div key={i} className="rounded-2xl px-2 py-2 text-center" style={{ background: DAYS[i % 5].bg, color: DAYS[i % 5].ink }}>
            <div className="text-[15px] font-extrabold leading-tight">יום {DAY_NAMES[d.getDay()]}</div>
            <div className="text-[11.5px] font-semibold opacity-80" dir="ltr">
              {format(d, "d/M")}
            </div>
          </div>
        ))}

        {hasNotes && (
          <>
            <div className="grid place-items-center rounded-xl bg-amber-100 text-[11.5px] font-bold text-amber-900">הערות</div>
            {dates.map((date) => {
              const official = calendarFor(date)
              if (!official.length && !noteOf(date)) return <div key={date} />
              return (
                <div key={date} className="flex flex-col justify-center gap-1">
                  {official.map((e) => (
                    <div
                      key={e.title}
                      className={
                        e.kind === "vacation"
                          ? "rounded-xl bg-rose-100 px-2 py-1 text-center text-[11.5px] font-extrabold leading-snug text-rose-900"
                          : "rounded-xl bg-sky-100 px-2 py-1 text-center text-[11px] font-bold leading-snug text-sky-900"
                      }
                    >
                      {e.kind === "vacation" ? `חופשה · ${e.title}` : e.title}
                    </div>
                  ))}
                  {noteOf(date) && (
                    <div className="rounded-xl bg-amber-100 px-2 py-1 text-center text-[11.5px] font-bold leading-snug text-amber-900">{noteOf(date)}</div>
                  )}
                </div>
              )
            })}
          </>
        )}

        {hours.map((hour) => (
          <div key={hour.id} className="contents">
            <div className="flex flex-col items-center justify-center rounded-xl bg-slate-100">
              <div className="text-[13px] font-extrabold text-slate-700">שיעור {hour.label}</div>
              <div className="text-[11px] font-medium text-slate-500" dir="ltr">
                {hour.start}–{hour.end}
              </div>
            </div>
            {dates.map((date) => {
              const items = mine.filter((b) => b.date === date && b.hourId === hour.id)
              if (items.length === 0) {
                return vacationOn(date) ? (
                  <div
                    key={date}
                    className="rounded-xl ring-1 ring-rose-100"
                    style={{ background: "repeating-linear-gradient(135deg,#FFF1F2 0 9px,#FFFFFF 9px 18px)" }}
                  />
                ) : (
                  <div key={date} className="rounded-xl bg-slate-50 ring-1 ring-slate-100" />
                )
              }
              if (mode === "all") {
                return (
                  <div key={date} className="flex flex-col justify-center gap-[3px] rounded-xl bg-white/70 p-1 ring-1 ring-slate-100">
                    {items.map((b) => (
                      <OverviewChip key={b.id} b={b} lookup={lookup} color={colorOf(b.teacherId)} />
                    ))}
                  </div>
                )
              }
              if (mode === "teacher") {
                const c = colorOf(entity.id)
                return (
                  <div
                    key={date}
                    className="rounded-xl px-2 py-1.5"
                    style={{ background: c.bg, boxShadow: `inset 0 0 0 1px ${c.border}40, inset -4px 0 0 ${c.border}` }}
                  >
                    {items.map((b) => (
                      <TeacherLesson
                        key={b.id}
                        b={b}
                        lookup={lookup}
                        color={c}
                        shared={!!b.hallId && week.some((o) => o.id !== b.id && o.date === b.date && o.hourId === b.hourId && o.hallId === b.hallId)}
                      />
                    ))}
                  </div>
                )
              }
              const single = items.length === 1 ? colorOf(items[0].teacherId) : null
              return (
                <div
                  key={date}
                  className="rounded-xl px-2 py-1.5"
                  style={
                    single
                      ? { background: single.bg, boxShadow: `inset 0 0 0 1px ${single.border}40, inset -4px 0 0 ${single.border}` }
                      : { background: "#F5F3FF", boxShadow: `inset 0 0 0 1px ${LAVENDER.border}, inset -4px 0 0 ${LAVENDER.ink}` }
                  }
                >
                  <HallLesson items={items} lookup={lookup} colorOf={colorOf} />
                </div>
              )
            })}
          </div>
        ))}
      </div>

      </div>

      {/* Footer: teacher colour key on facility pages */}
      <footer className="flex shrink-0 items-center justify-between gap-3 text-[10.5px]">
        <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden">
          {mode !== "teacher" &&
            teachersHere.map((id) => {
              const c = colorOf(id)
              return (
                <span key={id} className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-bold" style={{ background: c.bg, color: c.text }}>
                  <span className="size-2 rounded-full" style={{ background: c.border }} />
                  {lookup.teacher(id)}
                </span>
              )
            })}
        </div>
        <div className="shrink-0 font-medium text-slate-500">שיבוץ מתקנים · צוות חנ&quot;ג · תיכון אור</div>
      </footer>
    </div>
  )
}

/** All the pages of one export, rendered off-screen and then turned into a PDF. */
export function TimetablePrint(props: PrintProps) {
  return (
    <div className="flex flex-col gap-4">
      {props.pages.map((p) => (
        <Page key={p.id} entity={p} props={props} />
      ))}
    </div>
  )
}
