'use client'
import { RowsTable, StatusBadge, isBlank, type Col, type Row } from './viewKit'

/** Monthly GMP Schedule — `rows`: planned vs actual inspection date per month. */
const COLS: Col[] = [
  { key: 'month', label: 'Month', title: true },
  { key: 'planned_date', label: 'Planned date', kind: 'date' },
  { key: 'actual_date', label: 'Actual date', kind: 'date' },
  {
    key: 'status',
    label: 'Status',
    center: true,
    render: (r) =>
      !isBlank(r?.actual_date) ? (
        <StatusBadge value="Done" tone="good" />
      ) : !isBlank(r?.planned_date) ? (
        <StatusBadge value="Planned" tone="neutral" />
      ) : (
        <StatusBadge value="" />
      ),
  },
  { key: 'remarks', label: 'Remarks', kind: 'long' },
]

export default function GmpScheduleView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  const done = rows.filter((r) => !isBlank(r?.actual_date)).length
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-500">
        {done} of {rows.length} months carried out
      </p>
      <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} numbered={false} />
    </div>
  )
}
