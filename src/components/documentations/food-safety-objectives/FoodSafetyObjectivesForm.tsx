'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Target, CalendarRange, Database, Loader2 } from 'lucide-react'
import { docsApi } from '@/lib/api/documentations'
import KpiDocSelect from './KpiDocSelect'
import { PERF_KPIS, fmtNum, monthValue, ratioParts, withRecordDocs, type PerfKey } from './performance'
import {
  CONCLUSIONS, FSO_BASE, FSO_FORM_TYPE, MONTH_NAMES, QUARTERS,
  EMPTY_KPI, blankObjective, conclusionTone, fmtDate, kpiLabel, normalizeRecord, periodFor, targetText,
  type Conclusion, type FsoMonth, type FsoObjective, type FsoRecord, type FsoTracking, type KpiValues,
} from './fso'

interface Props {
  initialData?: Record<string, any>
  onSubmit?: (data: Record<string, any>) => Promise<void>
  isEdit?: boolean
}

/** A titled block — the parameter's header name over its field. */
function Block({ title, children, wide, hint }: { title: string; children: ReactNode; wide?: boolean; hint?: string }) {
  return (
    <div className={`rounded-xl border border-cream-300 bg-white ${wide ? 'md:col-span-2' : ''}`}>
      <div className="px-3.5 py-2 border-b border-cream-300 bg-cream-100/60 rounded-t-xl flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-ink-500">{title}</h3>
        {hint && <span className="text-[11px] text-ink-300">{hint}</span>}
      </div>
      <div className="p-3">{children}</div>
    </div>
  )
}

const area = 'input-base w-full text-sm leading-snug resize-y'

