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

// ---------- Page geometry (A4 landscape, twips) ----------
const PAGE_W = 16838
const MARGIN_X = 680
const CONTENT_W = PAGE_W - MARGIN_X * 2
const TIME_COL = 1450
const DAY_COL = Math.floor((CONTENT_W - TIME_COL) / 5)
const TABLE_W = TIME_COL + DAY_COL * 5

// ---------- Palette (every text colour has strong contrast with its fill) ----------
const INK = "1E1B4B" // titles and names
const TEXT = "334155" // secondary text on light fills
const MUTED = "475569" // lesson content
const BRAND = "3730A3" // facility pages, shared notes
const BRAND_SOFT = "E0E7FF"
const TIME_FILL = "EEF2FF"
const TIME_INK = "312E81"
const NOTE_FILL = "FEF3C7"
const NOTE_INK = "92400E"
const ZEBRA = "F8FAFC"
const GRID = "CBD5E1"
const WHITE = "FFFFFF"
// One colour per weekday (Sunday to Thursday); all deep enough for white text.
const DAY_FILLS = ["4338CA", "0F766E", "B45309", "BE185D", "6D28D9"]

const line = (color = GRID, size = 6) => ({ style: BorderStyle.SINGLE, size, color })
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }

type RunOpts = { bold?: boolean; color?: string; size?: number; italics?: boolean; ltr?: boolean; fill?: string }

function run(text: string, o: RunOpts = {}) {
  return new TextRun({
    text,
    rightToLeft: !o.ltr,
    font: "Arial",
    size: o.size ?? 18,
    bold: o.bold,
    italics: o.italics,
    color: o.color ?? INK,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
  })
}

type Align = (typeof AlignmentType)[keyof typeof AlignmentType]

function para(children: TextRun[], o: { align?: Align; before?: number; after?: number } = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: o.align ?? AlignmentType.CENTER,
    spacing: { before: o.before ?? 0, after: o.after ?? 0 },
    children,
  })
}

function cell(children: Paragraph[], o: { width: number; fill?: string; topAccent?: string; borders?: "none" }) {
  const borders =
    o.borders === "none"
      ? { top: NONE, bottom: NONE, left: NONE, right: NONE }
      : { top: o.topAccent ? line(o.topAccent, 24) : line(), bottom: line(), left: line(), right: line() }
  return new TableCell({
    borders,
    width: { size: o.width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
    children: children.length ? children : [para([run("", { size: 4 })])],
  })
}

const groupLabel = (b: Booking) => GROUP_TYPES.find((g) => g.value === b.groupType)?.label

async function loadLogo(): Promise<Uint8Array | null> {
  try {
    const res = await fetch("/logo-or.png")
    if (!res.ok) return null
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    return null
  }
}

// ---------- Page banner: logo, name, week, lesson count ----------

function banner(title: string, subtitle: string, count: number, accent: string, logo: Uint8Array | null) {
  const LOGO_W = 1500
  const STAT_W = 2300
  const MAIN_W = TABLE_W - LOGO_W - STAT_W
  return new Table({
    width: { size: TABLE_W, type: WidthType.DXA },
    columnWidths: [LOGO_W, MAIN_W, STAT_W],
    visuallyRightToLeft: true,
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [
      new TableRow({
        height: { value: 1050, rule: HeightRule.ATLEAST },
        children: [
          cell(
            logo
              ? [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new ImageRun({ type: "png", data: logo, transformation: { width: 58, height: 58 } })],
                  }),
                ]
              : [],
            { width: LOGO_W, fill: WHITE, borders: "none" },
          ),
          cell(
            [
              para([run(title, { bold: true, color: WHITE, size: 44 })], { align: AlignmentType.START }),
              para([run(subtitle, { color: "E0E7FF", size: 20 })], { align: AlignmentType.START, before: 40 }),
            ],
            { width: MAIN_W, fill: accent, borders: "none" },
          ),
          cell(
            [
              para([run(String(count), { bold: true, color: WHITE, size: 44, ltr: true })]),
              para([run(count === 1 ? "שיעור השבוע" : "שיעורים השבוע", { color: "E0E7FF", size: 18 })]),
            ],
            { width: STAT_W, fill: accent, borders: "none" },
          ),
        ],
      }),
    ],
  })
}

