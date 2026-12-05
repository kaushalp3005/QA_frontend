'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ExternalLink, Inbox, Printer, TrendingUp } from 'lucide-react'
import { docsApi } from '@/lib/api/documentations'
import { getStoredWarehouse } from '@/components/ui/WarehouseSelector'
import { EMPTY_KPI, MONTH_NAMES, type KpiValues } from './fso'
import { PERF_LEVELS, fmtNum, lowPct, monthValue, scoreQuarter, toNumber, type PerfKpi, type PerfRecord, type PerfScheme } from './performance'
import FsoPerformance from './FsoPerformance'

// Single-series charts: the first slot of the validated palette used by the
// complaint trend (components/complaint/ComplaintCategoryTrend.tsx).
const SERIES = { light: '#2a78d6', dark: '#3987e5' }
const INK = { light: { grid: '#e0dbd8', tick: '#5c636c', ref: '#8c929a', surface: '#ffffff' }, dark: { grid: '#333a42', tick: '#b8bcc3', ref: '#6b7179', surface: '#1a1f25' } }

function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const sync = () => setIsDark(root.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return isDark
}

/**
 * Performance tab (Food Safety Objectives, Food Safety Culture Evaluation): the year's quarterly score trend,
 * each KPI's monthly trend against its target, and the quarter-by-quarter
 * scoring table (the workbook's "PERFORMANCE CHECK" sheet).
 */
