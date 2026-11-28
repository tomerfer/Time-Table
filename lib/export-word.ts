import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx"
import saveAs from "file-saver"
import { format } from "date-fns"
import { he } from "date-fns/locale"
import type { Booking, LessonHour } from "@/lib/types"
import { GROUP_TYPES } from "@/lib/types"
import { type TeacherColor, timeRange, toISODate } from "@/lib/schedule"

type Lookup = {
  teacher: (id: string) => string
  grade: (id: string) => string
  hall: (id: string) => string
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" }
const borders = { top: border, bottom: border, left: border, right: border }

function cell(text: string, opts: { fill?: string; bold?: boolean; color?: string } = {}) {
  return new TableCell({
    borders,
    shading: opts.fill ? { fill: opts.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [new TextRun({ text, bold: opts.bold, color: opts.color, rightToLeft: true, font: "Arial", size: 20 })],
      }),
    ],
  })
}

/** Downloads the week (Sunday to Thursday) as a right-to-left Word table, one row per booking. */
export async function exportWeekToWord(weekDays: Date[], hours: LessonHour[], bookings: Booking[], lookup: Lookup, colorOf: (teacherId: string) => TeacherColor) {
  const header = new TableRow({
    tableHeader: true,
    children: ["יום", "שעה", "מורה", "כיתה / קבוצה", "מתקן", "תוכן השיעור"].map((t) =>
      cell(t, { fill: "1E3A8A", bold: true, color: "FFFFFF" }),
    ),
  })

  const rows: TableRow[] = [header]
  for (const day of weekDays) {
    const date = toISODate(day)
    for (const hour of hours) {
      for (const b of bookings.filter((x) => x.date === date && x.hourId === hour.id)) {
        const fill = colorOf(b.teacherId).hexBg
        const group = GROUP_TYPES.find((g) => g.value === b.groupType)?.label
        rows.push(
          new TableRow({
            children: [
              cell(format(day, "EEEE d/M", { locale: he })),
              cell(timeRange(hour.start, hour.end)),
              cell(lookup.teacher(b.teacherId), { fill, bold: true }),
              cell(`${lookup.grade(b.gradeId)}${group ? ` · ${group}` : ""}`, { fill }),
              cell(b.hallId ? lookup.hall(b.hallId) : "לא נבחר", { fill }),
              cell(b.lessonContent || "", { fill }),
            ],
          }),
        )
      }
    }
  }

  const first = weekDays[0]
  const last = weekDays[weekDays.length - 1]
  const title = `שיבוץ מתקנים · ${format(first, "d MMMM", { locale: he })} – ${format(last, "d MMMM yyyy", { locale: he })}`

  // School logo at the top of the page (skipped quietly if it cannot be loaded).
  let logo: Paragraph | null = null
  try {
    const res = await fetch("/logo-or.png")
    if (res.ok) {
      const data = new Uint8Array(await res.arrayBuffer())
      logo = new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({ type: "png", data, transformation: { width: 80, height: 80 } })],
      })
    }
  } catch {}

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children: [
          ...(logo ? [logo] : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { after: 300 },
            children: [new TextRun({ text: title, bold: true, size: 32, rightToLeft: true, font: "Arial" })],
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows }),
        ],
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  saveAs(blob, `שיבוץ-מתקנים-${toISODate(first)}.docx`)
  return rows.length - 1
}
