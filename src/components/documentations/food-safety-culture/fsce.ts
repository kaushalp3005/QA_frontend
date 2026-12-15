// Food Safety Culture Evaluation — "Food Safety Culture Development Plan
// Objectives Evaluation" (W202 CFPLA.C1.P.04a, A185 CFPLB.C1.P.01a), the
// workbook sheet "FOOD SAFETY CULTURE EVALUATION".
//
// One record is one year at one plant. `kpis` holds the four objective rows
// (department, objective, target, measurement frequency and the KPI pages their
// values come from); each row's rating rule and weight are fixed below, by key.
// The measurement set is the "Measurable Targets & KPIs" table:
//
//   Culture metric / KPI                    Minimum target                  Frequency                  Responsible
//   Annual Culture Survey Participation     >90 participation & score >80%  Monthly (20 participants)  HR/Quality
//   Training Effectiveness                  80% participants & >3 score     Quarterly                  HR/Quality
//   Training Completion                     100%                            Quarterly                  HR/Quality
//     (100% = at least 1 training related to food safety culture in the quarter)
//   Repeated NC in Monthly GMP & GHP        at most 1 repeated NC a month   Monthly                    HR/Quality
//   Inspection
//     (two results a month: the repeated NC count — NCs of the month's GMP & GHP
//      inspections that are the exact same NC as one raised earlier in the year
//      at the same plant; a month with 0 or 1 scores 100%, more scores 0% — and
//      the behavioural score = daily cleaning checklist, <5 NC on average over
//      the floors observed). The user's rule, 2026-12-15; it replaced the GMP &
//      GHP score (>85%) this row was rated on before.
//
// Every value comes from the records (culture questionnaires, Training
// Attendance Sheets, GMP/GHP inspections — see the backend's fso_kpi_service.py).
// A month no record covers can be entered on the record (`performance.entered`),
// as on Food Safety Objectives.
// Table: backend migrations/create_doc_food_safety_culture_evaluation.sql.

import { periodFor } from '../food-safety-objectives/fso'
import { withRecordDocs, type PerfKpi, type PerfScheme } from '../food-safety-objectives/performance'

export const FSCE_FORM_TYPE = 'food-safety-culture-evaluation'
export const FSCE_BASE = '/documentations/food-safety-culture-evaluation'

const SURVEY_DOC = '/training/questionnaire'
const ATTENDANCE_DOC = '/training/attendance-sheet'
const GMP_DOC = '/documentations/gmp-ghp-inspection'
const CLEANING_DOC = '/documentations/dailycleaningchecklist'
/**
 * Record source of the repeated NC count (backend fso_kpi_service.py
 * _gmp_repeated_nc). Not a page: only fetched, never listed under
 * "KPI / Tracking Method", which keeps the GMP & GHP Inspection page.
 */
const REPEAT_NC_SOURCE = '/documentations/gmp-ghp-inspection/repeated-nc'

/** A month's repeated NC count as a score: 0 or 1 = 100%, more = 0% (target at most 1 a month). */
export const repeatNcScore = (count: number) => (count <= 1 ? 100 : 0)

/**
 * The four KPIs, in the table's order: rating formulas and final rounded
 * weights. Keys are what saved records use, so they stay as they were
 * (`digital_awareness` is the culture survey). The internal-audit row was
 * `gmp_ghp` while it was rated on the GMP & GHP score; it is `repeat_nc` since
 * it counts repeated NCs, so the scores entered under `gmp_ghp` are never read
 * as counts (they stay in the record, unused).
 */
