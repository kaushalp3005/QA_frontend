'use client'
import { RowsTable, StatTile, fmtDate, pick, toneOf, type Col, type Row } from './viewKit'

/**
 * Daily Fly Catcher Check — `rows`: one line per fly catcher. A185 saved some
 * rows under older keys (flies_qty_gms, integrity_of_tubelights); both are read.
 */
const weightOf = (r: Row) => pick(r, 'flies_weight', 'flies_qty_gms')
const tubeOf = (r: Row) => pick(r, 'integrity_tubelights', 'integrity_of_tubelights')

export default function FlyCatcherView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  const dates = Array.from(new Set(rows.map((r) => String(r?.date || '').slice(0, 10)).filter(Boolean)))
  const weights = rows.map((r) => parseFloat(String(weightOf(r) ?? ''))).filter((n) => !Number.isNaN(n))
  const total = weights.reduce((a, b) => a + b, 0)
  const notCleaned = rows.filter((r) => toneOf(r?.glue_pad_status) === 'bad').length
  const tubeIssues = rows.filter((r) => toneOf(tubeOf(r)) === 'bad').length

  const cols: Col[] = [
    { key: 'fly_catcher_no', label: 'Catcher no.', title: true, center: true },
    { key: 'location', label: 'Location', title: true },
    ...(dates.length > 1 ? [{ key: 'date', label: 'Date', kind: 'date' } as Col] : []),
    { key: 'glue_pad_status', label: 'Glue pad', kind: 'status', center: true },
    { key: 'flies_weight', label: 'Flies wt (g)', kind: 'num', center: true, get: weightOf },
    { key: 'integrity_tubelights', label: 'Tubelights', kind: 'status', center: true, get: tubeOf },
    { key: 'observation', label: 'Observation', kind: 'long' },
    { key: 'corrective_action', label: 'Corrective action', kind: 'long' },
    { key: 'done_by', label: 'Done by', kind: 'sign' },
    { key: 'verified_by', label: 'Verified by', kind: 'sign' },
  ]

  return (
    <div className="space-y-3">
      {rows.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile label={dates.length > 1 ? 'Dates' : 'Date'} value={dates.length ? dates.map(fmtDate).join(', ') : '—'} />
          <StatTile label="Fly catchers" value={rows.length} />
          <StatTile
            label="Total flies wt"
            value={weights.length ? `${Math.round(total * 100) / 100} g` : '—'}
            sub={weights.length ? `avg ${Math.round((total / weights.length) * 100) / 100} g per catcher` : undefined}
          />
          <StatTile
            label="Issues"
            value={notCleaned + tubeIssues}
            tone={notCleaned + tubeIssues ? 'bad' : 'good'}
            sub={`${notCleaned} glue pad · ${tubeIssues} tubelight`}
          />
        </div>
      )}
      <RowsTable rows={rows} cols={cols} warehouse={record?.warehouse} stickyFirst />
    </div>
  )
}
