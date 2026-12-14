'use client'

import { Badge, DataTable, Empty, Stat, SubHeading, asArray, isBlank, pick, text, type Column } from './viewParts'

type Row = Record<string, any>

const READINGS = ['reading1', 'reading2', 'reading3', 'reading4', 'reading5'] as const

/** Spread of the five readings (max − min), as stored; a non-zero spread is worth a look. */
const deviationOf = (r: Row): number | null => {
  const n = Number(text(r?.deviation))
  return isBlank(r?.deviation) || !Number.isFinite(n) ? null : n
}

/** "No" (any case / spacing) means no corrective action was needed. */
const noAction = (v: unknown) => /^no$/i.test(text(v))

const COLUMNS: Column<Row>[] = [
  { key: 'identification_no', label: 'ID No.', className: 'font-semibold whitespace-nowrap', hideInCard: true },
  { key: 'capacity_kg', label: 'Capacity (kg)', align: 'right', hideInCard: true },
  { key: 'standard_weight_used', label: 'Std weight', align: 'right' },
  {
    key: 'readings',
    label: 'Readings 1–5',
    value: (r) => READINGS.map((k) => text(r?.[k])).join(''),
    render: (r) => (
      <span className="inline-flex flex-wrap gap-1">
        {READINGS.map((k) => (
          <span key={k} className="rounded bg-gray-100 px-1.5 py-0.5 tabular-nums text-gray-800">
            {isBlank(r?.[k]) ? '—' : text(r[k])}
          </span>
        ))}
      </span>
    ),
  },
  {
    key: 'deviation',
    label: 'Deviation',
    align: 'right',
    value: (r) => pick(r, 'deviation', 'deviation_remark'),
    render: (r) => {
      const d = deviationOf(r)
      const remark = text(r?.deviation_remark)
      return (
        <span className="inline-flex flex-col items-end">
          {d == null ? (
            <span className="text-gray-400">—</span>
          ) : (
            <span className={`tabular-nums ${d > 0 ? 'font-semibold text-amber-700' : 'text-gray-800'}`}>{text(r.deviation)}</span>
          )}
          {remark && <span className="text-[11px] text-gray-500">{remark}</span>}
        </span>
      )
    },
  },
  {
    key: 'corrective_action',
    label: 'Corrective action',
    render: (r) =>
      isBlank(r?.corrective_action) ? (
        <span className="text-gray-400">—</span>
      ) : noAction(r.corrective_action) ? (
        <span className="text-gray-500">No</span>
      ) : (
        <Badge value={r.corrective_action} tone="warn" />
      ),
  },
]

/**
 * Weighing Scale Calibration `rows`, grouped by location (floor) as on the
 * printed sheet: each scale with its five readings side by side, the spread
 * (amber when non-zero) and any corrective action. Stacked cards on phones.
 */
export default function WeighingScaleCalibrationView({ value }: { value: unknown }) {
  const rows = asArray(value).filter((r) => !isBlank(r?.identification_no) || READINGS.some((k) => !isBlank(r?.[k])))
  if (rows.length === 0) return <Empty>No scales recorded.</Empty>

  const groups: { location: string; rows: Row[] }[] = []
  for (const r of rows) {
    const loc = text(r.location) || '—'
    // "SEC 2" and "Sec 2" are the same place.
    let g = groups.find((x) => x.location.toLowerCase() === loc.toLowerCase())
    if (!g) groups.push((g = { location: loc, rows: [] }))
    g.rows.push(r)
  }

  const withSpread = rows.filter((r) => (deviationOf(r) ?? 0) > 0).length
  const actions = rows.filter((r) => !isBlank(r.corrective_action) && !noAction(r.corrective_action)).length

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Scales" value={rows.length} />
        <Stat label="Locations" value={groups.length} />
        <Stat label="Non-zero deviation" value={withSpread} tone={withSpread ? 'warn' : 'ok'} />
        <Stat label="Corrective actions" value={actions} tone={actions ? 'warn' : 'plain'} />
      </div>
      {groups.map((g) => (
        <section key={g.location} className="space-y-2">
          <SubHeading aside={`${g.rows.length} scale${g.rows.length === 1 ? '' : 's'}`}>{g.location}</SubHeading>
          <DataTable
            rows={g.rows}
            columns={COLUMNS}
            stickyFirst
            cards
            cardTitle={(r) => (
              <span>
                Scale {text(r.identification_no) || '—'}
                {!isBlank(r.capacity_kg) && <span className="ml-2 font-normal text-gray-500">{text(r.capacity_kg)} kg</span>}
              </span>
            )}
            rowTone={(r) => ((deviationOf(r) ?? 0) > 0 ? 'warn' : undefined)}
          />
        </section>
      ))}
    </div>
  )
}
