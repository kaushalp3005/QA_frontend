'use client'
import DocListPage from '@/components/documentations/DocListPage'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return <DocListPage config={DOC_FORMS['absence-cover']} columnValue={DOC_COLUMN_VALUE} />
}

/** Count of the JSON rows, shown as its own list column. */
function DOC_COLUMN_VALUE(column: string, record: Record<string, any>): string | undefined {
  if (column === 'item_count') {
    const list = record.agenda_items ?? record.rows
    return Array.isArray(list) ? String(list.length) : '0'
  }
  return undefined
}
