'use client'
import { RowsTable, StatusBadge, fmtDate, isBlank, type Col, type Row } from './viewKit'

/** First Aid Box Record — `rows`: items issued from each box. */
const today = () => new Date().toISOString().slice(0, 10)

const COLS: Col[] = [
  { key: 'item_name', label: 'Item', title: true },
  { key: 'box_no', label: 'Box no.', center: true },
  { key: 'quantity_issued', label: 'Qty issued', kind: 'num', center: true },
  { key: 'issue_date', label: 'Issue date', kind: 'date' },
  {
    key: 'expiry_date',
    label: 'Expiry date',
    render: (r) => {
      const v = r?.expiry_date
      if (isBlank(v)) return <StatusBadge value="" />
      const expired = /^\d{4}-\d{2}-\d{2}/.test(String(v)) && String(v).slice(0, 10) < today()
      return expired ? <StatusBadge value={v} tone="bad" label={`${fmtDate(v)} · expired`} /> : <span className="whitespace-nowrap">{fmtDate(v)}</span>
    },
  },
  { key: 'responsible_person', label: 'Responsible person' },
]

export default function FirstAidBoxView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  return <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} />
}
