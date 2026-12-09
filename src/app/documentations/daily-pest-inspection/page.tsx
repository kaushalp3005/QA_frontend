'use client'
import DocListPage from '@/components/documentations/DocListPage'
import { DOC_FORMS } from '@/config/doc-forms'
import { pestMonthLabel, pestSignOffNames } from '@/config/dailyPestAreas'

/**
 * Month and Checked By are worked out from the record: Checked By is signed
 * daily inside the grid now, so the sheet-level column is blank on new records.
 */
function columnValue(column: string, record: Record<string, any>): string | undefined {
  if (column === 'month') return pestMonthLabel(record.month)
  if (column === 'checked_by') return pestSignOffNames(record, 'checked_by').join(', ')
  return undefined
}

export default function Page() {
  return <DocListPage config={DOC_FORMS['daily-pest-inspection']} columnValue={columnValue} />
}
