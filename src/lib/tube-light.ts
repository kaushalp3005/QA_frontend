/**
 * Tube light Monitoring Record (CFPLA.C4.F.69, W202) — reading a saved record,
 * shared by the form, the record view and the print page so all three agree.
 *
 * doc_tube_light_monitoring: `year`, and `rows` of
 *   { location, description, numbers, months: { jan … dec } }
 * plus `month_dates` { jan: "2026-01-05" … } and
 * `month_signoffs` { jan: { checked_by, verified_by } … }.
 */
import { TUBE_LIGHT_LOCATIONS } from '@/config/tubeLightAreas'
import { GB_MONTHS, GB_MONTH_PRINT_LABELS, type GbMonth } from '@/lib/glass-brittle'

// Same twelve columns, Jan → Dec, as W202's other yearly grid (Glass & Brittle).
export const TL_MONTHS = GB_MONTHS
export type TlMonth = GbMonth
export const TL_MONTH_PRINT_LABELS = GB_MONTH_PRINT_LABELS

/** Working / intact. */
export const TL_TICK = '✓'
/** Not working, damaged or missing — note it in Observations. */
export const TL_CROSS = '✕'

export type TlMonthMap = Record<TlMonth, string>

export interface TlRow {
  id: number
  location: string
  description: string
  numbers: string
  months: TlMonthMap
}

export interface TlSignoff {
  checkedBy: string
  verifiedBy: string
}

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
const monthValue = (obj: any, m: TlMonth): unknown => obj?.[m.toLowerCase()] ?? obj?.[m]

export const tlEmptyMonths = (): TlMonthMap =>
  Object.fromEntries(TL_MONTHS.map((m) => [m, ''])) as TlMonthMap

/** A new record's rows: the issued layout, nothing ticked. */
export const tlSeedRows = (): TlRow[] => {
  const out: TlRow[] = []
  TUBE_LIGHT_LOCATIONS.forEach((l) =>
    l.lines.forEach(([description, numbers]) =>
      out.push({ id: out.length + 1, location: l.location, description, numbers, months: tlEmptyMonths() }),
    ),
  )
  return out
}

export function tlRows(record?: Record<string, any> | null): TlRow[] {
  const raw = Array.isArray(record?.rows) ? record!.rows : []
  return raw.map((r: any, i: number) => ({
    id: i + 1,
    location: str(r?.location).trim(),
    description: str(r?.description),
    numbers: str(r?.numbers),
    months: Object.fromEntries(TL_MONTHS.map((m) => [m, str(monthValue(r?.months, m))])) as TlMonthMap,
  }))
}

export const tlMonthDates = (record?: Record<string, any> | null): TlMonthMap =>
  Object.fromEntries(TL_MONTHS.map((m) => [m, str(monthValue(record?.month_dates, m))])) as TlMonthMap

export function tlSignoffs(record?: Record<string, any> | null): Record<TlMonth, TlSignoff> {
  return Object.fromEntries(
    TL_MONTHS.map((m) => {
      const s = monthValue(record?.month_signoffs, m) as any
      return [m, { checkedBy: str(s?.checked_by), verifiedBy: str(s?.verified_by) }]
    }),
  ) as Record<TlMonth, TlSignoff>
}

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
