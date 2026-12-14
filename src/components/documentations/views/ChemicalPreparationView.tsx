'use client'
import { RowsTable, pick, type Col, type Row } from './viewKit'

/** Chemical Preparation Record — `rows`: one line per chemical made up. */
const COLS: Col[] = [
  { key: 'date', label: 'Date', kind: 'date', title: true },
  { key: 'chemical_name', label: 'Chemical', title: true },
  { key: 'manufacturer', label: 'Manufacturer' },
  { key: 'expiry_date', label: 'Expiry date', kind: 'date' },
  { key: 'qty_chemical', label: 'Qty chemical (ml/g)', kind: 'num', center: true },
  { key: 'qty_water', label: 'Qty water (ml)', kind: 'num', center: true },
  { key: 'dilution_percent', label: 'Dilution %', kind: 'num', center: true, get: (r) => pick(r, 'dilution_percent') },
  { key: 'prepared_by', label: 'Prepared by', kind: 'sign' },
  { key: 'verified_by', label: 'Verified by', kind: 'sign' },
]

export default function ChemicalPreparationView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  return <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} stickyFirst />
}
