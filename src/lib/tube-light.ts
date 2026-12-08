/**
 * Tube light Monitoring Record (CFPLA.C4.F.69, W202) — reading a saved record,
 * shared by the form, the record view and the print page so all three agree.
 *
 * A record is one month, checked week by week (migrations/add_tube_light_weekly.sql):
 *   `month` "2026-12" (and `year` 2026), `rows` of
 *   { location, description, numbers, weeks: { w1 … w5 } },
 *   `week_dates` { w1: "2026-12-03" … } and
 *   `week_signoffs` { w1: { checked_by, verified_by } … }.
 *
 * Records filed before that change are one year checked month by month: no
 * `month`, rows carry `months: { jan … dec }`, with `month_dates` and
 * `month_signoffs`. They are still read (and edited) that way, so everything
 * below works on "periods": the weeks of a monthly record or the twelve months
 * of a yearly one.
 */
import { TUBE_LIGHT_LOCATIONS } from '@/config/tubeLightAreas'
import { GB_MONTHS, GB_MONTH_PRINT_LABELS } from '@/lib/glass-brittle'

/** Working / intact. */
export const TL_TICK = '✓'
/** Not working, damaged or missing — note it in Observations. */
export const TL_CROSS = '✕'

export const TL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

/** One column of the grid: a week of a monthly record, or a month of an old yearly one. */
export interface TlPeriod {
  /** Storage key: "w1" … "w5", or "jan" … "dec". */
  key: string
  /** Column heading, e.g. "Week 1" or "Jan". */
  label: string
  /** Days covered, e.g. "01–07 Dec" (weeks only). */
  range?: string
  /** First and last date "YYYY-MM-DD" (weeks only), to bound the date picker. */
  from?: string
  to?: string
}

/** period key → value ("✓" / "✕" / "" for ticks, "YYYY-MM-DD" for dates). */
export type TlMarks = Record<string, string>

export interface TlRow {
  id: number
  location: string
  description: string
  numbers: string
  marks: TlMarks
}

export interface TlSignoff {
  checkedBy: string
  verifiedBy: string
}

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
const pad = (n: number) => String(n).padStart(2, '0')

/** "2026-12" when valid, else "". */
export function tlMonthKey(value: unknown): string {
  const m = /^(\d{4})-(\d{2})/.exec(str(value))
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${m[1]}-${m[2]}` : ''
}

/** "2026-12" → "December 2026". */
export function tlMonthLabel(monthKey: unknown): string {
  const k = tlMonthKey(monthKey)
  if (!k) return ''
  const [y, m] = k.split('-').map(Number)
  return `${TL_MONTH_NAMES[m - 1]} ${y}`
}

/**
 * The weeks of a month, as fixed blocks of days so every month reads the same:
 * Week 1 = 1st–7th, Week 2 = 8th–14th, Week 3 = 15th–21st, Week 4 = 22nd–28th,
 * Week 5 = 29th to month end (no Week 5 in a 28-day February).
 */
export function tlWeeks(monthKey: unknown): TlPeriod[] {
  const k = tlMonthKey(monthKey)
  if (!k) return []
  const [y, m] = k.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const short = GB_MONTHS[m - 1]
  const out: TlPeriod[] = []
  for (let start = 1, i = 1; start <= days; start += 7, i++) {
    const end = Math.min(start + 6, days)
    out.push({
      key: `w${i}`,
      label: `Week ${i}`,
      range: `${pad(start)}–${pad(end)} ${short}`,
      from: `${k}-${pad(start)}`,
      to: `${k}-${pad(end)}`,
    })
  }
  return out
}

/** The twelve months of an old yearly record. */
export const TL_MONTH_PERIODS: TlPeriod[] = GB_MONTHS.map((m) => ({ key: m.toLowerCase(), label: m }))

/** Print heading of a column; the yearly months print as the issued sheet spells them. */
export const tlPrintLabel = (p: TlPeriod): string => {
  const month = GB_MONTHS.find((m) => m.toLowerCase() === p.key)
  return month ? GB_MONTH_PRINT_LABELS[month] : p.label
}

/** A saved record filed the old way: a whole year, checked month by month. */
export const tlIsYearly = (record?: Record<string, any> | null): boolean =>
  !!record && typeof record.id === 'number' && !tlMonthKey(record.month)

/** Columns of a saved record. */
export const tlPeriods = (record?: Record<string, any> | null): TlPeriod[] =>
  tlIsYearly(record) ? TL_MONTH_PERIODS : tlWeeks(record?.month)

/** "December 2026" for a monthly record, "Year 2026" for an old yearly one. */
export const tlPeriodTitle = (record?: Record<string, any> | null): string =>
  tlIsYearly(record) ? `Year ${record?.year ?? '—'}` : tlMonthLabel(record?.month) || '—'

/** Where each layout keeps its ticks, dates and sign-offs. */
export const tlFields = (yearly: boolean) =>
  yearly
    ? { marks: 'months', dates: 'month_dates', signoffs: 'month_signoffs' }
    : { marks: 'weeks', dates: 'week_dates', signoffs: 'week_signoffs' }

/** Keys lower-cased: old records may have saved "Jan" rather than "jan". */
function lowerKeys<T>(obj: unknown, map: (v: unknown) => T): Record<string, T> {
  const out: Record<string, T> = {}
  if (obj && typeof obj === 'object' && !Array.isArray(obj))
    Object.entries(obj as Record<string, unknown>).forEach(([k, v]) => (out[k.toLowerCase()] = map(v)))
  return out
}

/** A new record's rows: the issued layout, nothing ticked. */
export const tlSeedRows = (): TlRow[] => {
  const out: TlRow[] = []
  TUBE_LIGHT_LOCATIONS.forEach((l) =>
    l.lines.forEach(([description, numbers]) =>
      out.push({ id: out.length + 1, location: l.location, description, numbers, marks: {} }),
    ),
  )
  return out
}

export function tlRows(record?: Record<string, any> | null, yearly = tlIsYearly(record)): TlRow[] {
  const raw = Array.isArray(record?.rows) ? record!.rows : []
  const { marks } = tlFields(yearly)
  return raw.map((r: any, i: number) => ({
    id: i + 1,
    location: str(r?.location).trim(),
    description: str(r?.description),
    numbers: str(r?.numbers),
    marks: lowerKeys(r?.[marks], str),
  }))
}

export const tlDates = (record?: Record<string, any> | null, yearly = tlIsYearly(record)): TlMarks =>
  lowerKeys(record?.[tlFields(yearly).dates], str)

export const tlSignoffs = (
  record?: Record<string, any> | null,
  yearly = tlIsYearly(record),
): Record<string, TlSignoff> =>
  lowerKeys(record?.[tlFields(yearly).signoffs], (s: any) => ({
    checkedBy: str(s?.checked_by),
    verifiedBy: str(s?.verified_by),
  }))

const NO_SIGNOFF: TlSignoff = { checkedBy: '', verifiedBy: '' }
export const tlSignoffAt = (signoffs: Record<string, TlSignoff>, key: string): TlSignoff => signoffs[key] ?? NO_SIGNOFF

/** Rows grouped by location, in first-seen order. */
export function tlGroup(rows: TlRow[]): { location: string; rows: TlRow[] }[] {
  const groups: { location: string; rows: TlRow[] }[] = []
  rows.forEach((r) => {
    const g = groups.find((x) => x.location === r.location)
    if (g) g.rows.push(r)
    else groups.push({ location: r.location, rows: [r] })
  })
  return groups
}

/** "2026-10-05" → "05/10/2026"; anything else is returned as typed. */
export function tlFmtDate(value?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(value))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : str(value)
}
