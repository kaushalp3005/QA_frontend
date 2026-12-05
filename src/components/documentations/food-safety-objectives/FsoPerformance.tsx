'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Gauge, Info, Loader2, Printer } from 'lucide-react'
import { MONTH_NAMES, type KpiValues } from './fso'
import {
  PERF_LEVELS, fmtNum, levelTone, scoreQuarter, type MonthValue, type PerfRecord, type PerfScheme, type QuarterScore,
} from './performance'

interface Props {
  scheme: PerfScheme
  rec: PerfRecord
  /** Values counted from the records, one entry per KPI-page list (scheme.load). */
  fetched: KpiValues[]
  loading?: boolean
}

function Cell({ mv, unit }: { mv: MonthValue; unit?: '%' }) {
  if (mv.value == null) return <span className="text-ink-300">—</span>
  return (
    <span
      className={mv.source === 'entered' ? 'italic text-ink-500' : 'text-ink-700'}
      title={mv.source === 'records' ? 'Counted from the records' : 'Entered on this record (no record supplies it)'}
    >
      {fmtNum(mv.value, unit)}
      {mv.source === 'entered' && <span className="ml-0.5 align-super text-[9px] not-italic text-ink-300">E</span>}
    </span>
  )
}

/** The workbook's "PERFORMANCE CHECK" sheet: quarterly weighted scoring of the objectives. */
export default function FsoPerformance({ scheme, rec, fetched, loading }: Props) {
  const quarters: QuarterScore[] = useMemo(
    () => [0, 1, 2, 3].map((q) => scoreQuarter(q, fetched, rec.performance.entered, scheme.kpis, rec.year)),
    [fetched, rec.performance.entered, scheme.kpis],
  )
  const hasData = (q: QuarterScore) => q.rows.some((r) => r.avg != null)
  const latest = Math.max(0, ...quarters.map((q, i) => (hasData(q) ? i : 0)))
  const [sel, setSel] = useState<number | null>(null)
  const active = quarters[sel ?? latest]
  const [showMethod, setShowMethod] = useState(false)

  const th = 'px-2.5 py-2 text-[11px] font-bold uppercase tracking-wide text-ink-500 border-b border-cream-300 bg-cream-100/70'
  const td = 'px-2.5 py-2 text-sm border-b border-cream-300'

  return (
    <div className="surface-card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><Gauge className="w-4 h-4" /></div>
          <div>
            <h2 className="text-sm font-bold text-ink-600">Performance check — quarterly scoring</h2>
            <p className="text-[11px] text-ink-400">Rating × weight per KPI, summed for the quarter ({rec.year})</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowMethod((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-50 rounded-lg px-2.5 py-1.5"
            aria-expanded={showMethod}
          >
            <Info className="w-3.5 h-3.5" /> {showMethod ? 'Hide' : 'Show'} scoring method
          </button>
          {rec.id && (
            <Link
              href={scheme.printHref(rec.id)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg px-2.5 py-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Print performance
            </Link>
          )}
        </div>
      </header>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Quarter summary — also the quarter picker */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2" role="tablist">
          {quarters.map((q, i) => {
            const on = i === (sel ?? latest)
            const any = hasData(q)
            return (
              <button
                key={q.quarter}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setSel(i)}
                className={`rounded-xl border p-3 text-left transition-colors ${on ? 'ring-2 ring-brand-500 ring-offset-1' : ''} ${any ? 'bg-white border-cream-300 hover:bg-cream-50' : 'bg-cream-50 border-cream-300'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-ink-600">{q.quarter}</span>
                  <span className="text-[11px] text-ink-400">{q.monthNumbers.map((m) => MONTH_NAMES[m - 1].slice(0, 3)).join(' · ')}</span>
                </div>
                {any ? (
                  <>
                    <div className="mt-1 text-2xl font-bold text-ink-700">{q.total.toFixed(2)}<span className="text-sm font-semibold text-ink-300"> / 5</span></div>
                    <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${levelTone(q.level)}`}>{q.level}</span>
                    {q.missing.length > 0 && <div className="mt-1 text-[10px] text-warning-700">{q.missing.length} of {q.rows.length} KPIs have no data yet</div>}
                  </>
                ) : (
                  <div className="mt-2 text-sm text-ink-300">No data yet</div>
                )}
              </button>
            )
          })}
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-xs text-ink-400"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading values from the records…</div>
        )}

        {/* Selected quarter, as on the sheet */}
        <div className="overflow-x-auto rounded-xl border border-cream-300">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <th className={`${th} text-center w-10`}>Sr.</th>
                <th className={`${th} text-left`}>Objective / KPI</th>
                <th className={`${th} text-center`}>Target</th>
                {active.monthNumbers.map((m) => (
                  <th key={m} className={`${th} text-center`}>{MONTH_NAMES[m - 1].slice(0, 3)}</th>
                ))}
                <th className={`${th} text-center`}>Avg (quarter)</th>
                <th className={`${th} text-center`}>Rating</th>
                <th className={`${th} text-center`}>Weight</th>
                <th className={`${th} text-center`}>Weighted score</th>
              </tr>
            </thead>
            <tbody>
              {active.rows.map((r, i) => (
                <tr key={r.kpi.key}>
                  <td className={`${td} text-center text-ink-400`}>{i + 1}</td>
                  <td className={`${td} font-semibold text-ink-600`}>
                    {r.kpi.label}
                    {r.kpi.also && <div className="text-[11px] font-normal text-ink-400">and {r.kpi.also.label.toLowerCase()} ({r.kpi.also.rate ? 'rated on the lower' : 'recorded, not rated'})</div>}
                  </td>
                  <td className={`${td} text-center text-ink-500`}>
                    {r.kpi.target}
                    {r.kpi.also?.target && <div className="text-[11px] text-ink-400">{r.kpi.also.short} {r.kpi.also.target}</div>}
                  </td>
                  {r.months.map((mv, j) => (
                    <td key={j} className={`${td} text-center`}>
                      <Cell mv={mv} unit={r.kpi.unit} />
                      {r.also && <div className="text-[11px] text-ink-400">{r.also.months[j].value == null ? '' : <>{r.kpi.also!.short} <Cell mv={r.also.months[j]} unit={r.kpi.also!.unit} /></>}</div>}
                    </td>
                  ))}
                  <td className={`${td} text-center font-semibold text-ink-700`}>
                    {r.avg == null ? <span className="text-ink-300">—</span> : fmtNum(r.avg, r.kpi.quarterUnit ?? r.kpi.unit)}
                    {r.also && r.also.avg != null && <div className="text-[11px] font-normal text-ink-400">{r.kpi.also!.short} {fmtNum(r.also.avg, r.kpi.also!.unit)}</div>}
                  </td>
                  <td className={`${td} text-center`} title={r.also && r.also.rating != null ? `Lower of ${r.kpi.label} and ${r.kpi.also!.label.toLowerCase()} ratings (${r.also.rating})` : undefined}>
                    {r.rating == null ? <span className="text-ink-300">—</span> : <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-cream-100 font-bold text-ink-700">{r.rating}</span>}
                  </td>
                  <td className={`${td} text-center text-ink-500`}>{Math.round(r.kpi.weight * 100)}%</td>
                  <td className={`${td} text-center font-semibold text-ink-700`}>{r.weighted == null ? <span className="text-ink-300">—</span> : r.weighted.toFixed(2)}</td>
                </tr>
              ))}
              <tr className="bg-cream-50">
                <td className={td} />
                <td className={`${td} font-bold text-ink-700`} colSpan={7}>Total — final performance rating score for {active.quarter}</td>
                <td className={`${td} text-center font-semibold text-ink-500`}>100%</td>
                <td className={`${td} text-center text-base font-bold text-ink-700`}>{active.total.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-400">
          <span className={`rounded-full border px-2.5 py-0.5 font-bold ${levelTone(active.level)}`}>{active.quarter}: {active.level}</span>
          <span>Values in plain type are counted from the records; <span className="italic">italic<sup className="not-italic">E</sup></span> values were entered on this record.</span>
          {active.missing.length > 0 && <span className="text-warning-700">No rating until every KPI has data — missing this quarter: {active.missing.join(', ')}. The total above counts only the KPIs that have data.</span>}
        </div>

        {showMethod && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-cream-300 overflow-hidden">
              <div className="px-3.5 py-2 bg-cream-100/60 border-b border-cream-300 text-xs font-bold uppercase text-ink-500">Rating and weight per KPI</div>
              <table className="w-full">
                <tbody className="divide-y divide-cream-300">
                  {scheme.kpis.map((k) => (
                    <tr key={k.key}>
                      <td className="px-3 py-2 font-semibold text-ink-600">{k.label}</td>
                      <td className="px-3 py-2 text-ink-500">{k.ruleText}</td>
                      <td className="px-3 py-2 text-right font-semibold text-ink-600">{Math.round(k.weight * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-cream-300 overflow-hidden">
              <div className="px-3.5 py-2 bg-cream-100/60 border-b border-cream-300 text-xs font-bold uppercase text-ink-500">Final performance rating scale</div>
              <table className="w-full">
                <tbody className="divide-y divide-cream-300">
                  {PERF_LEVELS.map((l) => (
                    <tr key={l.label}>
                      <td className="px-3 py-2 text-ink-500">{l.range}</td>
                      <td className="px-3 py-2"><span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${levelTone(l.label)}`}>{l.label}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-3.5 py-2 text-xs text-ink-400 border-t border-cream-300">
                {scheme.formulaText}.
                Each KPI&apos;s rating is taken on the average of its months in the quarter.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
