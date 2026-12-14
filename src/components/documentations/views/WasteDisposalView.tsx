'use client'

import { WASTE_DAYS, WASTE_TYPES, daysInMonth, readWasteRow } from '@/config/wasteDisposalTypes'
import { Stat, isBlank, text } from './viewParts'

type Row = Record<string, any>

const CELL: Record<string, string> = {
  '✓': 'bg-green-50 text-green-700',
  '✕': 'bg-red-50 text-red-700',
}

const markOf = (v: unknown) => {
  const s = text(v)
  if (s === '✔') return '✓'
  if (s === '✗' || s === '✘' || s.toLowerCase() === 'x') return '✕'
  return s
}

/** Per-day sign-off for `day`, with the record-level name on day 1 (as the print page does). */
const signOf = (bag: any, day: number, fallback: unknown) =>
  bag?.[day] ?? bag?.[String(day)] ?? (day === 1 && !isBlank(fallback) ? text(fallback) : '')

/**
 * Waste Disposal `grid`: one row per waste stream, one column per day of the
 * month (days past the month's end left off), ✓ green / ✕ red, plus per-day
 * sign-off initials when the record carries them (the record-level Checked /
 * Verified By stay in the header grid). Reads both stored grid shapes
 * through the same helper as the form and print page.
 */
export default function WasteDisposalView({ record }: { record: Row }) {
  const days = WASTE_DAYS.slice(0, daysInMonth(record?.month))
  const rows = WASTE_TYPES.map((t) => ({ type: t, cells: readWasteRow(record?.grid, t) }))

  const counts = { done: 0, missed: 0, blank: 0 }
  for (const r of rows)
    for (const d of days) {
      const m = markOf(r.cells[d])
      if (m === '✓') counts.done += 1
      else if (m === '✕') counts.missed += 1
      else if (!m) counts.blank += 1
    }

  const checkedDays = record?.checked_by_days
  const verifiedDays = record?.verified_by_days
  const perDaySigns = (checkedDays && typeof checkedDays === 'object') || (verifiedDays && typeof verifiedDays === 'object')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:max-w-md">
        <Stat label="Disposed ✓" value={counts.done} tone="ok" />
        <Stat label="Not disposed ✕" value={counts.missed} tone={counts.missed ? 'bad' : 'plain'} />
        <Stat label="Not filled" value={counts.blank} tone="na" />
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full border-separate border-spacing-0 text-[11px]">
          <thead className="bg-gray-50">
            <tr>
              <th className="sticky left-0 z-20 min-w-[140px] border-b border-r border-gray-200 bg-gray-50 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-gray-500 sm:min-w-[220px]">
                Waste type / Day
              </th>
              {days.map((d) => (
                <th key={d} className="min-w-[26px] border-b border-gray-200 px-0.5 py-1.5 text-center font-semibold text-gray-500">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ type, cells }) => (
              <tr key={type.key}>
                <td className="sticky left-0 z-10 border-b border-r border-gray-200 bg-white px-2 py-1.5 font-medium text-gray-800">
                  <span className="line-clamp-2" title={type.label}>
                    {type.label}
                  </span>
                </td>
                {days.map((d) => {
                  const m = markOf(cells[d])
                  return (
                    <td
                      key={d}
                      title={`${type.label} — day ${d}: ${m || 'not filled'}`}
                      className={`border-b border-l border-gray-100 px-0.5 py-1.5 text-center font-bold ${m ? CELL[m] ?? 'text-gray-700' : 'text-gray-300'}`}
                    >
                      {m || '·'}
                    </td>
                  )
                })}
              </tr>
            ))}
            {perDaySigns &&
              ([
                ['Checked by', checkedDays, record?.checked_by],
                ['Verified by', verifiedDays, record?.verified_by],
              ] as const).map(([label, bag, fallback]) => (
                <tr key={label}>
                  <td className="sticky left-0 z-10 border-b border-r border-gray-200 bg-gray-50 px-2 py-1.5 font-semibold text-gray-600">{label}</td>
                  {days.map((d) => {
                    const name = signOf(bag, d, fallback)
                    return (
                      <td key={d} title={name ? `${label}, day ${d}: ${name}` : undefined} className="border-b border-l border-gray-100 bg-gray-50/60 px-0.5 py-1 text-center">
                        {name ? <span className="text-[10px] text-gray-700">{String(name).trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase()}</span> : null}
                      </td>
                    )
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