export const FSCE_KPIS: PerfKpi[] = [
  {
    key: 'digital_awareness', label: 'Annual Culture Survey Participation', department: 'HR/Quality', target: '>90%', targetValue: 90, weight: 0.25, unit: '%',
    recordMetric: 'Survey participation %', recordDoc: SURVEY_DOC,
    ruleText: 'Participation (people surveyed ÷ 20 a month) 5: ≥95% · 4: ≥92% · 3: ≥90% · 2: ≥85% · 1: below. Score 5: ≥90% · 4: ≥85% · 3: ≥80% · 2: ≥70% · 1: below. Rated on the lower of the two',
    rate: (v) => (v >= 95 ? 5 : v >= 92 ? 4 : v >= 90 ? 3 : v >= 85 ? 2 : 1),
    also: {
      key: 'survey_score', label: 'Survey score', short: 'Score', target: '>80%', unit: '%', recordMetric: 'Survey score %',
      ruleText: '5: ≥90% · 4: ≥85% · 3: ≥80% · 2: ≥70% · 1: below',
      rate: (v) => (v >= 90 ? 5 : v >= 85 ? 4 : v >= 80 ? 3 : v >= 70 ? 2 : 1),
    },
  },
  {
    // The Training Attendance Sheet's Effectiveness Scoring column (out of 5,
    // scored at the 15/30-day check): share of scored participants above 3, the
    // sheet's own pass mark. Months stay blank until effectiveness is scored.
    key: 'training_effectiveness', label: 'Training Effectiveness', department: 'HR/Quality', target: '≥80% scoring >3', targetValue: 80, weight: 0.25, unit: '%',
    recordMetric: 'Effectiveness >3 %', recordDoc: ATTENDANCE_DOC,
    ruleText: 'Share of participants whose effectiveness score (attendance sheet) is above 3 out of 5 — 5: ≥90% · 4: ≥85% · 3: ≥80% · 2: ≥70% · 1: below',
    rate: (v) => (v >= 90 ? 5 : v >= 85 ? 4 : v >= 80 ? 3 : v >= 70 ? 2 : 1),
  },
  {
    // 100% = at least one training related to food safety culture in the
    // quarter. Months show how many were held (Training Attendance Sheets whose
    // topic mentions culture); the quarter is 100% with one or more, 0% once it
    // is over with none, and has no value while it runs without one yet.
    key: 'training_completion', label: 'Training Completion', department: 'HR/Quality', target: '1 per quarter', weight: 0.25,
    recordMetric: 'Food safety culture trainings', recordDoc: ATTENDANCE_DOC,
    quarterValue: (vals, over) => (vals.some((v) => v >= 1) ? 100 : over && vals.length ? 0 : null),
    quarterUnit: '%',
    ruleText: 'At least 1 food safety culture training in the quarter (attendance sheet topic mentions "culture") = 100% → 5 · none = 0% → 1',
    rate: (v) => (v === 100 ? 5 : v >= 98 ? 4 : v >= 95 ? 3 : v >= 90 ? 2 : 1),
  },
  {
    // Two results a month: the repeated NC count (GMP & GHP inspections, at
    // most 1 a month) and the behavioural score (Daily Cleaning Checklist: NCs
    // averaged over the floors observed, target <5). Rated on the lower of the
    // two. A month's count scores 100% at 0 or 1 and 0% above; the quarter is
    // the average of its months' scores. The behavioural scale follows the
    // workbook's "<5" count rule (external rodents), with 3 for any average
    // under 5.
    key: 'repeat_nc', label: 'Repeated NC in Monthly GMP & GHP Inspection', department: 'HR/Quality', target: '≤1 per month', targetValue: 1, weight: 0.25,
    recordMetric: 'Repeated NCs', recordDoc: REPEAT_NC_SOURCE,
    quarterValue: (vals) => (vals.length ? Math.round((vals.reduce((s, v) => s + repeatNcScore(v), 0) / vals.length) * 100) / 100 : null),
    quarterUnit: '%',
    ruleText: 'Each month: the NCs of that month\'s GMP & GHP inspections that are the exact same NC as one raised in an earlier inspection of the year at this plant. 0 or 1 = 100%, more than 1 = 0%. Quarter (average of its months) 5: 100% · 4: ≥98% · 3: ≥95% · 2: ≥90% · 1: below. Behavioural score (daily cleaning checklist: average NCs per floor observed) 5: ≤2 · 4: ≤4 · 3: under 5 · 2: ≤7 · 1: more. Rated on the lower of the two',
    rate: (v) => (v === 100 ? 5 : v >= 98 ? 4 : v >= 95 ? 3 : v >= 90 ? 2 : 1),
    also: {
      key: 'behavioural_score', label: 'Behavioural score (avg NC per floor)', short: 'Avg NC', target: '<5',
      recordMetric: 'Avg NC per floor', recordDoc: CLEANING_DOC,
      ruleText: '5: ≤2 · 4: ≤4 · 3: under 5 · 2: ≤7 · 1: more',
      rate: (v) => (v <= 2 ? 5 : v <= 4 ? 4 : v < 5 ? 3 : v <= 7 ? 2 : 1),
    },
  },
]

