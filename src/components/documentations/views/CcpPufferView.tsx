'use client'
import { RowsTable, StatusBadge, isBlank, type Col, type Row } from './viewKit'

/**
 * CCP Puffer Monitoring (A185) — `readings`: one line per monitoring round.
 * Temperatures are checked against the record's set temperature
 * (e.g. "140°C ± 2") so an out-of-limit reading stands out.
 */

/** "140°C ± 2" → [138, 142]; null when it can't be read. */
function tempLimits(set: unknown): [number, number] | null {
  if (isBlank(set)) return null
  const m = /(\d+(?:\.\d+)?)\s*°?\s*C?\s*(?:±|\+\/-|\+-)\s*(\d+(?:\.\d+)?)/i.exec(String(set))
  if (!m) return null
  const base = Number(m[1])
  const tol = Number(m[2])
  return [base - tol, base + tol]
}

export default function CcpPufferView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.readings) ? record.readings : []
  const limits = tempLimits(record?.set_temperature)

  const cols: Col[] = [
    { key: 'monitoring_time', label: 'Monitoring time', title: true },
    {
      key: 'temperature',
      label: 'Temperature (°C)',
      center: true,
      render: (r) => {
        const v = r?.temperature
        if (isBlank(v)) return <StatusBadge value="" />
        const n = parseFloat(String(v))
        if (!limits || Number.isNaN(n)) return <span className="tabular-nums">{String(v)}</span>
        const ok = n >= limits[0] && n <= limits[1]
        return <StatusBadge value={v} tone={ok ? 'good' : 'bad'} label={`${String(v).trim()}${ok ? '' : ' · out of limit'}`} />
      },
    },
    { key: 'product_contact_time', label: 'Product contact time', center: true },
    { key: 'drum_speed', label: 'Drum speed', center: true },
    { key: 'operator_sign', label: 'Operator', kind: 'sign' },
    { key: 'checked_by', label: 'Checked by (QC)', kind: 'sign' },
    { key: 'verified_by', label: 'Verified by', kind: 'sign' },
  ]

  const outOfLimit = limits
    ? rows.filter((r) => {
        const n = parseFloat(String(r?.temperature ?? ''))
        return !Number.isNaN(n) && (n < limits[0] || n > limits[1])
      }).length
    : 0

  return (
    <div className="space-y-2">
      {limits && rows.length > 0 && (
        <p className="text-xs text-ink-500">
          Limit {limits[0]}–{limits[1]} °C ·{' '}
          {outOfLimit ? (
            <span className="font-semibold text-danger-700">{outOfLimit} reading{outOfLimit === 1 ? '' : 's'} out of limit</span>
          ) : (
            <span className="font-semibold text-success-700">all readings within limit</span>
          )}
        </p>
      )}
      <RowsTable rows={rows} cols={cols} warehouse={record?.warehouse} />
    </div>
  )
}
