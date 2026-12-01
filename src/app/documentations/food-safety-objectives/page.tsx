'use client'
import PerfListPage from '@/components/documentations/food-safety-objectives/PerfListPage'
import { FSO_SCHEME } from '@/components/documentations/food-safety-objectives/schemes'
import { DOC_FORMS } from '@/config/doc-forms'

const count = (r: Record<string, any>) => (Array.isArray(r.objectives) ? r.objectives.length : 0)

/** Food Safety Objectives: Records and Performance (PERFORMANCE CHECK sheet) tabs. */
export default function Page() {
  return (
    <PerfListPage
      config={DOC_FORMS['food-safety-objectives']}
      scheme={FSO_SCHEME}
      columnValue={(col, r) => (col === 'objective_count' ? `${count(r)} objective${count(r) === 1 ? '' : 's'}` : undefined)}
    />
  )
}
