// The Food Safety Objectives' performance scheme — the workbook's
// "PERFORMANCE CHECK" sheet (CFPLA.C1.F.11). Food Safety Culture Evaluation has
// its own in components/documentations/food-safety-culture/fsce.ts.

import { FSO_BASE, FSO_FORM_TYPE, normalizeRecord } from './fso'
import { PERF_KPIS, withRecordDocs, type PerfScheme } from './performance'

export const FSO_SCHEME: PerfScheme = {
  formType: FSO_FORM_TYPE,
  base: FSO_BASE,
  label: 'Food Safety Objectives',
  kpis: PERF_KPIS,
  scoringTitle: 'QUARTERLY PERFORMANCE SCORING OF THE OBJECTIVES',
  formulaText: 'Final Score = (GMP × 0.25) + (Training × 0.15) + (Complaints × 0.20) + (Internal Rodent × 0.14) + (External Rodent × 0.06)',
  weightBasis: [
    { kpi: 'GMP Audit Score', risks: [5, 5, 4, 4], calc: '24%', final: '25%' },
    { kpi: 'Training Completion', risks: [4, 4, 3, 3], calc: '19%', final: '15%' },
    { kpi: 'Customer Complaints', risks: [4, 3, 3, 5], calc: '20%', final: '20%' },
    { kpi: 'Pest Control (internal 14% + external 6%)', risks: [5, 5, 3, 4], calc: '23%', final: '20%' },
  ],
  weightDivisor: 75,
  header: () => ({
    company: 'CANDOR FOODS PVT LTD',
    address: 'W202 TTC, Industrial area, MIDC, Khairne, Navi Mumbai, 400710, Maharashtra, India.',
    docName: 'Food Safety Objectives — Performance Check',
    docNo: 'CFPLA.C1.F.11',
    issueDate: '12/01/2023',
    issueNo: '04',
    revDate: '18/04/2026',
    revNo: '02',
  }),
  printHref: (id) => `${FSO_BASE}/print/performance?id=${id}`,
  load: (raw) => {
    const rec = normalizeRecord(raw)
    return { rec, docLists: withRecordDocs(rec.objectives.map((o) => o.kpi_docs), PERF_KPIS) }
  },
}
