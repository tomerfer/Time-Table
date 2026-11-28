import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx"
import saveAs from "file-saver"
import { format } from "date-fns"
import { he } from "date-fns/locale"
import type { Booking, DayNote, LessonHour } from "@/lib/types"
import { GROUP_TYPES } from "@/lib/types"
import { DAY_NAMES, type TeacherColor, toISODate } from "@/lib/schedule"

export type ExportMode = "teacher" | "hall"

type Lookup = {
  teacher: (id: string) => string
  grade: (id: string) => string
  hall: (id: string) => string
}

type Entity = { id: string; name: string }

// A4 landscape, 0.5" margins → 15398 twips of usable width.
const TIME_COL = 1500
const DAY_COL = Math.floor((15398 - TIME_COL) / 5)

const INK = "1E1B4B"
const INK_SOFT = "6B6F86"
const GRID = "C5C9DB"
const HEAD_FILL = "1E1B4B"
const TIME_FILL = "EEF0F7"
const NOTE_FILL = "FEF6DA"
const NOTE_INK = "8A5A00"

const line = { style: BorderStyle.SINGLE, size: 6, color: GRID }
const borders = { top: line, bottom: line, left: line, right: line }

function run(text: string, opts: { bold?: boolean; color?: string; size?: number; italics?: boolean; ltr?: boolean } = {}) {
  return new TextRun({
    text,
    rightToLeft: !opts.ltr,
    font: "Arial",
    size: opts.size ?? 18,
    bold: opts.bold,
    color: opts.color,
    italics: opts.italics,
  })
}

type Align = (typeof AlignmentType)[keyof typeof AlignmentType]

function para(children: TextRun[], opts: { align?: Align; after?: number } = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts.align ?? AlignmentType.CENTER,
    spacing: { after: opts.after ?? 0, before: 0 },
    children,
  })
}

function cell(children: Paragraph[], opts: { width: number; fill?: string }) {
  return new TableCell({
    borders,
    width: { size: opts.width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: opts.fill ? { fill: opts.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 50, bottom: 50, left: 80, right: 80 },
    children: children.length ? children : [para([run("")])],
  })
}

/** What a booking shows inside a cell: the hall in a teacher's timetable, the teacher in a hall's timetable. */
const SHARED_NOTE = "חולק את האולם עם קבוצה נוספת"
const SHARED_INK = "4338CA"

function bookingParagraphs(b: Booking, mode: ExportMode, lookup: Lookup, shared: boolean): Paragraph[] {
  const group = GROUP_TYPES.find((g) => g.value === b.groupType)?.label
  const grade = `${lookup.grade(b.gradeId)}${group ? ` · ${group}` : ""}`
  const out: Paragraph[] = []
  if (mode === "teacher") {
    out.push(para([run(grade, { bold: true, color: INK, size: 19 })]))
    out.push(
      para([run(b.hallId ? lookup.hall(b.hallId) : "מתקן לא נבחר", { color: b.hallId ? INK_SOFT : "B42318", size: 16 })]),
    )
    if (shared) out.push(para([run(`↔ ${SHARED_NOTE}`, { bold: true, color: SHARED_INK, size: 15 })]))
  } else {
    // Teacher and class on one line, so two groups still fit in one cell.
    out.push(para([run(lookup.teacher(b.teacherId), { bold: true, color: INK, size: 18 }), run(`  ${grade}`, { color: INK_SOFT, size: 15 })]))
  }
  if (b.lessonContent) out.push(para([run(b.lessonContent, { italics: true, color: INK_SOFT, size: 15 })]))
  return out
}

async function loadLogo(): Promise<Uint8Array | null> {
  try {
    const res = await fetch("/logo-or.png")
    if (!res.ok) return null
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    return null
  }
}

function timetable(
  entity: Entity,
  mode: ExportMode,
  days: Date[],
  hours: LessonHour[],
  bookings: Booking[],
  notes: DayNote[],
  lookup: Lookup,
  colorOf: (teacherId: string) => TeacherColor,
): Table {
  const dates = days.map(toISODate)
  const mine = bookings.filter((b) => (mode === "teacher" ? b.teacherId === entity.id : b.hallId === entity.id))
  const noteOf = (date: string) => notes.find((n) => n.date === date)?.note ?? ""
  const hasNotes = dates.some((d) => noteOf(d))

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      height: { value: 520, rule: HeightRule.ATLEAST },
      children: [
        cell([para([run("שעה", { bold: true, color: "FFFFFF", size: 18 })])], { width: TIME_COL, fill: HEAD_FILL }),
        ...days.map((d) =>
          cell(
            [
              para([run(`יום ${DAY_NAMES[d.getDay()]}`, { bold: true, color: "FFFFFF", size: 20 })]),
              para([run(format(d, "d/M"), { color: "C7C9F5", size: 16 })]),
            ],
            { width: DAY_COL, fill: HEAD_FILL },
          ),
        ),
      ],
    }),
  ]

  if (hasNotes) {
    rows.push(
      new TableRow({
        tableHeader: true,
        children: [
          cell([para([run("הערות", { bold: true, color: NOTE_INK, size: 16 })])], { width: TIME_COL, fill: NOTE_FILL }),
          ...dates.map((date) =>
            cell([para([run(noteOf(date), { color: NOTE_INK, size: 16, bold: true })])], { width: DAY_COL, fill: NOTE_FILL }),
          ),
        ],
      }),
    )
  }

  for (const hour of hours) {
    rows.push(
      new TableRow({
        cantSplit: true,
        height: { value: 640, rule: HeightRule.ATLEAST },
        children: [
          cell(
            [
              para([run(`שיעור ${hour.label}`, { bold: true, color: INK, size: 18 })]),
              // Times are a left-to-right run, so Word shows 08:00–08:45 and not the reverse.
              para([run(`${hour.start}–${hour.end}`, { color: INK_SOFT, size: 16, ltr: true })]),
            ],
            { width: TIME_COL, fill: TIME_FILL },
          ),
          ...dates.map((date) => {
            const items = mine.filter((b) => b.date === date && b.hourId === hour.id)
            if (items.length === 0) return cell([], { width: DAY_COL })
            const fill =
              mode === "teacher"
                ? colorOf(entity.id).hexBg
                : items.length === 1
                  ? colorOf(items[0].teacherId).hexBg
                  : "EEF0FB"
            const children: Paragraph[] = []
            // A facility page shows the shared note once, above the two groups.
            if (mode === "hall" && items.length > 1) {
              children.push(para([run(`↔ ${items.length} קבוצות חולקות את האולם`, { bold: true, color: SHARED_INK, size: 15 })]))
            }
            items.forEach((b, i) => {
              if (i > 0) children.push(new Paragraph({ spacing: { before: 0, after: 0 }, border: { top: { style: BorderStyle.DOTTED, size: 4, color: "B9BDD3", space: 1 } }, children: [new TextRun({ text: "", size: 2 })] }))
              const shared =
                mode === "teacher" &&
                !!b.hallId &&
                bookings.some((o) => o.id !== b.id && o.date === b.date && o.hourId === b.hourId && o.hallId === b.hallId)
              children.push(...bookingParagraphs(b, mode, lookup, shared))
            })
            return cell(children, { width: DAY_COL, fill })
          }),
        ],
      }),
    )
  }

  return new Table({
    width: { size: TIME_COL + DAY_COL * 5, type: WidthType.DXA },
    columnWidths: [TIME_COL, ...days.map(() => DAY_COL)],
    visuallyRightToLeft: true,
    borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    rows,
  })
}

