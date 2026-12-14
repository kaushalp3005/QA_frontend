'use client'
import { RowsTable, StatusBadge, pick, toneOf, type Col, type Row } from './viewKit'

/**
 * Line Clearance Record — `rows`: one line per product changeover with eight
 * ✓/✕ checkpoints. W202 rows use camelCase keys, A185 rows snake_case; each
 * column reads both.
 */
const CHECKPOINTS: { label: string; keys: string[] }[] = [
  { label: 'Table', keys: ['table', 'table_clean'] },
  { label: 'Weighing utensils', keys: ['weighingUtensils', 'utensils_clean'] },
  { label: 'Tools', keys: ['tools', 'tools_clean'] },
  { label: 'Weighing scale', keys: ['weighingScale', 'scale_clean'] },
  { label: 'Sieves', keys: ['sieves', 'sieves_clean'] },
  { label: 'Change of gloves', keys: ['changeOfGloves', 'gloves_change'] },
  { label: 'No product left over', keys: ['noProductLeftOver', 'no_leftover'] },
  { label: 'Machine cleaned', keys: ['machineProperlyCleaned', 'machine_clean'] },
]

const COLS: Col[] = [
  { key: 'date', label: 'Date', kind: 'date', title: true },
  { key: 'product_before', label: 'Product before changeover', title: true, get: (r) => pick(r, 'productBeforeChangeover', 'product_before') },
  { key: 'batch_no', label: 'Batch no.', get: (r) => pick(r, 'batchNo', 'batch_no') },
  ...CHECKPOINTS.map(
    (c): Col => ({
      key: c.keys[0],
      label: c.label,
      center: true,
      render: (r) => <StatusBadge value={pick(r, ...c.keys)} />,
    })
  ),
  { key: 'checked_by', label: 'Checked by', kind: 'sign', get: (r) => pick(r, 'checkedBy', 'checked_by') },
  { key: 'verified_by', label: 'Verified by', kind: 'sign', get: (r) => pick(r, 'verifiedBy', 'verified_by') },
]

export default function LineClearanceView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  const failed = rows.reduce(
    (n, r) => n + CHECKPOINTS.filter((c) => toneOf(pick(r, ...c.keys)) === 'bad').length,
    0
  )
  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <p className="text-xs text-ink-500">
          {rows.length} changeover{rows.length === 1 ? '' : 's'} ·{' '}
          {failed ? (
            <span className="font-semibold text-danger-700">{failed} checkpoint{failed === 1 ? '' : 's'} not cleared</span>
          ) : (
            <span className="font-semibold text-success-700">all recorded checkpoints cleared</span>
          )}
        </p>
      )}
      <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} stickyFirst cardsBelow="md" />
    </div>
  )
}
