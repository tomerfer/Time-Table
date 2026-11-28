// Official school calendar for high schools (חטיבות עליונות), from the Ministry of
// Education director-general circular. Update once a year when the next circular
// is published (and if the ministry changes a date during the year).
//
// Source: "לוח שנת הלימודים תשפ"ז בחטיבות העליונות (לוח החופשות)", notice 0364,
// published 30 March 2026: https://apps.education.gov.il/mankal/Hodaa.aspx?siduri=363

export const SCHOOL_CALENDAR_SOURCE = {
  title: 'חוזר מנכ"ל משרד החינוך · לוח שנת הלימודים תשפ"ז בחטיבות העליונות',
  url: "https://apps.education.gov.il/mankal/Hodaa.aspx?siduri=363",
  year: 'תשפ"ז',
}

/** vacation: no school, booking is blocked. note: a school day with something to know. */
export type CalendarKind = "vacation" | "note"

export type CalendarEntry = {
  from: string // YYYY-MM-DD
  to: string // YYYY-MM-DD, inclusive
  title: string
  kind: CalendarKind
}

const v = (from: string, to: string, title: string): CalendarEntry => ({ from, to, title, kind: "vacation" })
const n = (date: string, title: string): CalendarEntry => ({ from: date, to: date, title, kind: "note" })

export const SCHOOL_CALENDAR: CalendarEntry[] = [
  // Opening and end of the year
  n("2026-09-01", 'פתיחת שנת הלימודים תשפ"ז'),
  n("2027-06-20", "סיום שנת הלימודים בחטיבות העליונות"),
  v("2027-06-21", "2027-08-31", "חופשת הקיץ"),

  // Holidays (no school)
  v("2026-09-11", "2026-09-13", "ראש השנה"),
  v("2026-09-20", "2026-09-21", "יום הכיפורים"),
  v("2026-09-22", "2026-09-24", "חופשה בין יום הכיפורים לסוכות"),
  v("2026-09-25", "2026-10-04", "חג הסוכות"),
  v("2026-12-06", "2026-12-12", "חופשת חנוכה"),
  v("2027-03-23", "2027-03-24", "פורים"),
  v("2027-04-13", "2027-04-28", "חופשת פסח"),
  v("2027-05-12", "2027-05-12", "יום העצמאות"),
  v("2027-05-25", "2027-05-25", 'ל"ג בעומר'),
  v("2027-06-10", "2027-06-11", "חג השבועות"),

  // School days with a note
  n("2026-11-09", "חג הסיגד · יום לימודים עם אירועים"),
  n("2027-06-04", "יום ירושלים · יום לימודים עם אירועים"),

  // Fast days: where teachers and students fast, the school day ends at 13:30
  n("2026-09-14", "צום גדליה · במקום שצמים הלימודים עד 13:30"),
  n("2026-12-20", "עשרה בטבת · במקום שצמים הלימודים עד 13:30"),
  n("2027-03-22", "תענית אסתר · יום לימודים, במקום שצמים עד 13:30"),

  // State memorial days (school days)
  n("2026-10-05", "יום הזיכרון הלאומי לאירועי 7 באוקטובר"),
  n("2026-10-11", 'יום הזיכרון לרחבעם זאבי ז"ל'),
  n("2026-10-22", 'יום הזיכרון ליצחק רבין ז"ל'),
  n("2026-11-16", 'יום הזיכרון לדוד בן גוריון ז"ל'),
  n("2026-12-22", 'ציון יום זאב ז\'בוטינסקי ז"ל'),
  n("2027-03-18", 'יום הזיכרון ליוסף טרומפלדור ז"ל'),
  n("2027-05-04", "יום הזיכרון לשואה ולגבורה"),
  n("2027-05-11", 'יום הזיכרון לחללי צה"ל · הלימודים עד 12:00'),
  n("2027-05-17", 'ציון יום בנימין זאב הרצל ז"ל'),
]

/** All calendar entries that fall on `date` (YYYY-MM-DD). */
export function calendarFor(date: string): CalendarEntry[] {
  return SCHOOL_CALENDAR.filter((e) => e.from <= date && date <= e.to)
}

/** The vacation covering `date`, if school is closed that day. */
export function vacationOn(date: string): CalendarEntry | undefined {
  return SCHOOL_CALENDAR.find((e) => e.kind === "vacation" && e.from <= date && date <= e.to)
}