// ---------- Cell content ----------

function teacherCell(b: Booking, lookup: Lookup, shared: boolean): Paragraph[] {
  const group = groupLabel(b)
  const out = [
    para([run(lookup.grade(b.gradeId), { bold: true, size: 22 }), run(group ? `  ·  ${group}` : "", { color: TEXT, size: 18 })]),
    para(
      b.hallId
        ? [run(lookup.hall(b.hallId), { bold: true, color: TEXT, size: 18 })]
        : [run("  מתקן לא נבחר  ", { bold: true, color: "9F1239", size: 16, fill: "FFE4E6" })],
      { before: 20 },
    ),
  ]
  if (shared) {
    out.push(para([run("  ↔ חולק את האולם עם קבוצה נוספת  ", { bold: true, color: BRAND, size: 15, fill: BRAND_SOFT })], { before: 40 }))
  }
  if (b.lessonContent) out.push(para([run(b.lessonContent, { italics: true, color: MUTED, size: 16 })], { before: 30 }))
  return out
}

function hallCell(b: Booking, lookup: Lookup, color: TeacherColor, compact: boolean, divider: boolean): Paragraph[] {
  const group = groupLabel(b)
  const grade = `${lookup.grade(b.gradeId)}${group ? ` · ${group}` : ""}`
  const name = run(lookup.teacher(b.teacherId), { bold: true, size: 21 })
  // Two groups in one cell: dot + teacher + class on one line, a dotted rule above the second group.
  const first = compact
    ? new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: divider ? 50 : 0, after: 0 },
        border: divider ? { top: { style: BorderStyle.DOTTED, size: 6, color: "A5B4FC", space: 3 } } : undefined,
        children: [run("● ", { color: color.hexStrong, size: 20 }), name, run(`   ${grade}`, { color: TEXT, size: 17 })],
      })
    : para([name])
  const out = [first]
  if (!compact) out.push(para([run(grade, { color: TEXT, size: 17 })]))
  if (b.lessonContent) out.push(para([run(b.lessonContent, { italics: true, color: MUTED, size: 15 })]))
  return out
}

// ---------- The timetable ----------

function timetable(
  entity: Entity,
  mode: ExportMode,
  days: Date[],
  hours: LessonHour[],
  week: Booking[],
  notes: DayNote[],
  lookup: Lookup,
  colorOf: (teacherId: string) => TeacherColor,
): Table {
  const dates = days.map(toISODate)
  const mine = week.filter((b) => (mode === "teacher" ? b.teacherId === entity.id : b.hallId === entity.id))
  const noteOf = (date: string) => notes.find((n) => n.date === date)?.note ?? ""
  const hasNotes = dates.some((d) => noteOf(d))

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      height: { value: 600, rule: HeightRule.ATLEAST },
      children: [
        cell([para([run("שעה", { bold: true, color: WHITE, size: 20 })])], { width: TIME_COL, fill: INK }),
        ...days.map((d, i) =>
          cell(
            [
              para([run(`יום ${DAY_NAMES[d.getDay()]}`, { bold: true, color: WHITE, size: 22 })]),
              para([run(format(d, "d/M"), { bold: true, color: WHITE, size: 17, ltr: true })]),
            ],
            { width: DAY_COL, fill: DAY_FILLS[i % DAY_FILLS.length] },
          ),
        ),
      ],
    }),
  ]

  if (hasNotes) {
    rows.push(
      new TableRow({
        tableHeader: true,
        height: { value: 380, rule: HeightRule.ATLEAST },
        children: [
          cell([para([run("הערות", { bold: true, color: NOTE_INK, size: 17 })])], { width: TIME_COL, fill: NOTE_FILL }),
          ...dates.map((date) =>
            cell([para([run(noteOf(date), { bold: true, color: NOTE_INK, size: 17 })])], {
              width: DAY_COL,
              fill: noteOf(date) ? NOTE_FILL : "FFFBEB",
            }),
          ),
        ],
      }),
    )
  }

  hours.forEach((hour, rowIndex) => {
    const zebra = rowIndex % 2 === 1 ? ZEBRA : WHITE
    rows.push(
      new TableRow({
        cantSplit: true,
        height: { value: 620, rule: HeightRule.ATLEAST },
        children: [
          cell(
            [
              para([run(`שיעור ${hour.label}`, { bold: true, color: TIME_INK, size: 20 })]),
              para([run(`${hour.start}–${hour.end}`, { color: TEXT, size: 16, ltr: true })]),
            ],
            { width: TIME_COL, fill: TIME_FILL },
          ),
          ...dates.map((date) => {
            const items = mine.filter((b) => b.date === date && b.hourId === hour.id)
            if (items.length === 0) return cell([], { width: DAY_COL, fill: zebra })

            if (mode === "teacher") {
              const c = colorOf(entity.id)
              const children = items.flatMap((b) =>
                teacherCell(
                  b,
                  lookup,
                  !!b.hallId &&
                    week.some((o) => o.id !== b.id && o.date === b.date && o.hourId === b.hourId && o.hallId === b.hallId),
                ),
              )
              return cell(children, { width: DAY_COL, fill: c.hexBg, topAccent: c.hexStrong })
            }

            if (items.length === 1) {
              const c = colorOf(items[0].teacherId)
              return cell(hallCell(items[0], lookup, c, false, false), { width: DAY_COL, fill: c.hexBg, topAccent: c.hexStrong })
            }
            const children: Paragraph[] = [
              para([run(`  ↔ ${items.length} קבוצות חולקות את האולם  `, { bold: true, color: WHITE, size: 15, fill: BRAND })], {
                after: 30,
              }),
            ]
            items.forEach((b, i) => children.push(...hallCell(b, lookup, colorOf(b.teacherId), true, i > 0)))
            return cell(children, { width: DAY_COL, fill: "F5F3FF", topAccent: BRAND })
          }),
        ],
      }),
    )
  })

  return new Table({
    width: { size: TABLE_W, type: WidthType.DXA },
    columnWidths: [TIME_COL, ...days.map(() => DAY_COL)],
    visuallyRightToLeft: true,
    borders: {
      top: line(),
      bottom: line(),
      left: line(),
      right: line(),
      insideHorizontal: line(),
      insideVertical: line(),
    },
    rows,
  })
}