export default function FsoPerformanceTab({ scheme }: { scheme: PerfScheme }) {
  const isDark = useIsDarkMode()
  const ink = isDark ? INK.dark : INK.light
  const series = isDark ? SERIES.dark : SERIES.light

  const [warehouse, setWarehouse] = useState<string | null>(null)
  const [years, setYears] = useState<{ id: number; year: number }[] | null>(null)
  const [selId, setSelId] = useState<number | null>(null)
  const [rec, setRec] = useState<PerfRecord | null>(null)
  const [fetched, setFetched] = useState<KpiValues[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setWarehouse(getStoredWarehouse())
    const onChange = (e: Event) => {
      const next = (e as CustomEvent).detail?.warehouse
      if (next) setWarehouse(next)
    }
    window.addEventListener('warehouseChanged', onChange)
    return () => window.removeEventListener('warehouseChanged', onChange)
  }, [])

  // The plant's yearly records; the newest is shown first.
  useEffect(() => {
    if (!warehouse) return
    setYears(null); setSelId(null); setRec(null); setError('')
    docsApi.list(scheme.formType, { warehouse, per_page: 100 })
      .then((res) => {
        const ys = res.records.map((r) => ({ id: r.id, year: Number(r.year) })).sort((a, b) => b.year - a.year)
        setYears(ys)
        setSelId(ys[0]?.id ?? null)
        if (!ys.length) setLoading(false)
      })
      .catch((e) => { setError(e?.message || 'Could not load records'); setYears([]); setLoading(false) })
  }, [warehouse, scheme.formType])

  useEffect(() => {
    if (!selId) return
    let live = true
    setLoading(true)
    docsApi.get(scheme.formType, selId)
      .then(async (res) => {
        const { rec: r, docLists } = scheme.load(res.data)
        const all = await Promise.all(
          docLists.map((docs) =>
            docs.length
              ? docsApi.fsoKpiValues(r.year, docs, r.warehouse).then((x) => x.data).catch(() => EMPTY_KPI)
              : Promise.resolve(EMPTY_KPI),
          ),
        )
        if (live) { setRec(r); setFetched(all) }
      })
      .catch((e) => { if (live) setError(e?.message || 'Could not load the record') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [selId, scheme])

  const quarters = useMemo(
    () => (rec ? [0, 1, 2, 3].map((q) => scoreQuarter(q, fetched, rec.performance.entered, scheme.kpis, rec.year)) : []),
    [rec, fetched, scheme.kpis],
  )
  const scoreData = quarters.map((q) => ({
    quarter: q.quarter,
    score: q.rows.some((r) => r.avg != null) ? q.total : null,
    level: q.level,
    complete: q.complete,
    missing: q.missing,
  }))

  if (years && years.length === 0) {
    return (
      <div className="surface-card p-12 flex flex-col items-center text-center">
        <div className="bg-cream-200 w-16 h-16 rounded-full flex items-center justify-center mb-3"><Inbox className="w-7 h-7 text-ink-300" /></div>
        <p className="text-sm font-semibold text-ink-500">No {scheme.label} at {warehouse}</p>
        <p className="text-xs text-ink-400 mt-0.5">{error || 'Create the year’s record on the Records tab — its performance shows here.'}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Year picker */}
      <div className="surface-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-ink-400 uppercase">Year</span>
          {(years ?? []).map((y) => (
            <button
              key={y.id}
              type="button"
              onClick={() => setSelId(y.id)}
              className={`rounded-full px-3 py-1 text-sm font-semibold border ${y.id === selId ? 'bg-brand-500 text-white border-brand-500' : 'border-cream-300 text-ink-500 hover:bg-cream-100'}`}
            >
              {y.year}
            </button>
          ))}
        </div>
        {selId && (
          <div className="flex items-center gap-3">
            <Link href={`${scheme.base}/${selId}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">
              Open the record <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href={scheme.printHref(selId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg"
            >
              <Printer className="w-4 h-4" /> Print
            </Link>
          </div>
        )}
      </div>

      {loading || !rec ? (
        <div className="surface-card p-8 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-10 w-full" />)}
        </div>
      ) : (
        <>
          {/* Quarterly score trend */}
          <section className="surface-card overflow-hidden">
            <header className="flex items-center gap-2.5 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
              <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></div>
              <div>
                <h2 className="text-sm font-bold text-ink-600">Performance score trend — {rec.year}</h2>
                <p className="text-[11px] text-ink-400">Final performance rating score per quarter, out of 5. Dashed lines are the rating bands.</p>
              </div>
            </header>
            <div className="p-4 sm:p-5">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreData} margin={{ top: 18, right: 124, left: 0, bottom: 0 }} barCategoryGap="30%">
                    <CartesianGrid vertical={false} stroke={ink.grid} />
                    <XAxis dataKey="quarter" tick={{ fill: ink.tick, fontSize: 12 }} axisLine={{ stroke: ink.grid }} tickLine={false} />
                    <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: ink.tick, fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                    {PERF_LEVELS.filter((l) => Number.isFinite(l.min)).map((l) => (
                      <ReferenceLine
                        key={l.label}
                        y={l.min}
                        stroke={ink.ref}
                        strokeDasharray="4 4"
                        label={{ value: l.label, position: 'right', fill: ink.tick, fontSize: 10 }}
                      />
                    ))}
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(41,47,54,0.04)' }}
                      content={({ active, payload }) => {
                        const d = active && payload?.[0]?.payload as (typeof scoreData)[number] | undefined
                        if (!d) return null
                        return (
                          <div className="surface-card px-3 py-2.5 shadow-lift text-xs min-w-[170px]">
                            <p className="font-semibold text-ink-600 mb-1">{d.quarter} {rec.year}</p>
                            {d.score == null ? <p className="text-ink-400">No data yet</p> : (
                              <>
                                <p className="text-ink-600"><span className="font-bold tabular-nums">{d.score.toFixed(2)}</span> / 5 — {d.level}</p>
                                {!d.complete && <p className="text-warning-700 mt-1">No data for: {d.missing.join(', ')}</p>}
                              </>
                            )}
                          </div>
                        )
                      }}
                    />
                    <Bar dataKey="score" maxBarSize={64} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {scoreData.map((d) => (
                        <Cell key={d.quarter} fill={series} fillOpacity={d.complete ? 1 : 0.35} stroke={series} strokeWidth={d.complete ? 0 : 1.5} strokeDasharray={d.complete ? undefined : '4 3'} />
                      ))}
                      <LabelList dataKey="score" position="top" formatter={(v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '')} style={{ fill: ink.tick, fontSize: 11, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[11px] text-ink-400">
                A faded, dashed bar is an incomplete quarter: some KPI has no data yet, so its score counts only the KPIs that do.
              </p>
            </div>
          </section>

          {/* KPI monthly trends — small multiples, one unit each */}
          <section className="surface-card overflow-hidden">
            <header className="px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
              <h2 className="text-sm font-bold text-ink-600">KPI trends — monthly values against target</h2>
              <p className="text-[11px] text-ink-400">Filled points are counted from the records; hollow points were entered on the record. Dashed line: target.</p>
            </header>
            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {scheme.kpis.map((k) => (
                <KpiTrend key={k.key} kpi={k} rec={rec} fetched={fetched} series={series} ink={ink} />
              ))}
            </div>
          </section>

          {/* Scoring table — the sheet, quarter by quarter */}
          <FsoPerformance scheme={scheme} rec={rec} fetched={fetched} />
        </>
      )}
    </div>
  )
}

function KpiTrend({ kpi, rec, fetched, series, ink }: {
  kpi: PerfKpi
  rec: PerfRecord
  fetched: KpiValues[]
  series: string
  ink: (typeof INK)['light']
}) {
  const data = MONTH_NAMES.map((name, i) => {
    const mv = monthValue(kpi, i + 1, fetched, rec.performance.entered)
    return { month: name.slice(0, 3), value: mv.value, source: mv.source }
  })
  const target = kpi.targetValue ?? toNumber(kpi.target.replace(/[<>]/g, ''))
  // Percent KPIs live near the top of the scale — show 80–100 so a dip below
  // the target is visible. Counts start at zero and grow with the data.
  const domain: [number, number | 'auto'] = kpi.unit === '%' ? [lowPct(data), 100] : [0, 'auto']
  const latest = [...data].reverse().find((d) => d.value != null)

  return (
    <div className="rounded-xl border border-cream-300 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-ink-600">{kpi.label}</h3>
        <span className="text-[11px] text-ink-400">Target {kpi.target} · weight {Math.round(kpi.weight * 100)}%</span>
      </div>
      <div className="text-xs text-ink-500 mt-0.5">
        Latest: <span className="font-bold text-ink-700 tabular-nums">{latest ? fmtNum(latest.value, kpi.unit) : '—'}</span>
        {latest && <span className="text-ink-400"> ({latest.month})</span>}
      </div>
      <div className="h-40 mt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={ink.grid} />
            <XAxis dataKey="month" tick={{ fill: ink.tick, fontSize: 10 }} axisLine={{ stroke: ink.grid }} tickLine={false} interval={1} />
            <YAxis tick={{ fill: ink.tick, fontSize: 10 }} axisLine={false} tickLine={false} width={kpi.unit === '%' ? 40 : 28} domain={domain} allowDecimals={false} allowDataOverflow={kpi.unit === '%'} tickFormatter={(v: number) => (kpi.unit === '%' ? `${v}%` : String(v))} />
            {target != null && (
              <ReferenceLine y={target} stroke={ink.ref} strokeDasharray="4 4" ifOverflow="extendDomain" />
            )}
            <Tooltip
              cursor={{ stroke: ink.ref, strokeWidth: 1 }}
              content={({ active, payload, label }) => {
                const d = active && payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!d) return null
                return (
                  <div className="surface-card px-3 py-2 shadow-lift text-xs">
                    <p className="font-semibold text-ink-600">{label} {rec.year}</p>
                    {d.value == null ? <p className="text-ink-400">No value</p> : (
                      <p className="text-ink-600"><span className="font-bold tabular-nums">{fmtNum(d.value, kpi.unit)}</span>
                        <span className="text-ink-400"> · {d.source === 'records' ? 'from records' : 'entered'}</span></p>
                    )}
                  </div>
                )
              }}
            />
            <Line
              type="linear"
              dataKey="value"
              stroke={series}
              strokeWidth={2}
              connectNulls={false}
              isAnimationActive={false}
              dot={(p: any) => {
                const d = data[p.index]
                if (d?.value == null) return <g key={p.key} />
                return (
                  <circle
                    key={p.key}
                    cx={p.cx}
                    cy={p.cy}
                    r={4}
                    fill={d.source === 'records' ? series : ink.surface}
                    stroke={series}
                    strokeWidth={2}
                  />
                )
              }}
              activeDot={{ r: 6, stroke: ink.surface, strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
