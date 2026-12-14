'use client'
import { RowsTable, type Col, type Row } from './viewKit'

/** In-process Quality Check — `rows`: one line per SKU/batch with pass/fail checks. */
const COLS: Col[] = [
  { key: 'sku_name', label: 'SKU', title: true },
  { key: 'batch_no', label: 'Batch no.', title: true },
  { key: 'customer', label: 'Customer' },
  { key: 'physical', label: 'Physical', kind: 'status', center: true },
  { key: 'sensory', label: 'Sensory', kind: 'status', center: true },
  { key: 'seal_check', label: 'Seal', kind: 'status', center: true },
  { key: 'label_check', label: 'Label', kind: 'status', center: true },
  { key: 'accept_reject', label: 'Accept / reject', kind: 'status', center: true },
  { key: 'remarks', label: 'Remarks', kind: 'long' },
  { key: 'checked_by', label: 'Checked by', kind: 'sign' },
  { key: 'verified_by', label: 'Verified by', kind: 'sign' },
]

export default function InprocessQcRecordView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  return <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} stickyFirst />
}
