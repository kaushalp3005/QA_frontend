'use client'
import { RowsTable, type Col, type Row } from './viewKit'

/** In-process QC — After Processing (A185) — `rows`: one line per product/batch. */
const COLS: Col[] = [
  { key: 'product_name', label: 'Product', title: true },
  { key: 'batch_no', label: 'Batch no.', title: true },
  { key: 'customer', label: 'Customer' },
  { key: 'rm_moisture', label: 'RM moisture %', kind: 'num', center: true },
  { key: 'salinity', label: 'Salinity %', kind: 'num', center: true },
  { key: 'preheater_moisture', label: 'Pre-heater moisture %', kind: 'num', center: true },
  { key: 'preheater_salt', label: 'Pre-heater salt %', kind: 'num', center: true },
  { key: 'puffer_moisture', label: 'Puffer / oven moisture %', kind: 'num', center: true },
  { key: 'puffer_salt', label: 'Puffer / oven salt %', kind: 'num', center: true },
  { key: 'checked_by', label: 'Checked by', kind: 'sign' },
  { key: 'verified_by', label: 'Verified by', kind: 'sign' },
]

export default function InprocessQcAfterProcessingView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  return <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} stickyFirst />
}
