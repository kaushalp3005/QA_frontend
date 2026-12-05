// Food Safety Objectives (CFPLA.C1.F.11 / .11a) — record shape and helpers shared
// by the form, the Display view and the print page.
//
// One record is one year. `objectives` holds the Display sheet's rows; each row
// carries its own monthly tracking sheet ("Objective N-<year>") in `tracking`.
// Shape documented in backend migrations/create_doc_food_safety_objectives.sql.

import { DOCS } from '@/config/documentation-cards'
import { DOC_FORMS } from '@/config/doc-forms'

export const FSO_FORM_TYPE = 'food-safety-objectives'
export const FSO_BASE = '/documentations/food-safety-objectives'

export const CONCLUSIONS = ['Achieved', 'Partial Achieved', 'Not Achieved'] as const
export type Conclusion = '' | (typeof CONCLUSIONS)[number]

export const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const
export type Quarter = (typeof QUARTERS)[number]

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export interface FsoMonth {
  date: string                  // the "Month:" date on the sheet, YYYY-MM-DD or ''
  values: Record<string, string> // metric label -> recorded value
  planned_completion: string
  conclusion: Conclusion
  remarks: string
  action_status: string         // "Action Plan" column (or corrective action taken)
  signature: string
  reviewed_by: string
}

export interface FsoTracking {
  department_process: string
  objective_owner: string
  target_date: string
  metrics: string[]
  quarters: Record<Quarter, { action_plan: string; responsibility: string }>
  months: FsoMonth[]            // always 12, January first
  conclusion: string
  prepared_by: string
  verified_by: string
  action_label: string          // header of the action column on the printed sheet
}

export interface FsoObjective {
  department: string
  objective: string
  target: string
  responsibility: string
  kpi_docs: string[]            // hrefs of the documentation pages the KPI is tracked on
  kpi_notes: string
  action_plan: string
  rating_criteria: string
  tracking: FsoTracking
}

export interface FsoRecord {
  id?: number
  year: number | string
  period_label: string
  objectives: FsoObjective[]
  hbod_name: string
  signed_date: string
  prepared_by: string
  approved_by: string
  warehouse?: string
  /** Performance check: monthly values no record supplies, per KPI (see performance.ts). */
  performance: { entered: Record<string, Record<string, string>> }
}

/** The Display sheet's columns, in order — also the block titles on the form. */
export const PARAMETERS: { key: keyof Omit<FsoObjective, 'tracking' | 'kpi_docs' | 'kpi_notes'> | 'kpi'; label: string }[] = [
  { key: 'department', label: 'Department' },
  { key: 'objective', label: 'Objective' },
  { key: 'target', label: 'Target' },
  { key: 'responsibility', label: 'Responsibility' },
  { key: 'kpi', label: 'KPI / Tracking Method' },
  { key: 'action_plan', label: 'Action Plan' },
  { key: 'rating_criteria', label: 'Rating Criteria' },
]

export const blankMonth = (): FsoMonth => ({
  date: '', values: {}, planned_completion: '', conclusion: '', remarks: '',
  action_status: '', signature: '', reviewed_by: '',
})

export const blankObjective = (year: number | string): FsoObjective => ({
  department: '', objective: '', target: '', responsibility: '',
  kpi_docs: [], kpi_notes: '', action_plan: '', rating_criteria: '',
  tracking: {
    department_process: '', objective_owner: '',
    target_date: year ? `${year}-12-01` : '',
    metrics: ['Target (%)', 'Actual Score (%)'],
    quarters: { Q1: { action_plan: '', responsibility: '' }, Q2: { action_plan: '', responsibility: '' }, Q3: { action_plan: '', responsibility: '' }, Q4: { action_plan: '', responsibility: '' } },
    months: Array.from({ length: 12 }, blankMonth),
    conclusion: '', prepared_by: 'FST', verified_by: 'FSTL', action_label: 'Action Plan',
  },
})

const str = (v: unknown) => (v == null ? '' : String(v))

