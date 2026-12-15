'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarRange, HeartHandshake } from 'lucide-react'
import { docsApi } from '@/lib/api/documentations'
import KpiDocSelect from '../food-safety-objectives/KpiDocSelect'
import { EMPTY_KPI, MONTH_NAMES, QUARTERS, periodFor, type KpiValues } from '../food-safety-objectives/fso'
import { fmtNum, monthValue } from '../food-safety-objectives/performance'
import { FSCE_BASE, FSCE_FORM_TYPE, FSCE_KPIS, fsceDocLists, normalizeFsce, type FsceRecord, type FsceRow } from './fsce'

interface Props {
  initialData?: Record<string, any>
  onSubmit?: (data: Record<string, any>) => Promise<void>
  isEdit?: boolean
}

/** A titled block — the sheet's column name over its field. */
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

/** What a KPI's monthly value counts, after its name in the column header. */
const MEASURE: Record<string, string> = { training_completion: '(trainings held)', repeat_nc: '[count]' }

/**
 * Columns of the monthly-values table: each KPI, and its second condition next
 * to it. The survey score keeps its KPI's name in front ("…: Survey score");
 * the behavioural score stands on its own (the user's naming, 2026-12-15).
 */
const VALUE_COLUMNS = FSCE_KPIS.flatMap((k) => [
  { key: k.key, label: k.label, target: k.target, recordMetric: k.recordMetric, unit: k.unit, measure: k.unit === '%' ? '(%)' : MEASURE[k.key] ?? '' },
  ...(k.also ? [{
    key: k.also.key,
    label: k.also.key === 'behavioural_score' ? k.also.label : `${k.label}: ${k.also.label}`,
    target: k.also.target, recordMetric: k.also.recordMetric, unit: k.also.unit, measure: k.also.unit === '%' ? '(%)' : '',
  }] : []),
])

/**
 * Food Safety Culture Evaluation — one year's record: the four culture
 * objectives (one tab each) and, when editing, the monthly values the quarterly
 * scoring uses. Values the records supply (training effectiveness, repeated
 * NCs in the GMP & GHP inspections …) are shown read-only; the rest are
 * entered here.
 */
