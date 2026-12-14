'use client'

import { Fragment } from 'react'
import {
  GB_CROSS,
  GB_MONTHS,
  GB_TICK,
  gbConditionIsOk,
  gbFmtDate,
  gbFormatOf,
  gbGroup,
  gbMonthDates,
  gbMonthlyRows,
  gbSignoffs,
  gbYearlyRows,
} from '@/lib/glass-brittle'

const th = 'border px-2 py-1 text-left font-medium bg-gray-50'
const td = 'border px-2 py-1 align-top'

/** A month's tick as a small coloured box: ✓ green, ✕ red, blank gray. */
function MonthMark({ month, value }: { month: string; value: string }) {
  const tone =
    value === GB_TICK
      ? 'border-green-200 bg-green-50 text-green-700'
      : value === GB_CROSS
        ? 'border-red-200 bg-red-50 text-red-600'
        : 'border-gray-200 bg-white text-gray-300'
  return (
    <div className={`rounded border px-1 py-0.5 text-center ${tone}`}>
      <div className="text-[9px] font-semibold uppercase text-gray-400">{month}</div>
      <div className="text-xs font-bold leading-tight">{value || '·'}</div>
    </div>
  )
}

/** Condition at the time of check: OK green, a finding red, blank gray. */
function ConditionBadge({ value }: { value: string }) {
  const v = value.trim()
  if (!v) return <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500">—</span>
  const ok = gbConditionIsOk(v)
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
      }`}
    >
      {v}
    </span>
  )
}

/**
 * Read-only body of a Glass and Brittle Check Record, in whichever of the two
 * plant layouts the record was saved in. Replaces DocViewPage's generic
 * rendering of `rows`, which shows nested month ticks as raw JSON.
 */
export default function GlassBrittleRecordView({ record }: { record: Record<string, any> }) {
  return gbFormatOf(record) === 'monthly' ? <MonthlyView record={record} /> : <YearlyView record={record} />
}

function YearlyView({ record }: { record: Record<string, any> }) {
  const floors = gbGroup(gbYearlyRows(record), (r) => r.floor)
  const dates = gbMonthDates(record)
  const signoffs = gbSignoffs(record)

  if (floors.length === 0) return <p className="text-sm text-gray-400">No items recorded.</p>

  const monthCell = (v: string) =>
    v === GB_TICK ? 'text-green-700 font-bold' : v === GB_CROSS ? 'bg-red-50 text-red-600 font-bold' : ''

  return (
    <div className="space-y-2">
      {/* Phones: one card per item, months as a 6×2 grid. */}
      <div className="space-y-4 sm:hidden">
        {floors.map((f, fi) => (
          <div key={f.key || fi} className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-900">{f.key || '—'}</h3>
            {f.rows.map((r) => (
              <div key={r.id} className="rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 break-words">{r.item || '—'}</p>
                  <p className="text-xs text-gray-500 break-words">
                    {[r.location, r.glassNo, r.details].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {GB_MONTHS.map((m) => (
                    <MonthMark key={m} month={m} value={r.months[m]} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
          <h3 className="mb-2 text-xs font-semibold uppercase text-gray-500">Monthly check &amp; sign-off</h3>
          <ul className="divide-y divide-gray-200 text-xs">
            {GB_MONTHS.filter((m) => dates[m] || signoffs[m].checkedBy || signoffs[m].verifiedBy).map((m) => (
              <li key={m} className="grid grid-cols-[3rem_1fr] gap-2 py-1.5">
                <span className="font-semibold text-gray-700">{m}</span>
                <span className="min-w-0 break-words text-gray-600">
                  {gbFmtDate(dates[m]) || '—'}
                  {signoffs[m].checkedBy && <> · Checked: {signoffs[m].checkedBy}</>}
                  {signoffs[m].verifiedBy && <> · Verified: {signoffs[m].verifiedBy}</>}
                </span>
              </li>
            ))}
            {GB_MONTHS.every((m) => !dates[m] && !signoffs[m].checkedBy && !signoffs[m].verifiedBy) && (
              <li className="py-1.5 text-gray-400">No checks signed yet.</li>
            )}
          </ul>
        </div>
      </div>

      <div className="hidden sm:block overflow-x-auto border rounded">
        <table className="text-xs border-collapse w-full">
          <thead>
            <tr>
              <th className={`${th} min-w-[110px]`}>Floor</th>
              <th className={`${th} min-w-[120px]`}>Item</th>
              <th className={`${th} min-w-[140px]`}>Location</th>
              <th className={`${th} min-w-[160px]`}>Glass No.</th>
              <th className={`${th} min-w-[90px]`}>Glass Details</th>
              {GB_MONTHS.map((m) => (
                <th key={m} className={`${th} text-center min-w-[44px] whitespace-nowrap`}>{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {floors.map((f) => (
              <Fragment key={f.key}>
                {f.rows.map((r, i) => (
                  <tr key={r.id}>
                    {i === 0 && (
                      <td rowSpan={f.rows.length} className={`${td} font-semibold text-gray-800`}>{f.key || '—'}</td>
                    )}
                    <td className={td}>{r.item}</td>
                    <td className={td}>{r.location}</td>
                    <td className={td}>{r.glassNo}</td>
                    <td className={td}>{r.details}</td>
                    {GB_MONTHS.map((m) => (
                      <td key={m} className={`${td} text-center ${monthCell(r.months[m])}`}>{r.months[m]}</td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
            {([
              ['Date of check', (m: (typeof GB_MONTHS)[number]) => gbFmtDate(dates[m])],
              ['Checked By', (m: (typeof GB_MONTHS)[number]) => signoffs[m].checkedBy],
              ['Verified By', (m: (typeof GB_MONTHS)[number]) => signoffs[m].verifiedBy],
            ] as const).map(([label, value]) => (
              <tr key={label} className="bg-gray-50/60">
                <td colSpan={5} className={`${td} font-semibold text-gray-700`}>{label}</td>
                {GB_MONTHS.map((m) => (
                  <td key={m} className={`${td} text-center text-[10px] leading-tight`}>{value(m)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-gray-400">
        {GB_TICK} checked and intact · {GB_CROSS} damaged or missing (see Observations)
      </p>
    </div>
  )
}

function MonthlyView({ record }: { record: Record<string, any> }) {
  const areas = gbGroup(gbMonthlyRows(record), (r) => r.area)

  if (areas.length === 0) return <p className="text-sm text-gray-400">No items recorded.</p>

  return (
    <div className="space-y-5">
      {areas.map((a, ai) => (
        <div key={a.key || ai} className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-900">{a.key || `Area ${ai + 1}`}</h3>
          {/* Phones / small tablets: one card per item. */}
          <div className="space-y-2 md:hidden">
            {a.rows.map((r) => (
              <div key={r.id} className="rounded-lg border border-gray-200 bg-white p-3 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 break-words">{r.item || '—'}</p>
                    {r.glassNo && <p className="text-gray-500 break-words">{r.glassNo}</p>}
                  </div>
                  <ConditionBadge value={r.condition} />
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  <div><dt className="text-[10px] font-semibold uppercase text-gray-400">Date</dt><dd className="text-gray-700">{gbFmtDate(r.date) || '—'}</dd></div>
                  <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase text-gray-400">QC Verification</dt><dd className="text-gray-700 break-words">{r.qcVerification || '—'}</dd></div>
                  {r.remark && <div className="col-span-2"><dt className="text-[10px] font-semibold uppercase text-gray-400">Remark</dt><dd className="text-gray-700 whitespace-pre-wrap break-words">{r.remark}</dd></div>}
                  {r.actionTaken && <div className="col-span-2"><dt className="text-[10px] font-semibold uppercase text-gray-400">Action Taken</dt><dd className="text-gray-700 whitespace-pre-wrap break-words">{r.actionTaken}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto border rounded">
            {/* Fixed column grid so every area's table lines up with the next. */}
            <table className="text-xs border-collapse w-full min-w-[900px] table-fixed">
              <colgroup>
                <col className="w-[13%]" />
                <col className="w-[35%]" />
                <col className="w-[8%]" />
                <col className="w-[12%]" />
                <col className="w-[11%]" />
                <col className="w-[11%]" />
                <col className="w-[10%]" />
              </colgroup>
              <thead>
                <tr>
                  <th className={th}>Item</th>
                  <th className={th}>ID Nos.</th>
                  <th className={th}>Date</th>
                  <th className={th}>Condition at the Time of Check</th>
                  <th className={th}>Remark</th>
                  <th className={th}>Action Taken</th>
                  <th className={th}>QC Verification</th>
                </tr>
              </thead>
              <tbody>
                {a.rows.map((r) => {
                  const finding = r.condition.trim() !== '' && !gbConditionIsOk(r.condition)
                  return (
                    <tr key={r.id}>
                      <td className={`${td} font-medium text-gray-800`}>{r.item}</td>
                      <td className={`${td} break-words`}>{r.glassNo}</td>
                      <td className={`${td} whitespace-nowrap`}>{gbFmtDate(r.date)}</td>
                      <td className={`${td} ${finding ? 'bg-red-50' : ''}`}>{r.condition.trim() ? <ConditionBadge value={r.condition} /> : null}</td>
                      <td className={`${td} whitespace-pre-wrap`}>{r.remark}</td>
                      <td className={`${td} whitespace-pre-wrap`}>{r.actionTaken}</td>
                      <td className={td}>{r.qcVerification}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
