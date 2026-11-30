'use client'
import DocListPage from '@/components/documentations/DocListPage'
import { DOC_FORMS } from '@/config/doc-forms'

const count = (r: Record<string, any>) => (Array.isArray(r.objectives) ? r.objectives.length : 0)

export default function Page() {
  return (
    <DocListPage
      config={DOC_FORMS['food-safety-objectives']}
      columnValue={(col, r) => (col === 'objective_count' ? `${count(r)} objective${count(r) === 1 ? '' : 's'}` : undefined)}
    />
  )
}