export interface FsceRow {
  key: string
  department: string
  objective: string
  target: string
  /** Measurement frequency, as written on the sheet. */
  frequency: string
  kpi_docs: string[]   // hrefs of the pages the KPI is tracked on
}

export interface FsceRecord {
  id?: number
  year: number | string
  period_label: string
  kpis: FsceRow[]
  prepared_by: string
  approved_by: string
  warehouse?: string
  performance: { entered: Record<string, Record<string, string>> }
}

type RowText = Omit<FsceRow, 'key'>

/** The rows as a new record starts — the "Measurable Targets & KPIs" table. */
const DEFAULT_ROWS: Record<string, RowText> = {
  digital_awareness: { department: 'HR/Quality', objective: 'Annual Culture Survey Participation', target: '>90% participation & score >80%', frequency: 'Monthly (20 participants)', kpi_docs: [SURVEY_DOC] },
  training_effectiveness: { department: 'HR/Quality', objective: 'Training Effectiveness', target: '80% participants & >3 score', frequency: 'Quarterly', kpi_docs: [ATTENDANCE_DOC] },
  training_completion: { department: 'HR/Quality', objective: 'Training Completion (1 training related to food safety culture every quarter)', target: '100%', frequency: 'Quarterly', kpi_docs: [ATTENDANCE_DOC] },
  repeat_nc: {
    department: 'HR/Quality',
    objective: 'Repeated NC in Monthly GMP & GHP Inspection — the same NC raised again in a later inspection of the year (at most 1 a month); behavioural score: daily cleaning checklist, NCs of all floors observed month-wise',
    target: '≤1 repeated NC per month & behavioural score <5 NC on average',
    frequency: 'Monthly',
    kpi_docs: [GMP_DOC, CLEANING_DOC],
  },
}

/** A saved row's key, for rows saved before a KPI's key changed. */
const FORMER_KEYS: Record<string, string> = { repeat_nc: 'gmp_ghp' }

/**
 * The defaults records were made with before the table above. A saved field
 * still holding one of these was never edited, so it is shown (and saved) as
 * the current default; anything typed in is kept as it is.
 */
const OLD_DEFAULTS: Record<string, Partial<RowText>[]> = {
  digital_awareness: [{ department: 'QA/HR', objective: 'Digital Awareness (Quiz Participation & Score)', target: '≥90% Participation & ≥80% Score', kpi_docs: [] }],
  training_completion: [{ department: 'QA/HR', objective: 'Food Safety Training Completion', target: '100%', kpi_docs: [ATTENDANCE_DOC] }],
  training_effectiveness: [{ department: 'QA/HR', objective: 'Training Effectiveness (Post Training Score ≥3)', target: '100% (≥80% participants ≥3 score)', kpi_docs: [ATTENDANCE_DOC] }],
  repeat_nc: [
    { department: 'QA', objective: 'GMP/GHP Compliance Score', target: '≥85%', kpi_docs: [GMP_DOC] },
    // While the row was rated on the GMP & GHP score (key gmp_ghp).
    {
      objective: 'Repeat Internal Audit Non-Conformances — audit score: monthly GMP & GHP score; behavioural score: daily cleaning checklist, NCs of all floors observed month-wise',
      target: '>85% GMP & GHP score & behavioural score <5 NC on average',
    },
  ],
}

const str = (v: unknown) => (v == null ? '' : String(v))