/** Fill any field an older or hand-edited record is missing, so the UI never sees undefined. */
export function normalizeObjective(raw: any, year: number | string): FsoObjective {
  const base = blankObjective(year)
  const t = raw?.tracking ?? {}
  const months: FsoMonth[] = Array.from({ length: 12 }, (_, i) => {
    const m = Array.isArray(t.months) ? t.months[i] : null
    return {
      ...blankMonth(),
      ...(m ?? {}),
      values: { ...(m?.values ?? {}) },
      conclusion: (CONCLUSIONS as readonly string[]).includes(m?.conclusion) ? m.conclusion : '',
    }
  })
  const quarters = { ...base.tracking.quarters }
  for (const q of QUARTERS) quarters[q] = { action_plan: str(t.quarters?.[q]?.action_plan), responsibility: str(t.quarters?.[q]?.responsibility) }
  return {
    department: str(raw?.department),
    objective: str(raw?.objective),
    target: str(raw?.target),
    responsibility: str(raw?.responsibility),
    kpi_docs: Array.isArray(raw?.kpi_docs) ? raw.kpi_docs.map(String) : [],
    kpi_notes: str(raw?.kpi_notes),
    action_plan: str(raw?.action_plan),
    rating_criteria: str(raw?.rating_criteria),
    tracking: {
      ...base.tracking,
      department_process: str(t.department_process),
      objective_owner: str(t.objective_owner),
      target_date: str(t.target_date) || base.tracking.target_date,
      metrics: Array.isArray(t.metrics) ? t.metrics.map(String) : base.tracking.metrics,
      quarters,
      months,
      conclusion: str(t.conclusion),
      prepared_by: str(t.prepared_by) || 'FST',
      verified_by: str(t.verified_by) || 'FSTL',
      action_label: str(t.action_label) || 'Action Plan',
    },
  }
}

export function normalizeRecord(raw: any): FsoRecord {
  const year = raw?.year ?? new Date().getFullYear()
  return {
    id: raw?.id,
    year,
    period_label: str(raw?.period_label) || periodFor(year),
    objectives: Array.isArray(raw?.objectives) ? raw.objectives.map((o: any) => normalizeObjective(o, year)) : [],
    hbod_name: str(raw?.hbod_name),
    signed_date: str(raw?.signed_date).slice(0, 10),
    prepared_by: str(raw?.prepared_by) || 'FSTL',
    approved_by: str(raw?.approved_by) || 'CEO',
    warehouse: raw?.warehouse ?? undefined,
    performance: {
      entered: raw?.performance?.entered && typeof raw.performance.entered === 'object' ? raw.performance.entered : {},
    },
  }
}

export const periodFor = (year: number | string) => (year ? `Jan ${year} – Dec ${year}` : '')

export const quarterOf = (monthIndex: number): Quarter => QUARTERS[Math.floor(monthIndex / 3)]

/** YYYY-MM-DD -> DD/MM/YYYY; anything else is shown as typed. */
export function fmtDate(d?: string | null): string {
  if (!d) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d
}

export interface KpiOption { href: string; label: string; group: string }

/**
 * Choices for "KPI / Tracking Method": every documentation card, the training
 * registers, and the complaint log. Stored by href, so a choice links straight
 * to the records it is tracked on.
 */
export const KPI_OPTIONS: KpiOption[] = [
  // Not the scored forms themselves (Food Safety Objectives, Food Safety Culture Evaluation).
  ...DOCS.filter((d) => d.href !== FSO_BASE && d.href !== '/documentations/food-safety-culture-evaluation').map((d) => ({ href: d.href, label: d.title, group: 'Documentations' })),
  ...Object.values(DOC_FORMS)
    .filter((f) => f.basePath === '/training')
    .map((f) => ({ href: `/training/${f.routeSlug}`, label: f.label, group: 'Training' })),
  // Not a registry form: its values are the culture questionnaires (1–4) filled on the public link.
  { href: '/training/questionnaire', label: 'Food Safety Culture Survey (questionnaires)', group: 'Training' },
  { href: '/complaints', label: 'Customer Complaints', group: 'Other records' },
]

export const kpiLabel = (href: string) => KPI_OPTIONS.find((o) => o.href === href)?.label ?? href

/** Tailwind classes for a conclusion badge. */
export function conclusionTone(c: Conclusion): string {
  if (c === 'Achieved') return 'bg-success-50 text-success-700 border-success-200'
  if (c === 'Partial Achieved') return 'bg-warning-50 text-warning-700 border-warning-200'
  if (c === 'Not Achieved') return 'bg-danger-50 text-danger-700 border-danger-200'
  return 'bg-cream-100 text-ink-400 border-cream-300'
}

/** Month-by-month values counted from an objective's KPI pages (see docsApi.fsoKpiValues). */
export interface KpiValues {
  metrics: string[]
  months: { date: string; values: Record<string, string> }[]
  sources: { href: string; kind: string }[]
}

export const EMPTY_KPI: KpiValues = { metrics: [], months: Array.from({ length: 12 }, () => ({ date: '', values: {} })), sources: [] }

/** The objective's target on one line — the "Target" row under the fetched values. */
export const targetText = (o: FsoObjective) => o.target.split('\n').map((l) => l.trim()).filter(Boolean).join(' ')
