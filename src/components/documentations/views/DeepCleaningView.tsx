'use client'
import { DEEP_CLEAN_FREQ_LABELS } from '@/config/deepCleaningAreas'
import { RowsTable, StatusBadge, isBlank, pick, type Col, type Row } from './viewKit'

/**
 * Deep Cleaning Record — `rows`: one line per scheduled area with the date it
 * was cleaned in each week of the month. Frequency codes (W / M / FD / D) are
 * spelled out.
 */
const WEEKS = ['week1', 'week2', 'week3', 'week4'] as const

const freqLabel = (f: unknown) => {
  if (isBlank(f)) return ''
  const s = String(f).trim()
  return DEEP_CLEAN_FREQ_LABELS[s.toUpperCase()] ?? s
}

const COLS: Col[] = [
  { key: 'sr', label: 'Sr', center: true },
  { key: 'area', label: 'Area', title: true },
  { key: 'method', label: 'Method' },
  { key: 'freq', label: 'Frequency', render: (r) => (isBlank(r?.freq) ? <StatusBadge value="" /> : <span>{freqLabel(r.freq)}</span>) },
  ...WEEKS.map(
    (w, i): Col => ({ key: w, label: `Week ${i + 1}`, kind: 'date', center: true, get: (r) => pick(r, w, `w${i + 1}`) })
  ),
]

export default function DeepCleaningView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  const filled = rows.reduce((n, r) => n + WEEKS.filter((w, i) => !isBlank(pick(r, w, `w${i + 1}`))).length, 0)
  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <p className="text-xs text-ink-500">
          {filled} of {rows.length * WEEKS.length} week slots filled
        </p>
      )}
      <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} numbered={false} emptyText="No areas recorded" />
    </div>
  )
}
