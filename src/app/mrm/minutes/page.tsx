'use client'
import DocListPage from '@/components/documentations/DocListPage'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return <DocListPage config={DOC_FORMS['mrm-minutes']} columnValue={DOC_COLUMN_VALUE} />
}

/** Counts of the JSON rows, shown as their own list columns. */
function DOC_COLUMN_VALUE(column: string, record: Record<string, any>): string | undefined {
  if (column === 'item_count') return Array.isArray(record.minutes_items) ? String(record.minutes_items.length) : '0'
  if (column === 'output_count') return Array.isArray(record.outputs) ? String(record.outputs.length) : '0'
  return undefined
}