/** Always the four KPI rows in the table's order, whatever an older or hand-edited record holds. */
export function normalizeFsce(raw: any): FsceRecord {
  const year = raw?.year ?? new Date().getFullYear()
  const given: any[] = Array.isArray(raw?.kpis) ? raw.kpis : []
  return {
    id: raw?.id,
    year,
    period_label: str(raw?.period_label) || periodFor(year),
    kpis: FSCE_KPIS.map((k) => {
      const g = given.find((x) => x?.key === k.key) ?? given.find((x) => FORMER_KEYS[k.key] && x?.key === FORMER_KEYS[k.key])
      const d = DEFAULT_ROWS[k.key]
      if (!g) return { key: k.key, ...d, kpi_docs: [...d.kpi_docs] }
      const olds = OLD_DEFAULTS[k.key] ?? []
      const text = (f: 'department' | 'objective' | 'target') => {
        const v = str(g[f])
        return olds.some((o) => o[f] === v) ? d[f] : v
      }
      const docs: string[] = Array.isArray(g.kpi_docs) ? g.kpi_docs.map(String) : []
      return {
        key: k.key,
        department: text('department'),
        objective: text('objective'),
        target: text('target'),
        frequency: g.frequency == null ? d.frequency : str(g.frequency),
        kpi_docs: olds.some((o) => o.kpi_docs && docs.join('|') === o.kpi_docs.join('|')) ? [...d.kpi_docs] : docs,
      }
    }),
    prepared_by: str(raw?.prepared_by) || 'QC Ex.',
    approved_by: str(raw?.approved_by) || 'FSTL',
    warehouse: raw?.warehouse ?? undefined,
    performance: {
      entered: raw?.performance?.entered && typeof raw.performance.entered === 'object' ? raw.performance.entered : {},
    },
  }
}

/**
 * The KPI-page lists to fetch values from: each row's own pages, plus the page
 * every KPI's value comes from, so a row whose pages were cleared still scores.
 */
export const fsceDocLists = (rec: FsceRecord) => withRecordDocs(rec.kpis.map((k) => k.kpi_docs), FSCE_KPIS)

// Document header per plant — the sheet carries both blocks side by side.
const HEADER_BY_PLANT = {
  W202: { docNo: 'CFPLA.C1.P.04a', revDate: '25/09/2025' },
  A185: { docNo: 'CFPLB.C1.P.01a', revDate: '18/03/2026' },
}

export const FSCE_SCHEME: PerfScheme = {
  formType: FSCE_FORM_TYPE,
  base: FSCE_BASE,
  label: 'Food Safety Culture Evaluation',
  kpis: FSCE_KPIS,
  scoringTitle: 'QUARTER PERFORMANCE SCORING OF THE OBJECTIVES (FOOD SAFETY CULTURE OBJECTIVE)',
  formulaText: 'Final Score = (Culture Survey Participation × 0.25) + (Training Effectiveness × 0.25) + (Training Completion × 0.25) + (Repeated NC in Monthly GMP & GHP Inspection × 0.25)',
  weightBasis: [
    { kpi: 'Annual Culture Survey Participation (participation & score)', risks: [3, 3, 3, 4], calc: '22%', final: '25%' },
    { kpi: 'Training Effectiveness', risks: [5, 4, 3, 3], calc: '25%', final: '25%' },
    { kpi: 'Training Completion', risks: [4, 5, 3, 3], calc: '25%', final: '25%' },
    { kpi: 'Repeated NC in Monthly GMP & GHP Inspection', risks: [5, 5, 4, 4], calc: '30%', final: '25%' },
  ],
  weightDivisor: 60,
  header: (warehouse) => {
    const plant = warehouse === 'A185' ? HEADER_BY_PLANT.A185 : HEADER_BY_PLANT.W202
    return {
      company: 'CANDOR FOODS PVT LTD',
      address: warehouse === 'A185' ? '' : 'W202 TTC, Industrial area, MIDC, Khairne, Navi Mumbai, 400710, Maharashtra, India.',
      docName: 'Food Safety Culture Development Plan Objectives Evaluation',
      docNo: plant.docNo,
      issueDate: '11/01/2017',
      issueNo: '2',
      revDate: plant.revDate,
      revNo: '1',
    }
  },
  printHref: (id) => `${FSCE_BASE}/print?id=${id}`,
  load: (raw) => {
    const rec = normalizeFsce(raw)
    return { rec, docLists: fsceDocLists(rec) }
  },
}