export default function FsceForm({ initialData, onSubmit, isEdit }: Props) {
  const router = useRouter()
  const [rec, setRec] = useState<FsceRecord>(() => normalizeFsce(initialData ?? {}))
  const [tab, setTab] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [periodTouched, setPeriodTouched] = useState(
    () => !!initialData?.period_label && initialData.period_label !== periodFor(initialData.year),
  )

  const row = rec.kpis[tab]
  const kpi = FSCE_KPIS[tab]
  const setField = <K extends keyof FsceRecord>(k: K, v: FsceRecord[K]) => setRec((r) => ({ ...r, [k]: v }))
  const updRow = (patch: Partial<FsceRow>) =>
    setRec((r) => ({ ...r, kpis: r.kpis.map((x, i) => (i === tab ? { ...x, ...patch } : x)) }))

  const problems = useMemo(() => {
    const out: string[] = []
    if (!String(rec.year).match(/^\d{4}$/)) out.push('Year must be four digits.')
    rec.kpis.forEach((k, i) => { if (!k.objective.trim()) out.push(`Objective ${i + 1}: the Objective block is empty.`) })
    return out
  }, [rec])

  const handleSubmit = async () => {
    if (problems.length) { setError(problems.join(' ')); return }
    setError('')
    setSaving(true)
    const payload: Record<string, any> = {
      year: Number(rec.year),
      period_label: rec.period_label.trim(),
      prepared_by: rec.prepared_by.trim(),
      approved_by: rec.approved_by.trim(),
      kpis: rec.kpis.map((k) => ({ ...k, department: k.department.trim(), objective: k.objective.trim(), target: k.target.trim(), frequency: k.frequency.trim() })),
      performance: {
        entered: Object.fromEntries(
          Object.entries(rec.performance.entered).map(([k, months]) => [
            k,
            Object.fromEntries(Object.entries(months).map(([m, v]) => [m, String(v).trim()]).filter(([, v]) => v !== '')),
          ]),
        ),
      },
    }
    try {
      if (onSubmit) {
        await onSubmit(payload)
      } else {
        const res = await docsApi.create(FSCE_FORM_TYPE, payload)
        router.push(`${FSCE_BASE}/${res.data.id}`)
      }
    } catch (e: any) {
      setError(e?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  // Each KPI row's values counted from its KPI pages, so a month the records
  // already cover shows that value instead of an input.
  const [fetched, setFetched] = useState<KpiValues[]>([])
  const docLists = fsceDocLists(rec)
  const docsKey = docLists.map((d) => d.join('|')).join('||')
  useEffect(() => {
    if (!isEdit || !/^\d{4}$/.test(String(rec.year))) return
    let live = true
    Promise.all(
      docLists.map((docs) =>
        docs.length
          ? docsApi.fsoKpiValues(rec.year, docs, rec.warehouse).then((r) => r.data).catch(() => EMPTY_KPI)
          : Promise.resolve(EMPTY_KPI),
      ),
    ).then((all) => { if (live) setFetched(all) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, docsKey, rec.year, rec.warehouse])
  const setEntered = (key: string, m: number, v: string) =>
    setRec((r) => ({
      ...r,
      performance: { entered: { ...r.performance.entered, [key]: { ...(r.performance.entered[key] ?? {}), [String(m)]: v } } },
    }))

  return (
    <div className="space-y-5">
      {/* ── Sheet details ─────────────────────────────────────────────── */}
      <section className="surface-card p-4 sm:p-5">
        <h2 className="text-sm font-bold text-ink-600 mb-3 flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-brand-500" /> Food Safety Culture Development Plan — Objectives Evaluation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
            <input value={rec.period_label} onChange={(e) => { setPeriodTouched(true); setField('period_label', e.target.value) }} className="input-base mt-1" />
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
      <div className="surface-card p-1.5 flex gap-1 overflow-x-auto" role="tablist" aria-label="Culture objectives">
        {rec.kpis.map((k, i) => (
          <button
            key={k.key}
            type="button"
            role="tab"
            aria-selected={i === tab}
            onClick={() => setTab(i)}
            className={`shrink-0 text-left rounded-lg px-3.5 py-2 transition-colors max-w-[220px] ${i === tab ? 'bg-brand-500 text-white shadow-sm' : 'text-ink-500 hover:bg-cream-100'}`}
          >
            <div className="text-sm font-bold">Objective {i + 1}</div>
            <div className={`text-[11px] truncate ${i === tab ? 'text-white/80' : 'text-ink-300'}`}>{FSCE_KPIS[i].label}</div>
          </button>
        ))}
      </div>

      {/* ── The selected objective's parameters ──────────────────────── */}
      <section className="surface-card overflow-hidden">
        <header className="flex items-center gap-2.5 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><HeartHandshake className="w-4 h-4" /></div>
          <div>
            <h2 className="text-sm font-bold text-ink-600">Objective {tab + 1} — {kpi.label}</h2>
            <p className="text-[11px] text-ink-400">Food Safety Culture objective</p>
          </div>
        </header>
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Block title="Responsible">
            <input value={row.department} onChange={(e) => updRow({ department: e.target.value })} className="input-base w-full" />
          </Block>
          <Block title="Target">
            <input value={row.target} onChange={(e) => updRow({ target: e.target.value })} className="input-base w-full" />
          </Block>
          <Block title="Measurement Frequency" wide>
            <input value={row.frequency} onChange={(e) => updRow({ frequency: e.target.value })} className="input-base w-full" />
          </Block>
          <Block title="Objective" wide>
            <textarea rows={2} value={row.objective} onChange={(e) => updRow({ objective: e.target.value })} className={area} />
          </Block>
          <Block
            title="KPI / Tracking Method"
            wide
            hint={kpi.recordMetric ? `Monthly value from the records: “${kpi.recordMetric}”${kpi.also?.recordMetric ? ` and “${kpi.also.recordMetric}”` : ''}` : 'No record supplies this value — enter it monthly'}
          >
            <KpiDocSelect value={row.kpi_docs} onChange={(next) => updRow({ kpi_docs: next })} />
          </Block>
          <Block title="Rating Criteria" hint={`Weight ${Math.round(kpi.weight * 100)}%`} wide>
            <p className="text-sm text-ink-600">{kpi.ruleText}</p>
            <p className="text-[11px] text-ink-400 mt-1">Rated on the average of the quarter&apos;s months, as on the evaluation sheet.</p>
          </Block>
        </div>
      </section>

      {/* ── Monthly values (edit only, as on Food Safety Objectives) ─── */}
      {isEdit && (
        <section className="surface-card overflow-hidden">
          <header className="px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
            <h2 className="text-sm font-bold text-ink-600">Monthly values</h2>
            <p className="text-[11px] text-ink-400">
              Values the records supply are shown in grey. Enter the rest here (in %; for Training Completion the number of food safety culture trainings held; for Repeated NC the number of repeated NCs — 0 or 1 scores 100%, more scores 0%; for the behavioural score the average NCs per floor) — leave a month blank when nothing happened, it is not counted in the quarter&apos;s average.
            </p>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-sm">
              <thead className="bg-cream-100/70 border-b border-cream-300">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-ink-400 w-28">Month</th>
                  {VALUE_COLUMNS.map((k) => (
                    <th key={k.key} className="px-2 py-2 text-left text-[11px] font-semibold uppercase text-ink-400">
                      {k.label} {k.measure}
                      <div className="font-normal normal-case text-ink-300">{k.target ? `Target ${k.target}` : 'Recorded, not rated'}</div>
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
                    {VALUE_COLUMNS.map((k) => {
                      const mv = monthValue(k, i + 1, fetched, {})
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
