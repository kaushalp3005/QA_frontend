'use client'

import { DataTable, Sig, asArray, fmtDate, fmtTime, isBlank, pick, scopeOf, text, type Column } from './viewParts'

type Row = Record<string, any>

/**
 * Re-Work / Re-Cycling / Re-Packing `rows`: the printed sheet's 12 columns,
 * stacked into one card per entry on phones. Early rows stored the product as
 * `product_batch` instead of `product_name_batch`.
 */
export default function ReworkRecyclingView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const product = (r: Row) => pick(r, 'product_name_batch', 'product_batch')
  const rows = asArray(record?.rows).filter((r) => !isBlank(r?.date) || !isBlank(product(r)) || !isBlank(r?.reason))

  const columns: Column<Row>[] = [
    { key: 'sr', label: 'Sr', value: (_r, i) => i + 1, render: (r, i) => <span className="text-gray-500">{text(r.sr) || i + 1}</span>, hideInCard: true },
    { key: 'date', label: 'Date', className: 'whitespace-nowrap', render: (r) => fmtDate(r.date) || '—', hideInCard: true },
    { key: 'time', label: 'Time', render: (r) => fmtTime(r.time) || '—', hideInCard: true },
    { key: 'product_name_batch', label: 'Product & batch', className: 'min-w-[150px] font-medium', value: product },
    { key: 'reason', label: 'Reason for rework', className: 'min-w-[140px]' },
    { key: 'qty_to_rework', label: 'Qty to rework', align: 'right' },
    { key: 'product_approval', label: 'Product approval (QA)' },
    { key: 'reworked_product_batch', label: 'Reworked product & batch', className: 'min-w-[150px]' },
    { key: 'total_reworked_qty', label: 'Total reworked qty', align: 'right' },
    { key: 'responsibility', label: 'Responsibility' },
    { key: 'checked_by', label: 'Checked by', align: 'center', render: (r) => <Sig name={r.checked_by} warehouse={warehouse} /> },
    { key: 'verified_by', label: 'Verified by', align: 'center', render: (r) => <Sig name={r.verified_by} warehouse={warehouse} /> },
  ]

  return (
    <DataTable
      rows={rows}
      columns={columns}
      cards
      cardTitle={(r, i) => (
        <span>
          {i + 1}. {fmtDate(r.date) || 'No date'}
          {text(r.time) && <span className="ml-2 font-normal text-gray-500">{fmtTime(r.time)}</span>}
        </span>
      )}
    />
  )
}
