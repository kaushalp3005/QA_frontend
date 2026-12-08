// Quarterly performance check for Food Safety Objectives — the workbook's
// "PERFORMANCE CHECK" sheet (CFPLA.C1.F.11), formula for formula.
//
// For each quarter and KPI: average the months that have a value (Excel's
// AVERAGE skips blanks), rate the average 1–5 with the KPI's rule, multiply by
// its weight, and sum. The total maps to Excellent … Poor.
//
// Monthly values come from the records first (KpiValues fetched per objective —
// GMP inspections, complaints, training attendance). Where no record supplies
// one (rodent sightings inside / outside, or a month with no attendance sheet),
// the value entered on the record (`performance.entered`) is used. Each value
// says where it came from.
//
// Training Completion (Objective 2): food safety & hygiene training every month.
// A month with at least one Training Attendance Sheet on a food safety & hygiene
// topic is 100%, a finished month with none is 0% (backend fso_kpi_service.py
// _training, FOOD_SAFETY_HYGIENE_WORDS), so a quarter is the
// share of its months that had training. The year — months with training ÷ 12 ×
// 100 — is the "Annual training completion %" on the objective's monthly sheet.

import type { KpiValues } from './fso'

/** A KPI's key in `performance.entered` — unique within one form's KPI list. */
export type PerfKey = string

export interface PerfKpi {
  key: PerfKey
  label: string
  /** Department column on the sheet. */
  department: string
  target: string
  /** Weight as a fraction (sheet: "Final Rounded Weight %"). */
  weight: number
  /** Fetched metric that supplies the monthly value, when records can. */
  recordMetric?: string
  /**
   * The page the record values come from. Always fetched for the performance
   * check, whether or not an objective lists it under "KPI / Tracking Method".
   */
  recordDoc?: string
  unit?: '%'
  /** Where the trend charts draw the target line, when `target` is not a plain number. */
  targetValue?: number
  /** The sheet's rating formula, as text for the scoring-method panel. */
  ruleText: string
  rate: (avg: number) => number
  /**
   * A second condition the same target sets ("… participation & score >80%"):
   * its own monthly value and rating. The KPI is rated on the lower of the two,
   * so it scores well only when both are met.
   */
  also?: PerfCondition
  /**
   * The quarter's value, when it is not the average of its months. Gets the
   * values of the months that have one and whether the quarter is over; null
   * means no value yet.
   */
  quarterValue?: (values: number[], over: boolean) => number | null
  /** Unit of the quarter's value, when it differs from the months' (`unit`). */
  quarterUnit?: '%'
}

/**
 * The second result of a KPI (see PerfKpi.also). With `rate` it is a condition
 * the KPI must also meet; without, it is recorded next to the KPI's own value
 * but does not change the rating.
 */
export interface PerfCondition {
  /** Key in `performance.entered` for months no record supplies. */
  key: PerfKey
  label: string
  /** One or two words for it under the KPI's own values ("Score 82%"). */
  short: string
  /** Empty when no target is set. */
  target: string
  recordMetric?: string
  /** The page its values come from, when it is not the KPI's own recordDoc. */
  recordDoc?: string
  unit?: '%'
  ruleText: string
  rate?: (avg: number) => number
}

// Rounded so an average like 1.0000000001 still meets the sheet's "=1" tests.
const r6 = (n: number) => Math.round(n * 1e6) / 1e6

export const PERF_KPIS: PerfKpi[] = [
  {
    key: 'gmp', label: 'GMP Audit Score', department: 'Maintenance', target: '>90%', weight: 0.25, recordMetric: 'GMP Score', unit: '%',
    recordDoc: '/documentations/gmp-ghp-inspection',
    ruleText: '5: ≥95% · 4: ≥92% · 3: ≥90% · 2: ≥85% · 1: below',
    rate: (v) => (v >= 95 ? 5 : v >= 92 ? 4 : v >= 90 ? 3 : v >= 85 ? 2 : 1),
  },
  {
    key: 'training', department: 'QC/QA', label: 'Training Completion', target: '100%', weight: 0.15, unit: '%',
    recordMetric: 'Training completion %', recordDoc: '/training/attendance-sheet',
    ruleText: 'Month: food safety & hygiene training held = 100%, none = 0%. Quarter average — 5: 100% · 4: ≥98% · 3: ≥95% · 2: ≥90% · 1: below',
    rate: (v) => (v === 100 ? 5 : v >= 98 ? 4 : v >= 95 ? 3 : v >= 90 ? 2 : 1),
  },
  {
    key: 'complaints', department: 'QC/QA', label: 'Customer Complaints', target: '<2', weight: 0.2, recordMetric: 'Food safety related complaints',
    recordDoc: '/complaints',
    ruleText: '5: 0 · 4: 1 · 3: 2 · 2: ≤4 · 1: more',
    rate: (v) => (v === 0 ? 5 : v === 1 ? 4 : v === 2 ? 3 : v <= 4 ? 2 : 1),
  },
  {
    key: 'rodent_internal', department: 'QC/QA', label: 'Rodent Control (Internal)', target: '0', weight: 0.14,
    ruleText: '5: 0 · 3: 1 · 1: more',
    rate: (v) => (v === 0 ? 5 : v === 1 ? 3 : 1),
  },
  {
    key: 'rodent_external', department: 'QC/QA', label: 'Rodent Control (External)', target: '<5', weight: 0.06,
    ruleText: '5: ≤2 · 4: ≤4 · 3: 5 · 2: ≤7 · 1: more',
    rate: (v) => (v <= 2 ? 5 : v <= 4 ? 4 : v === 5 ? 3 : v <= 7 ? 2 : 1),
  },
]