/**
 * Downloads a Word file with one designed timetable page per teacher or per hall
 * (days across, lesson hours down, the day notes under the day names).
 * Teachers / halls with no bookings in the week are left out. Returns the number of pages.
 */
export async function exportTimetables(opts: {
  mode: ExportMode
  entities: Entity[]
  days: Date[]
  hours: LessonHour[]
  bookings: Booking[]
  notes: DayNote[]
  lookup: Lookup
  colorOf: (teacherId: string) => TeacherColor
}): Promise<number> {
  const { mode, entities, days, hours, bookings, notes, lookup, colorOf } = opts
  const keyOf = (b: Booking) => (mode === "teacher" ? b.teacherId : b.hallId)
  const weekDates = new Set(days.map(toISODate))
  const week = bookings.filter((b) => weekDates.has(b.date))
  const pages = entities.filter((e) => week.some((b) => keyOf(b) === e.id))
  if (pages.length === 0) return 0

  const logo = await loadLogo()
  const range = `${format(days[0], "d בMMMM", { locale: he })} – ${format(days[days.length - 1], "d בMMMM yyyy", { locale: he })}`
  const kind = mode === "teacher" ? "מערכת שעות מורה" : "מערכת שעות מתקן"

  const children: (Paragraph | Table)[] = []
  pages.forEach((entity, i) => {
    const count = week.filter((b) => keyOf(b) === entity.id).length
    children.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        pageBreakBefore: i > 0,
        spacing: { after: 0 },
        children: [
          ...(logo ? [new ImageRun({ type: "png", data: logo, transformation: { width: 56, height: 56 } }), run("   ")] : []),
          run(entity.name, { bold: true, color: INK, size: 40 }),
        ],
      }),
      para([run(`${kind} · ${range} · ${count === 1 ? "שיעור אחד" : `${count} שיעורים`}`, { color: INK_SOFT, size: 20 })], {
        align: AlignmentType.START,
        after: 200,
      }),
      timetable(entity, mode, days, hours, week, notes, lookup, colorOf),
      para([run('שיבוץ מתקנים · צוות חנ"ג · תיכון אור', { color: "A0A3B8", size: 14 })], { align: AlignmentType.END }),
    )
  })

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 600, right: 720, bottom: 500, left: 720 },
          },
        },
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const single = pages.length === 1 ? `-${pages[0].name}` : ""
  saveAs(blob, `מערכת-${mode === "teacher" ? "מורים" : "מתקנים"}${single}-${toISODate(days[0])}.docx`)
  return pages.length
}