/** Colour key of the teachers on a facility page. */
function legend(teacherIds: string[], lookup: Lookup, colorOf: (teacherId: string) => TeacherColor) {
  const runs: TextRun[] = [run("מורים:  ", { bold: true, color: TEXT, size: 16 })]
  teacherIds.forEach((id, i) => {
    if (i > 0) runs.push(run("     ", { size: 16 }))
    runs.push(run("● ", { color: colorOf(id).hexStrong, size: 20 }), run(lookup.teacher(id), { bold: true, size: 16 }))
  })
  return para(runs, { align: AlignmentType.START, before: 120 })
}

/**
 * Downloads a Word file with one designed timetable page per teacher or per facility
 * (A4 landscape: a coloured banner, days across, lesson hours down, the day notes
 * under the day names). Teachers / facilities with no lessons that week are left out.
 * Returns the number of pages.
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
  const kind = mode === "teacher" ? "מערכת שעות אישית" : "מערכת שעות מתקן"

  const children: (Paragraph | Table)[] = []
  pages.forEach((entity, i) => {
    const mine = week.filter((b) => keyOf(b) === entity.id)
    const accent = mode === "teacher" ? colorOf(entity.id).hexDeep : BRAND
    if (i > 0) {
      children.push(new Paragraph({ pageBreakBefore: true, spacing: { before: 0, after: 0 }, children: [run("", { size: 2 })] }))
    }
    children.push(
      banner(entity.name, `${kind} · ${range}`, mine.length, accent, logo),
      para([run("", { size: 8 })], { after: 80 }),
      timetable(entity, mode, days, hours, week, notes, lookup, colorOf),
    )
    if (mode === "hall") {
      const ids = [...new Set(mine.map((b) => b.teacherId))].sort((a, b) =>
        lookup.teacher(a).localeCompare(lookup.teacher(b), "he"),
      )
      children.push(legend(ids, lookup, colorOf))
    }
    children.push(
      para([run('שיבוץ מתקנים · צוות חנ"ג · תיכון אור', { color: "94A3B8", size: 14 })], { align: AlignmentType.END, before: 60 }),
    )
  })

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 520, right: MARGIN_X, bottom: 420, left: MARGIN_X },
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