/** Sheet: "Final Performance Rating Scale". */
export const PERF_LEVELS = [
  { min: 4.5, label: 'Excellent', range: '4.5 – 5.0' },
  { min: 3.5, label: 'Good', range: '3.5 – 4.49' },
  { min: 2.5, label: 'Satisfactory', range: '2.5 – 3.49' },
  { min: 1.5, label: 'Needs Improvement', range: '1.5 – 2.49' },
  { min: -Infinity, label: 'Poor', range: '< 1.5' },
] as const

export const levelFor = (score: number) => PERF_LEVELS.find((l) => score >= l.min)!.label

/** A quarter where some KPI has no value yet gets no level — Excel would show #DIV/0!. */
export const INCOMPLETE = 'Incomplete'

export function levelTone(level: string): string {
  if (level === INCOMPLETE) return 'bg-cream-100 text-ink-500 border-cream-300'
  if (level === 'Excellent') return 'bg-success-50 text-success-700 border-success-200'
  if (level === 'Good') return 'bg-brand-50 text-brand-700 border-brand-200'
  if (level === 'Satisfactory') return 'bg-warning-50 text-warning-700 border-warning-200'
  return 'bg-danger-50 text-danger-700 border-danger-200'
}

export type Entered = Partial<Record<PerfKey, Record<string, string>>>

/** What the scoring needs from a record — Food Safety Objectives and Food Safety Culture Evaluation both have it. */
export interface PerfRecord {
  id?: number
  year: number | string
  warehouse?: string
  performance: { entered: Entered }
}

export interface MonthValue {
  value: number | null
  source: 'records' | 'entered' | null
}

/** A number from "95.30%", "4", " 9 " — null for blank or text. */
export function toNumber(v: unknown): number | null {
  if (v == null) return null
  const s = String(v).replace('%', '').trim()
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return null
  return Number(s)
}

/** A metric's value for month `m` (1–12) from the first fetched list that has one. */
export function recordValue(metric: string, m: number, fetched: KpiValues[]): number | null {
  for (const k of fetched) {
    if (!k.metrics.includes(metric)) continue
    const v = toNumber(k.months[m - 1]?.values[metric])
    if (v != null) return v
  }
  return null
}

/**
 * The page lists to fetch for the performance check: each objective's own
 * KPI pages, plus one list of every KPI's `recordDoc` none of them already has.
 */
export function withRecordDocs(lists: string[][], kpis: PerfKpi[] = PERF_KPIS): string[][] {
  const have = new Set(lists.flat())
  const extra = Array.from(new Set(kpis.flatMap((k) => [k.recordDoc, k.also?.recordDoc]).filter((d): d is string => !!d && !have.has(d))))
  return extra.length ? [...lists, extra] : lists
}

/** Value for one KPI (or its second condition) in month `m` (1–12): records first, then the entered value. */
export function monthValue(kpi: Pick<PerfKpi, 'key' | 'recordMetric'>, m: number, fetched: KpiValues[], entered: Entered): MonthValue {
  if (kpi.recordMetric) {
    const v = recordValue(kpi.recordMetric, m, fetched)
    if (v != null) return { value: v, source: 'records' }
  }
  const e = toNumber(entered[kpi.key]?.[String(m)])
  return e != null ? { value: e, source: 'entered' } : { value: null, source: null }
}

export interface KpiQuarter {
  kpi: PerfKpi
  months: MonthValue[]   // the quarter's three months
  avg: number | null
  /** The KPI's rating: the lower of its own and its second condition's, when it has one. */
  rating: number | null
  weighted: number | null
  /** The second condition's months, average and rating (kpi.also). */
  also?: { months: MonthValue[]; avg: number | null; rating: number | null }
}