export default function FoodSafetyObjectivesForm({ initialData, onSubmit, isEdit }: Props) {
  const router = useRouter()
  const [rec, setRec] = useState<FsoRecord>(() => {
    const r = normalizeRecord(initialData ?? {})
    if (!r.objectives.length) r.objectives = [blankObjective(r.year)]
    return r
  })
  const [tab, setTab] = useState(0)
  const [monthIdx, setMonthIdx] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // The period follows the year until someone types their own.
  const [periodTouched, setPeriodTouched] = useState(
    () => !!initialData?.period_label && initialData.period_label !== periodFor(initialData.year),
  )

  const obj = rec.objectives[Math.min(tab, rec.objectives.length - 1)]
  const t = obj.tracking

  const setField = <K extends keyof FsoRecord>(k: K, v: FsoRecord[K]) => setRec((r) => ({ ...r, [k]: v }))
  const updObj = (patch: Partial<FsoObjective>) =>
    setRec((r) => ({ ...r, objectives: r.objectives.map((o, i) => (i === tab ? { ...o, ...patch } : o)) }))
  const updTrack = (patch: Partial<FsoTracking>) => updObj({ tracking: { ...t, ...patch } })
  const updMonth = (i: number, patch: Partial<FsoMonth>) =>
    updTrack({ months: t.months.map((m, j) => (j === i ? { ...m, ...patch } : m)) })

  const addObjective = () => {
    setRec((r) => ({ ...r, objectives: [...r.objectives, blankObjective(r.year)] }))
    setTab(rec.objectives.length)
    setMonthIdx(0)
  }
  const removeObjective = () => {
    if (rec.objectives.length <= 1) return
    if (!confirm(`Remove Objective ${tab + 1}${obj.objective ? ` — "${obj.objective.slice(0, 60)}"` : ''}? Its monthly tracking goes too.`)) return
    setRec((r) => ({ ...r, objectives: r.objectives.filter((_, i) => i !== tab) }))
    setTab((i) => Math.max(0, i - 1))
  }

  const problems = useMemo(() => {
    const out: string[] = []
    if (!String(rec.year).match(/^\d{4}$/)) out.push('Year must be four digits.')
    rec.objectives.forEach((o, i) => {
      if (!o.objective.trim()) out.push(`Objective ${i + 1}: the Objective block is empty.`)
    })
    return out
  }, [rec])

  const handleSubmit = async () => {
    if (problems.length) { setError(problems.join(' ')); return }
    setError('')
    setSaving(true)
    const payload: Record<string, any> = {
      year: Number(rec.year),
      period_label: rec.period_label.trim(),
      hbod_name: rec.hbod_name.trim(),
      signed_date: rec.signed_date || null,
      prepared_by: rec.prepared_by.trim(),
      approved_by: rec.approved_by.trim(),
      performance: {
        entered: Object.fromEntries(
          Object.entries(rec.performance.entered).map(([k, months]) => [
            k,
            Object.fromEntries(Object.entries(months).map(([m, v]) => [m, String(v).trim()]).filter(([, v]) => v !== '')),
          ]),
        ),
      },
      objectives: rec.objectives.map((o) => ({
        ...o,
        tracking: {
          ...o.tracking,
          metrics: o.tracking.metrics.map((m) => m.trim()),
          months: o.tracking.months.map((m) => ({
            ...m,
            values: Object.fromEntries(Object.entries(m.values).map(([k, v]) => [k.trim(), v])),
          })),
        },
      })),
    }
    try {
      if (onSubmit) {
        await onSubmit(payload)
      } else {
        const res = await docsApi.create(FSO_FORM_TYPE, payload)
        router.push(`${FSO_BASE}/${res.data.id}`)
      }
    } catch (e: any) {
      setError(e?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const month = t.months[monthIdx]

  // "Monitoring Frequency and result" is counted from the records filed on the
  // objective's KPI pages — the same values the printed sheet shows.
  const [kpi, setKpi] = useState<KpiValues>(EMPTY_KPI)
  const [kpiState, setKpiState] = useState<'idle' | 'loading' | 'error'>('idle')
  const kpiKey = obj.kpi_docs.join('|')
  useEffect(() => {
    if (!isEdit) return
    if (!obj.kpi_docs.length || !/^\d{4}$/.test(String(rec.year))) { setKpi(EMPTY_KPI); setKpiState('idle'); return }
    let live = true
    setKpiState('loading')
    const timer = setTimeout(() => {
      docsApi.fsoKpiValues(rec.year, obj.kpi_docs, rec.warehouse)
        .then((res) => { if (live) { setKpi(res.data); setKpiState('idle') } })
        .catch(() => { if (live) { setKpi(EMPTY_KPI); setKpiState('error') } })
    }, 300)
    return () => { live = false; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, kpiKey, rec.year, rec.warehouse])
  const fetched = kpi.months[monthIdx] ?? { date: '', values: {} }

  // Performance check: every objective's fetched values, so a month the records
  // already cover (GMP score, complaints) shows that value instead of an input.
  const [allKpi, setAllKpi] = useState<KpiValues[]>([])
  const allKey = rec.objectives.map((o) => o.kpi_docs.join('|')).join('||')
  useEffect(() => {
    if (!isEdit || !/^\d{4}$/.test(String(rec.year))) return
    let live = true
    Promise.all(
      withRecordDocs(rec.objectives.map((o) => o.kpi_docs), PERF_KPIS).map((docs) =>
        docs.length
          ? docsApi.fsoKpiValues(rec.year, docs, rec.warehouse).then((r) => r.data).catch(() => EMPTY_KPI)
          : Promise.resolve(EMPTY_KPI),
      ),
    ).then((all) => { if (live) setAllKpi(all) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, allKey, rec.year, rec.warehouse])
  const setEntered = (key: PerfKey, m: number, v: string) =>
    setRec((r) => ({
      ...r,
      performance: { entered: { ...r.performance.entered, [key]: { ...(r.performance.entered[key] ?? {}), [String(m)]: v } } },
    }))

  return (
    <div className="space-y-5">
      {/* ── Sheet details ─────────────────────────────────────────────── */}
      <section className="surface-card p-4 sm:p-5">
        <h2 className="text-sm font-bold text-ink-600 mb-3 flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-brand-500" /> Safety, Authenticity, Legality and Quality Objectives
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Year</span>
            <input
              type="number" min={2000} max={2100} value={rec.year}
              onChange={(e) => {
                const y = e.target.value
                setRec((r) => ({ ...r, year: y, period_label: periodTouched ? r.period_label : periodFor(y) }))
              }}
              className="input-base mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Period</span>
            <input
              value={rec.period_label}
              onChange={(e) => { setPeriodTouched(true); setField('period_label', e.target.value) }}
              className="input-base mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Signature: H.BOD</span>
            <input value={rec.hbod_name} onChange={(e) => setField('hbod_name', e.target.value)} className="input-base mt-1" placeholder="e.g. Mr. Rakesh Sir" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Dated</span>
            <input type="date" value={rec.signed_date} onChange={(e) => setField('signed_date', e.target.value)} className="input-base mt-1" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Prepared by</span>
            <input value={rec.prepared_by} onChange={(e) => setField('prepared_by', e.target.value)} className="input-base mt-1" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-500">Approved by</span>
            <input value={rec.approved_by} onChange={(e) => setField('approved_by', e.target.value)} className="input-base mt-1" />
          </label>
        </div>
      </section>

      {/* ── Objective tabs ───────────────────────────────────────────── */}
      <div className="surface-card p-1.5 flex gap-1 overflow-x-auto" role="tablist">
        {rec.objectives.map((o, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === tab}
            onClick={() => { setTab(i); setMonthIdx(0) }}
            className={`shrink-0 text-left rounded-lg px-3.5 py-2 transition-colors max-w-[220px] ${i === tab ? 'bg-brand-500 text-white shadow-sm' : 'text-ink-500 hover:bg-cream-100'}`}
          >
            <div className="text-sm font-bold">Objective {i + 1}</div>
            <div className={`text-[11px] truncate ${i === tab ? 'text-white/80' : 'text-ink-300'}`}>
              {o.department || o.objective || 'New objective'}
            </div>
          </button>
        ))}
        <button
          type="button"
          onClick={addObjective}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50"
        >
          <Plus className="w-4 h-4" /> Add objective
        </button>
      </div>

      {/* ── Display sheet parameters ─────────────────────────────────── */}
      <section className="surface-card overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><Target className="w-4 h-4" /></div>
            <div>
              <h2 className="text-sm font-bold text-ink-600">Objective {tab + 1}</h2>
              <p className="text-[11px] text-ink-400">Food Safety Objectives — Display sheet</p>
            </div>
          </div>
          {rec.objectives.length > 1 && (
            <button type="button" onClick={removeObjective} className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:bg-danger-50 rounded-lg px-2.5 py-1.5">
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </header>
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Block title="Department">
            <input value={obj.department} onChange={(e) => updObj({ department: e.target.value })} className="input-base w-full" placeholder="e.g. QC/QA" />
          </Block>
          <Block title="Target">
            <textarea rows={2} value={obj.target} onChange={(e) => updObj({ target: e.target.value })} className={area} placeholder="e.g. MIN 90%" />
          </Block>
          <Block title="Objective" wide>
            <textarea rows={3} value={obj.objective} onChange={(e) => updObj({ objective: e.target.value })} className={area} />
          </Block>
          <Block title="Responsibility" wide>
            <input value={obj.responsibility} onChange={(e) => updObj({ responsibility: e.target.value })} className="input-base w-full" />
          </Block>
          <Block title="KPI / Tracking Method" wide hint="Documentation the KPI is measured from">
            <KpiDocSelect value={obj.kpi_docs} onChange={(kpi_docs) => updObj({ kpi_docs })} />
            <textarea
              rows={2} value={obj.kpi_notes} onChange={(e) => updObj({ kpi_notes: e.target.value })}
              className={`${area} mt-2`} placeholder="Notes, e.g. Monthly GMP audit score report"
            />
          </Block>
          <Block title="Action Plan">
            <textarea rows={4} value={obj.action_plan} onChange={(e) => updObj({ action_plan: e.target.value })} className={area} placeholder="One step per line" />
          </Block>
          <Block title="Rating Criteria">
            <textarea rows={4} value={obj.rating_criteria} onChange={(e) => updObj({ rating_criteria: e.target.value })} className={area} placeholder={'5: ≥95%\n4: 92–94.9%'} />
          </Block>
        </div>
      </section>

      {/* ── Monthly tracking (the "Objective N" sheet) ───────────────── */}
      {/* Edit only: a new year starts with the objectives alone; months are
          filled in later from the record's Edit page. */}
      {isEdit && (
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Objective {tab + 1} — Monthly tracking</h2>
          <p className="text-[11px] text-ink-400">Printed in the Objective sheet layout (CFPLA.C1.F.11a)</p>
        </header>
        <div className="p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Block title="Department / Process">
              <input value={t.department_process} onChange={(e) => updTrack({ department_process: e.target.value })} className="input-base w-full" />
            </Block>
            <Block title="Objective Owner">
              <input value={t.objective_owner} onChange={(e) => updTrack({ objective_owner: e.target.value })} className="input-base w-full" />
            </Block>
            <Block title="Target date of completion">
              <input type="date" data-date-free value={t.target_date} onChange={(e) => updTrack({ target_date: e.target.value })} className="input-base w-full" />
            </Block>
          </div>

          <Block title="Monitoring Frequency and result" hint="Fetched from records">
            <div className="flex items-start gap-2 text-sm text-ink-500">
              <Database className="w-4 h-4 mt-0.5 shrink-0 text-brand-500" />
              {obj.kpi_docs.length ? (
                <p>
                  Each month&apos;s values are counted from the records filed on{' '}
                  <span className="font-semibold text-ink-600">{obj.kpi_docs.map(kpiLabel).join(', ')}</span>
                  {rec.warehouse ? ` at ${rec.warehouse}` : ''}, then the objective&apos;s Target. Change the
                  KPI / Tracking Method above to change what is shown.
                </p>
              ) : (
                <p>Choose a page under KPI / Tracking Method above — the monthly values are fetched from its records.</p>
              )}
            </div>
          </Block>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {QUARTERS.map((q) => (
              <Block key={q} title={`${q} — Action plan`}>
                <textarea
                  rows={3}
                  value={t.quarters[q].action_plan}
                  onChange={(e) => updTrack({ quarters: { ...t.quarters, [q]: { ...t.quarters[q], action_plan: e.target.value } } })}
                  className={area}
                />
                <input
                  value={t.quarters[q].responsibility}
                  onChange={(e) => updTrack({ quarters: { ...t.quarters, [q]: { ...t.quarters[q], responsibility: e.target.value } } })}
                  className="input-base w-full mt-2 text-sm"
                  placeholder="Responsibility"
                />
              </Block>
            ))}
          </div>

          {/* Month picker */}
          <div className="rounded-xl border border-cream-300 overflow-hidden">
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1 p-1.5 bg-cream-100/60 border-b border-cream-300">
              {t.months.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setMonthIdx(i)}
                  className={`rounded-lg px-1 py-1.5 text-center border transition-colors ${i === monthIdx ? 'ring-2 ring-brand-500 ring-offset-1' : ''} ${conclusionTone(m.conclusion)}`}
                  title={m.conclusion || 'Not recorded'}
                >
                  <div className="text-xs font-bold">{MONTH_NAMES[i].slice(0, 3)}</div>
                  <div className="text-[10px] truncate">{m.conclusion ? m.conclusion.replace(' Achieved', '') : '—'}</div>
                </button>
              ))}
            </div>

            <table className="w-full text-sm">
              <caption className="text-left px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-ink-500">
                {MONTH_NAMES[monthIdx]} {rec.year} · {QUARTERS[Math.floor(monthIdx / 3)]}
              </caption>
              <tbody className="divide-y divide-cream-300">
                <tr>
                  <th className="w-[38%] sm:w-64 px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Month</th>
                  <td className="px-3 py-2 text-ink-600">
                    {fetched.date ? fmtDate(fetched.date) : `${MONTH_NAMES[monthIdx]} ${rec.year}`}
                    {kpiState === 'loading' && <Loader2 className="inline w-3.5 h-3.5 ml-2 animate-spin text-ink-300" />}
                    {kpiState === 'error' && <span className="ml-2 text-xs text-danger-600">Could not load values from the records</span>}
                  </td>
                </tr>
                {kpi.metrics.map((label) => (
                  <tr key={label} className="bg-cream-50/50">
                    <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">{label}</th>
                    <td className="px-3 py-2 text-ink-600" title="Counted from the records">
                      {fetched.values[label] || <span className="text-ink-300">No records</span>}
                    </td>
                  </tr>
                ))}
                <tr className="bg-cream-50/50">
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Target</th>
                  <td className="px-3 py-2 text-ink-600">{targetText(obj) || <span className="text-ink-300">—</span>}</td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Planned completion</th>
                  <td className="px-3 py-1.5"><input type="date" data-date-free value={month.planned_completion} onChange={(e) => updMonth(monthIdx, { planned_completion: e.target.value })} className="input-base !py-1.5 w-full sm:max-w-xs" /></td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Conclusion</th>
                  <td className="px-3 py-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      {CONCLUSIONS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updMonth(monthIdx, { conclusion: (month.conclusion === c ? '' : c) as Conclusion })}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${month.conclusion === c ? conclusionTone(c) : 'border-cream-300 text-ink-400 hover:bg-cream-100'}`}
                          aria-pressed={month.conclusion === c}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left align-top">
                    <input
                      value={t.action_label}
                      onChange={(e) => updTrack({ action_label: e.target.value })}
                      className="w-full bg-transparent text-xs font-semibold text-ink-500 outline-none border-b border-dashed border-cream-300 focus:border-brand-400"
                      aria-label="Action column heading"
                      title="Column heading on the printed sheet"
                    />
                  </th>
                  <td className="px-3 py-1.5"><textarea rows={2} value={month.action_status} onChange={(e) => updMonth(monthIdx, { action_status: e.target.value })} className={area} /></td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-top">Remarks by process owner</th>
                  <td className="px-3 py-1.5"><textarea rows={2} value={month.remarks} onChange={(e) => updMonth(monthIdx, { remarks: e.target.value })} className={area} /></td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Signature with date</th>
                  <td className="px-3 py-1.5"><input value={month.signature} onChange={(e) => updMonth(monthIdx, { signature: e.target.value })} className="input-base !py-1.5 w-full sm:max-w-sm" /></td>
                </tr>
                <tr>
                  <th className="px-3.5 py-2 text-left text-xs font-semibold text-ink-500 align-middle">Reviewed by MR</th>
                  <td className="px-3 py-1.5"><input value={month.reviewed_by} onChange={(e) => updMonth(monthIdx, { reviewed_by: e.target.value })} className="input-base !py-1.5 w-full sm:max-w-sm" /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Block title="Conclusion" wide>
              <textarea rows={2} value={t.conclusion} onChange={(e) => updTrack({ conclusion: e.target.value })} className={area} />
            </Block>
            <Block title="Prepared / Verified by">
              <div className="grid grid-cols-2 gap-2">
                <input value={t.prepared_by} onChange={(e) => updTrack({ prepared_by: e.target.value })} className="input-base w-full" aria-label="Prepared by" />
                <input value={t.verified_by} onChange={(e) => updTrack({ verified_by: e.target.value })} className="input-base w-full" aria-label="Verified by" />
              </div>
            </Block>
          </div>
        </div>
      </section>
      )}

      {/* ── Performance check: values no record supplies ─────────────── */}
      {isEdit && (
        <section className="surface-card overflow-hidden">
          <header className="px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
            <h2 className="text-sm font-bold text-ink-600">Performance check — monthly values</h2>
            <p className="text-[11px] text-ink-400">
              GMP score and complaints come from the records when they exist (shown in grey). Training Completion is the number trained on that month&apos;s Training Attendance Sheets ÷ the total employees &amp; workers you enter. Enter the rest here — they are scored quarterly on the record page.
            </p>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-cream-100/70 border-b border-cream-300">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-ink-400 w-28">Month</th>
                  {PERF_KPIS.map((k) => (
                    <th key={k.key} className="px-2 py-2 text-left text-[11px] font-semibold uppercase text-ink-400">
                      {k.label}{k.unit ? ' (%)' : ''}
                      <div className="font-normal normal-case text-ink-300">Target {k.target}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300">
                {MONTH_NAMES.map((name, i) => (
                  <tr key={name} className={i % 3 === 0 ? 'border-t-2 border-cream-300' : ''}>
                    <th className="px-3 py-1.5 text-left text-xs font-semibold text-ink-500">
                      {name.slice(0, 3)} <span className="text-ink-300 font-normal">· {QUARTERS[Math.floor(i / 3)]}</span>
                    </th>
                    {PERF_KPIS.map((k) => {
                      const ratio = ratioParts(k, i + 1, allKpi, rec.performance.entered)
                      if (k.ratio && ratio?.count != null) {
                        return (
                          <td key={k.key} className="px-2 py-1">
                            <div className="flex items-center gap-1.5">
                              <span className="whitespace-nowrap text-xs text-ink-500" title="Trained, from the Training Attendance Sheets">
                                {ratio.count} /
                              </span>
                              <input
                                inputMode="numeric"
                                value={rec.performance.entered[k.ratio.totalKey]?.[String(i + 1)] ?? ''}
                                onChange={(e) => setEntered(k.ratio!.totalKey, i + 1, e.target.value)}
                                className="input-base !py-1.5 w-20"
                                placeholder="Total"
                                title={k.ratio.totalLabel}
                                aria-label={`${k.ratio.totalLabel}, ${name}`}
                              />
                              <span className="whitespace-nowrap rounded-lg bg-cream-100 px-2 py-1.5 text-ink-500" title="Counted from the records">
                                {ratio.pct != null ? fmtNum(ratio.pct, k.unit) : '—'}
                              </span>
                            </div>
                          </td>
                        )
                      }
                      const mv = monthValue(k, i + 1, allKpi, {})
                      return (
                        <td key={k.key} className="px-2 py-1">
                          {mv.source === 'records' ? (
                            <span className="block px-2 py-1.5 rounded-lg bg-cream-100 text-ink-500" title="Counted from the records">
                              {fmtNum(mv.value, k.unit)}
                            </span>
                          ) : (
                            <input
                              inputMode="decimal"
                              value={rec.performance.entered[k.key]?.[String(i + 1)] ?? ''}
                              onChange={(e) => setEntered(k.key, i + 1, e.target.value)}
                              className="input-base !py-1.5 w-full"
                              aria-label={`${k.label}, ${name}`}
                              placeholder={k.ratio ? 'No sheet — %' : undefined}
                              title={k.ratio ? 'No Training Attendance Sheet this month — enter the % by hand' : undefined}
                            />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
        {error && <span className="text-xs font-semibold text-danger-600 sm:mr-auto">{error}</span>}
        <button type="button" onClick={handleSubmit} disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : isEdit ? 'Update' : 'Submit'}
        </button>
      </div>
    </div>
  )
}
