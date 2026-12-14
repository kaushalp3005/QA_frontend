'use client'
import { Fragment } from 'react'
import { Dash, SubHeading, isBlank, type Row } from './viewKit'

/**
 * Lux Monitoring Record — `rows`: five readings (r1–r5) per location / table.
 * A blank location continues the one above (T2–T4 under the same floor), so
 * rows are grouped under their location with an average per line.
 */
const READINGS = ['r1', 'r2', 'r3', 'r4', 'r5'] as const

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? ''))
  return Number.isNaN(n) ? null : n
}

interface Group {
  location: string
  rows: Row[]
}

function groupRows(rows: Row[]): Group[] {
  const groups: Group[] = []
  for (const r of rows) {
    const loc = String(r?.location ?? '').trim()
    if (loc || !groups.length) groups.push({ location: loc, rows: [r] })
    else groups[groups.length - 1].rows.push(r)
  }
  return groups
}

function avgOf(r: Row): number | null {
  const vals = READINGS.map((k) => num(r?.[k])).filter((n): n is number => n != null)
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null
}

export default function LuxMonitoringView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  if (!rows.length) return <p className="text-sm text-ink-400">No readings</p>
  const groups = groupRows(rows)
  const hasTables = rows.some((r) => !isBlank(r?.table_no) && String(r.table_no).trim() !== '-')

  const th = 'border-b border-cream-300 bg-cream-50 px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-ink-500'
  const td = 'border-b border-cream-200 px-2 py-1.5 text-center tabular-nums text-ink-700'

  return (
    <>
      {/* Table (sm and up) */}
      <div className="hidden overflow-x-auto rounded-lg border border-cream-300 sm:block">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className={`${th} sticky left-0 z-20 text-left`}>Location</th>
              {hasTables && <th className={`${th} text-center`}>Table</th>}
              {READINGS.map((k, i) => (
                <th key={k} className={`${th} text-center`}>
                  R{i + 1}
                </th>
              ))}
              <th className={`${th} text-center`}>Avg (lux)</th>
              <th className={`${th} text-left`}>Corrective action</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, gi) => (
              <Fragment key={gi}>
                {g.rows.map((r, ri) => (
                  <tr key={ri}>
                    <td className="sticky left-0 z-10 border-b border-cream-200 bg-white px-2 py-1.5 font-medium text-ink-700">
                      {ri === 0 ? g.location || <Dash /> : <span className="text-ink-300">〃</span>}
                    </td>
                    {hasTables && <td className={td}>{isBlank(r?.table_no) ? <Dash /> : String(r.table_no)}</td>}
                    {READINGS.map((k) => (
                      <td key={k} className={td}>
                        {isBlank(r?.[k]) ? <Dash /> : String(r[k])}
                      </td>
                    ))}
                    <td className={`${td} font-semibold`}>{avgOf(r) ?? <Dash />}</td>
                    <td className="border-b border-cream-200 px-2 py-1.5 text-ink-700">
                      {isBlank(r?.corrective_action) ? <Dash /> : String(r.corrective_action)}
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards (phones) */}
      <div className="space-y-3 sm:hidden">
        {groups.map((g, gi) => (
          <div key={gi} className="rounded-lg border border-cream-300 bg-white p-3">
            <SubHeading>{g.location || 'Location not given'}</SubHeading>
            <div className="space-y-2">
              {g.rows.map((r, ri) => (
                <div key={ri} className="rounded-md bg-cream-50 px-2 py-1.5">
                  <div className="flex items-center justify-between text-[11px] text-ink-500">
                    <span className="font-semibold">{hasTables && !isBlank(r?.table_no) ? `Table ${r.table_no}` : 'Readings'}</span>
                    <span>
                      Avg <span className="font-bold text-ink-700">{avgOf(r) ?? '—'}</span> lux
                    </span>
                  </div>
                  <div className="mt-1 grid grid-cols-5 gap-1 text-center text-xs tabular-nums text-ink-700">
                    {READINGS.map((k) => (
                      <span key={k} className="rounded bg-white px-1 py-0.5">
                        {isBlank(r?.[k]) ? '—' : String(r[k])}
                      </span>
                    ))}
                  </div>
                  {!isBlank(r?.corrective_action) && (
                    <p className="mt-1 text-xs text-ink-600">Corrective action: {String(r.corrective_action)}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
