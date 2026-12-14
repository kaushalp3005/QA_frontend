'use client'

import { Badge, DataTable, Sig, asArray, fmtDate, isBlank, pick, scopeOf, text, type Column } from './viewParts'

type Row = Record<string, any>

/**
 * Water Analysis `rows` (one sample per row, often a month of them): 11 columns
 * with the date pinned on the left, Appearance / Turbidity / Sensory as badges,
 * and sign-offs as signatures. Stacked cards on phones. Older rows stored TDS
 * as `tds_ppm`.
 */
export default function WaterAnalysisView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const rows = asArray(record?.rows).filter((r) =>
    ['date', 'sampling_location', 'tds', 'tds_ppm', 'ph', 'appearance'].some((k) => !isBlank(r?.[k])),
  )

  const columns: Column<Row>[] = [
    { key: 'date', label: 'Date', className: 'whitespace-nowrap font-medium', render: (r) => fmtDate(r.date) || '—', hideInCard: true },
    { key: 'sampling_location', label: 'Sampling location', className: 'min-w-[120px]', hideInCard: true },
    { key: 'water_type', label: 'Type' },
    { key: 'appearance', label: 'Appearance', align: 'center', render: (r) => <Badge value={r.appearance} /> },
    { key: 'turbidity', label: 'Turbidity', align: 'center', render: (r) => <Badge value={r.turbidity} /> },
    { key: 'sensory', label: 'Sensory', align: 'center', render: (r) => <Badge value={r.sensory} /> },
    { key: 'tds', label: 'TDS (ppm)', align: 'right', value: (r) => pick(r, 'tds', 'tds_ppm') },
    { key: 'ph', label: 'pH', align: 'right' },
    { key: 'remark', label: 'Remark', hideIfEmpty: true },
    { key: 'checked_by', label: 'Checked by', align: 'center', render: (r) => <Sig name={r.checked_by} warehouse={warehouse} /> },
    { key: 'verified_by', label: 'Verified by', align: 'center', render: (r) => <Sig name={r.verified_by} warehouse={warehouse} /> },
  ]

  return (
    <DataTable
      rows={rows}
      columns={columns}
      stickyFirst
      cards
      cardTitle={(r) => (
        <span>
          {fmtDate(r.date) || 'No date'}
          {text(r.sampling_location) && <span className="ml-2 font-normal text-gray-500">{text(r.sampling_location)}</span>}
        </span>
      )}
    />
  )
}
