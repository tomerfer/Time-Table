"use client"

import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import { toJpeg } from "html-to-image"
import { jsPDF } from "jspdf"
import type { Booking, DayNote, LessonHour } from "@/lib/types"
import { type TeacherColor, toISODate } from "@/lib/schedule"
import { PAGE_H, PAGE_W, type PrintLookup, type PrintMode, TimetablePrint } from "@/components/timetable-print"

export type ExportMode = PrintMode

/** Rejects if `promise` takes longer than `ms`, so a stuck export ends with a message instead of hanging. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("PDF export timed out")), ms)
    promise.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e) => (clearTimeout(timer), reject(e)),
    )
  })
}

async function waitForImages(root: HTMLElement) {
  const imgs = Array.from(root.querySelectorAll("img"))
  await Promise.all(
    imgs.map((img) =>
      img.complete && img.naturalWidth
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve()
            img.onerror = () => resolve()
          }),
    ),
  )
}

/**
 * A very busy week can be taller than the page. Measure each page's table at its
 * natural height and, if needed, scale it down to fit (text stays sharp: it is
 * captured at high resolution).
 */
function fitGrids(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-print-grid-box]").forEach((box) => {
    const grid = box.querySelector<HTMLElement>("[data-print-grid]")
    if (!grid) return
    // Measure with every row at its own content height (1fr rows would all stretch to the tallest one).
    const template = grid.style.gridTemplateRows
    grid.style.gridTemplateRows = template.replace(/minmax\(min-content, 1fr\)/g, "auto")
    grid.style.height = "auto"
    const natural = grid.scrollHeight
    const available = box.clientHeight
    if (natural <= available) {
      grid.style.gridTemplateRows = template
      grid.style.height = "100%"
      return
    }
    const scale = available / natural
    Object.assign(grid.style, {
      position: "absolute",
      top: "0",
      right: "0",
      width: `${box.clientWidth / scale}px`,
      transform: `scale(${scale})`,
      transformOrigin: "top right",
    })
  })
}

/**
 * Downloads a designed PDF: one A4 landscape page per teacher or per facility
 * (pastel colours, rounded cards, the app's Heebo font). The pages are drawn
 * off-screen with the app's own styles, captured at high resolution and placed
 * into the PDF. Teachers / facilities with no lessons that week are left out.
 * Returns the number of pages.
 */
export async function exportTimetablesPdf(opts: {
  mode: ExportMode
  entities: { id: string; name: string }[]
  days: Date[]
  hours: LessonHour[]
  bookings: Booking[]
  notes: DayNote[]
  lookup: PrintLookup
  colorOf: (teacherId: string) => TeacherColor
}): Promise<number> {
  const { mode, entities, days, bookings } = opts
  const keyOf = (b: Booking) => (mode === "teacher" ? b.teacherId : b.hallId)
  const weekDates = new Set(days.map(toISODate))
  const week = bookings.filter((b) => weekDates.has(b.date))
  const pages =
    mode === "all"
      ? week.length
        ? [{ id: "all", name: "מערכת שבועית מלאה" }]
        : []
      : entities.filter((e) => week.some((b) => keyOf(b) === e.id))
  if (pages.length === 0) return 0

  // Off-screen, but rendered (html-to-image needs real layout).
  const host = document.createElement("div")
  host.setAttribute("aria-hidden", "true")
  Object.assign(host.style, { position: "fixed", top: "0", left: "-20000px", width: `${PAGE_W}px`, pointerEvents: "none" })
  document.body.appendChild(host)
  const root = createRoot(host)

  try {
    flushSync(() => root.render(<TimetablePrint {...opts} pages={pages} week={week} />))
    await withTimeout(document.fonts.ready, 5000).catch(() => undefined)
    await withTimeout(waitForImages(host), 5000).catch(() => undefined)
    fitGrids(host)

    const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4", compress: true })
    const pdfW = pdf.internal.pageSize.getWidth()
    const pdfH = pdf.internal.pageSize.getHeight()
    const nodes = Array.from(host.querySelectorAll<HTMLElement>("[data-print-page]"))

    for (let i = 0; i < nodes.length; i++) {
      const image = await withTimeout(toJpeg(nodes[i], {
        width: PAGE_W,
        height: PAGE_H,
        pixelRatio: 2.5,
        quality: 0.92,
        backgroundColor: "#FFFFFF",
        cacheBust: false,
      }), 30000)
      if (i > 0) pdf.addPage("a4", "landscape")
      pdf.addImage(image, "JPEG", 0, 0, pdfW, pdfH, undefined, "FAST")
    }

    const kind = mode === "teacher" ? "מורים" : mode === "hall" ? "מתקנים" : "שבועית-מלאה"
    const single = mode !== "all" && pages.length === 1 ? `-${pages[0].name}` : ""
    pdf.save(`מערכת-${kind}${single}-${toISODate(days[0])}.pdf`)
    return pages.length
  } finally {
    root.unmount()
    host.remove()
  }
}