export interface QuarterScore {
  quarter: string
  monthNumbers: number[]
  rows: KpiQuarter[]
  total: number
  level: string
  /** KPIs with no value in any month of the quarter — left out of the total. */
  missing: string[]
  /** Every KPI has a value, so `level` is a real rating rather than INCOMPLETE. */
  complete: boolean
}

/** Whether quarter `q` (0–3) of `year` has ended. Without a year, it counts as over. */
export function quarterOver(q: number, year?: number | string, today = new Date()): boolean {
  const y = Number(year)
  if (!year || !Number.isFinite(y)) return true
  return y < today.getFullYear() || (y === today.getFullYear() && q * 3 + 3 <= today.getMonth())
}

export function scoreQuarter(q: number, fetched: KpiValues[], entered: Entered, kpis: PerfKpi[] = PERF_KPIS, year?: number | string): QuarterScore {
  const monthNumbers = [q * 3 + 1, q * 3 + 2, q * 3 + 3]
  const over = quarterOver(q, year)
  const quarterOf = (c: Pick<PerfKpi, 'key' | 'recordMetric' | 'quarterValue'> & { rate?: PerfKpi['rate'] }) => {
    const months = monthNumbers.map((m) => monthValue(c, m, fetched, entered))
    const vals = months.map((x) => x.value).filter((v): v is number => v != null)
    const avg = c.quarterValue
      ? c.quarterValue(vals, over)
      : vals.length ? r6(vals.reduce((a, b) => a + b, 0) / vals.length) : null
    return { months, avg, rating: avg == null || !c.rate ? null : c.rate(avg) }
  }
  const rows: KpiQuarter[] = kpis.map((kpi) => {
    const own = quarterOf(kpi)
    const also = kpi.also ? quarterOf(kpi.also) : undefined
    // Both conditions must be met: rate on the lower. A condition with no value
    // this quarter does not lower the other.
    const rating = own.rating == null ? null : also?.rating == null ? own.rating : Math.min(own.rating, also.rating)
    return { kpi, months: own.months, avg: own.avg, rating, weighted: rating == null ? null : r6(rating * kpi.weight), also }
  })
  const total = r6(rows.reduce((s, r) => s + (r.weighted ?? 0), 0))
  const missing = rows.filter((r) => r.avg == null).map((r) => r.kpi.label)
  return {
    quarter: `Q${q + 1}`,
    monthNumbers,
    rows,
    total,
    level: missing.length ? INCOMPLETE : levelFor(total),
    missing,
    complete: missing.length === 0,
  }
}

/** Bottom of a percent trend chart: 80, or lower (in tens) when a month falls below it. */
export function lowPct(data: { value: number | null }[]): number {
  const min = Math.min(80, ...data.map((d) => d.value).filter((v): v is number => v != null))
  return Math.max(0, Math.floor(min / 10) * 10)
}

export const fmtNum = (v: number | null, unit?: '%') =>
  v == null ? '' : `${Number.isInteger(v) ? v : v.toFixed(2)}${unit ?? ''}`

/** Header block of a printed sheet. */
export interface DocHeader {
  company: string
  address: string
  docName: string
  docNo: string
  issueDate: string
  issueNo: string
  revDate: string
  revNo: string
}

/** The "SCORING METHOD" block of a sheet: how each weight was derived. */
export interface WeightBasisRow { kpi: string; risks: number[]; calc: string; final: string }

export const RISK_SCALE = [
  { s: 5, food: 'Critical (can cause harm/contamination/recall)', comp: 'Legal violation risk', op: 'Stops production', brand: 'Severe reputation damage' },
  { s: 4, food: 'High risk', comp: 'Major non-compliance', op: 'Major disruption', brand: 'High customer dissatisfaction' },
  { s: 3, food: 'Moderate risk', comp: 'Minor non-compliance', op: 'Moderate impact', brand: 'Some complaints' },
  { s: 2, food: 'Low risk', comp: 'Low compliance impact', op: 'Minor disruption', brand: 'Limited visibility' },
  { s: 1, food: 'Negligible', comp: 'No compliance issue', op: 'No impact', brand: 'No impact' },
]

/**
 * Everything the shared performance views (scoring table, Performance tab,
 * print) need to know about one form.
 */
export interface PerfScheme {
  formType: string
  base: string
  label: string
  kpis: PerfKpi[]
  /** Sheet title over the quarterly tables. */
  scoringTitle: string
  formulaText: string
  weightBasis: WeightBasisRow[]
  /** Sum of the risk totals the weights are a share of (75, 60 …). */
  weightDivisor: number
  /** Printed header for a record at `warehouse`. */
  header: (warehouse?: string) => DocHeader
  /** Where the printable performance sheet for record `id` lives. */
  printHref: (id: number) => string
  /** The record, normalised, plus the KPI-page lists to fetch values from (one fetch per list). */
  load: (raw: any) => { rec: PerfRecord; docLists: string[][] }
}
