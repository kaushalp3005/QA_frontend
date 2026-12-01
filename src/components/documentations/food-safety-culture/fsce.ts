// Food Safety Culture Evaluation — "Food Safety Culture Development Plan
// Objectives Evaluation" (W202 CFPLA.C1.P.04a, A185 CFPLB.C1.P.01a), the
// workbook sheet "FOOD SAFETY CULTURE EVALUATION".
//
// One record is one year at one plant. `kpis` holds the sheet's four objective
// rows (department, objective, target and the KPI pages their values come from);
// each row's rating rule and weight are fixed below, by key. Monthly values no
// record supplies are in `performance.entered`, as on Food Safety Objectives.
// Table: backend migrations/create_doc_food_safety_culture_evaluation.sql.

import { periodFor } from '../food-safety-objectives/fso'
import type { PerfKpi, PerfScheme } from '../food-safety-objectives/performance'

export const FSCE_FORM_TYPE = 'food-safety-culture-evaluation'
export const FSCE_BASE = '/documentations/food-safety-culture-evaluation'

/** The sheet's KPIs: rating formulas (column K) and final rounded weights. */
export const FSCE_KPIS: PerfKpi[] = [
  {
    key: 'digital_awareness', label: 'Digital Awareness', department: 'QA/HR', target: '≥90%', targetValue: 90, weight: 0.25, unit: '%',
    ruleText: '5: ≥95% · 4: ≥92% · 3: ≥90% · 2: ≥85% · 1: below',
    rate: (v) => (v >= 95 ? 5 : v >= 92 ? 4 : v >= 90 ? 3 : v >= 85 ? 2 : 1),
  },
  {
    key: 'training_completion', label: 'Training Completion', department: 'QA/HR', target: '100%', weight: 0.25, unit: '%',
    ruleText: '5: 100% · 4: ≥98% · 3: ≥95% · 2: ≥90% · 1: below',
    rate: (v) => (v === 100 ? 5 : v >= 98 ? 4 : v >= 95 ? 3 : v >= 90 ? 2 : 1),
  },
  {
    key: 'training_effectiveness', label: 'Training Effectiveness', department: 'QA/HR', target: '≥80% score ≥3', targetValue: 80, weight: 0.25, unit: '%',
    recordMetric: 'Scored ≥3 %',
    ruleText: '5: ≥90% · 4: ≥85% · 3: ≥80% · 2: ≥70% · 1: below',
    rate: (v) => (v >= 90 ? 5 : v >= 85 ? 4 : v >= 80 ? 3 : v >= 70 ? 2 : 1),
  },
  {
    key: 'gmp_ghp', label: 'GMP/GHP Compliance', department: 'QA', target: '≥85%', targetValue: 85, weight: 0.25, unit: '%',
    recordMetric: 'GMP Score',
    ruleText: '5: ≥95% · 4: ≥90% · 3: ≥85% · 2: ≥80% · 1: below',
    rate: (v) => (v >= 95 ? 5 : v >= 90 ? 4 : v >= 85 ? 3 : v >= 80 ? 2 : 1),
  },
]

export interface FsceRow {
  key: string
  department: string
  objective: string
  target: string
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

/** The sheet's rows, as a new record starts. */
const DEFAULT_ROWS: Record<string, Omit<FsceRow, 'key'>> = {
  digital_awareness: { department: 'QA/HR', objective: 'Digital Awareness (Quiz Participation & Score)', target: '≥90% Participation & ≥80% Score', kpi_docs: [] },
  training_completion: { department: 'QA/HR', objective: 'Food Safety Training Completion', target: '100%', kpi_docs: ['/training/attendance-sheet'] },
  training_effectiveness: { department: 'QA/HR', objective: 'Training Effectiveness (Post Training Score ≥3)', target: '100% (≥80% participants ≥3 score)', kpi_docs: ['/training/attendance-sheet'] },
  gmp_ghp: { department: 'QA', objective: 'GMP/GHP Compliance Score', target: '≥85%', kpi_docs: ['/documentations/gmp-ghp-inspection'] },
}

const str = (v: unknown) => (v == null ? '' : String(v))

/** Always the four KPI rows in sheet order, whatever an older or hand-edited record holds. */
export function normalizeFsce(raw: any): FsceRecord {
  const year = raw?.year ?? new Date().getFullYear()
  const given: any[] = Array.isArray(raw?.kpis) ? raw.kpis : []
  return {
    id: raw?.id,
    year,
    period_label: str(raw?.period_label) || periodFor(year),
    kpis: FSCE_KPIS.map((k) => {
      const g = given.find((x) => x?.key === k.key)
      const d = DEFAULT_ROWS[k.key]
      return g
        ? { key: k.key, department: str(g.department), objective: str(g.objective), target: str(g.target), kpi_docs: Array.isArray(g.kpi_docs) ? g.kpi_docs.map(String) : [] }
        : { key: k.key, ...d, kpi_docs: [...d.kpi_docs] }
    }),
    prepared_by: str(raw?.prepared_by) || 'QC Ex.',
    approved_by: str(raw?.approved_by) || 'FSTL',
    warehouse: raw?.warehouse ?? undefined,
    performance: {
      entered: raw?.performance?.entered && typeof raw.performance.entered === 'object' ? raw.performance.entered : {},
    },
  }
}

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
  formulaText: 'Final Score = (Digital Awareness × 0.25) + (Training Completion × 0.25) + (Training Effectiveness × 0.25) + (GMP/GHP Compliance × 0.25)',
  weightBasis: [
    { kpi: 'Digital Awareness (Quiz Participation & Score)', risks: [3, 3, 3, 4], calc: '22%', final: '25%' },
    { kpi: 'Training Completion', risks: [4, 5, 3, 3], calc: '25%', final: '25%' },
    { kpi: 'Training Effectiveness', risks: [5, 4, 3, 3], calc: '25%', final: '25%' },
    { kpi: 'GMP & GHP Compliance + Behavior', risks: [5, 5, 4, 4], calc: '30%', final: '25%' },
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
    return { rec, docLists: rec.kpis.map((k) => k.kpi_docs) }
  },
}
