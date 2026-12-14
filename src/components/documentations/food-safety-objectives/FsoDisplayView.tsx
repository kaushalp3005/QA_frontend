'use client'

import { Fragment, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Pencil, Printer, Trash2 } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useDocEditBlocked } from '@/lib/useFormRestrictions'
import { canDeleteDoc, docsApi } from '@/lib/api/documentations'
import {
  EMPTY_KPI, FSO_BASE, FSO_FORM_TYPE, MONTH_NAMES, conclusionTone, fmtDate, kpiLabel, normalizeRecord,
  type FsoRecord, type KpiValues,
} from './fso'
import FsoPerformance from './FsoPerformance'
import { FSO_SCHEME } from './schemes'

// Header block of the Display sheet (CFPLA.C1.F.11).
export const DISPLAY_DOC = { docNo: 'CFPLA.C1.F.11', issueDate: '12/01/2023', issueNo: '03', revDate: '01/02/2025', revNo: '02' }

const lines = (s: string) => s.split('\n').filter((l) => l.trim())

function Multiline({ text }: { text: string }) {
  const ls = lines(text)
  if (!ls.length) return <span className="text-ink-300">—</span>
  if (ls.length === 1) return <>{ls[0]}</>
  return (
    <ul className="space-y-0.5">
      {ls.map((l, i) => <li key={i}>{l}</li>)}
    </ul>
  )
}

/** The Display sheet, as filled — opened from the Food Safety Objectives list. */
export default function FsoDisplayView() {
  // Editing saved Documentation records is for admins (qc_users.is_super_admin).
  const editBlocked = useDocEditBlocked('food-safety-objectives')
  const router = useRouter()
  const id = Number(useParams().id)
  const [rec, setRec] = useState<FsoRecord | null>(null)
  const [nav, setNav] = useState<{ prev: number | null; next: number | null }>({ prev: null, next: null })
  const [loading, setLoading] = useState(true)
  // Each objective's monthly values counted from its KPI pages — the
  // performance check scores GMP and complaints from these.
  const [fetched, setFetched] = useState<KpiValues[]>([])
  const [fetching, setFetching] = useState(false)

  useEffect(() => {
    if (!rec) return
    let live = true
    setFetching(true)
    Promise.all(
      rec.objectives.map((o) =>
        o.kpi_docs.length
          ? docsApi.fsoKpiValues(rec.year, o.kpi_docs, rec.warehouse).then((r) => r.data).catch(() => EMPTY_KPI)
          : Promise.resolve(EMPTY_KPI),
      ),
    )
      .then((all) => { if (live) setFetched(all) })
      .finally(() => { if (live) setFetching(false) })
    return () => { live = false }
  }, [rec])

  useEffect(() => {
    if (!id) return
    setLoading(true)
    docsApi.get(FSO_FORM_TYPE, id)
      .then((res) => {
        setRec(normalizeRecord(res.data))
        setNav({ prev: res.data._prev_id ?? null, next: res.data._next_id ?? null })
      })
      .catch((e) => { console.error('Failed to load record:', e); setRec(null) })
      .finally(() => setLoading(false))
  }, [id])

  const canDelete = canDeleteDoc(FSO_FORM_TYPE, rec?.warehouse)

  const handleDelete = async () => {
    if (!confirm('Delete this year of Food Safety Objectives, including all monthly tracking?')) return
    try {
      await docsApi.delete(FSO_FORM_TYPE, id)
      router.push(FSO_BASE)
    } catch (e: any) {
      alert(e?.message || 'Delete failed')
    }
  }

  if (loading) return <DashboardLayout><div className="text-center py-10 text-ink-400">Loading…</div></DashboardLayout>
  if (!rec) return <DashboardLayout><div className="text-center py-10 text-danger-600">Record not found.</div></DashboardLayout>

  const th = 'border border-cream-300 bg-cream-100/70 px-2.5 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-ink-500 align-bottom'
  const td = 'border border-cream-300 px-2.5 py-2 align-top text-[13px] text-ink-600 leading-snug'

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => router.push(FSO_BASE)} className="shrink-0 flex items-center justify-center w-9 h-9 rounded-full border border-cream-300 hover:bg-cream-100" title="Back to list">
              <ArrowLeft className="w-4 h-4 text-ink-500" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-semibold text-ink-700 leading-tight break-words">Food Safety Objectives — Display</h1>
              <p className="text-sm text-ink-400">{rec.period_label || rec.year} · Record #{rec.id}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => nav.prev && router.push(`${FSO_BASE}/${nav.prev}`)} disabled={!nav.prev} className="w-9 h-9 rounded-full border border-cream-300 flex items-center justify-center hover:bg-cream-100 disabled:opacity-30" title="Previous record">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => nav.next && router.push(`${FSO_BASE}/${nav.next}`)} disabled={!nav.next} className="w-9 h-9 rounded-full border border-cream-300 flex items-center justify-center hover:bg-cream-100 disabled:opacity-30" title="Next record">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button onClick={() => router.push(`${FSO_BASE}/print?id=${id}`)} className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600">
              <Printer className="w-4 h-4" /> Print
            </button>
            {!editBlocked && (
              <button onClick={() => router.push(`${FSO_BASE}/${id}/edit`)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-success-600 text-white rounded-lg hover:bg-success-700">
                <Pencil className="w-4 h-4" /> Edit
              </button>
            )}
            {canDelete && (
              <button onClick={handleDelete} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-danger-600 text-white rounded-lg hover:bg-danger-700">
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            )}
          </div>
        </div>

        {/* Sheet */}
        <div className="surface-card p-4 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start gap-4 border-b border-cream-300 pb-4">
            <img src="/candor-logo.jpg" alt="Candor" className="w-20 h-auto shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-lg font-bold text-ink-700">CANDOR FOODS PVT LTD</div>
              <div className="text-sm text-ink-500">Document Name: Food Safety Objectives</div>
              <div className="text-sm text-ink-500">Document No.: {DISPLAY_DOC.docNo}</div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-ink-500 shrink-0">
              <dt>Issue Date:</dt><dd className="font-semibold">{DISPLAY_DOC.issueDate}</dd>
              <dt>Issue No.:</dt><dd className="font-semibold">{DISPLAY_DOC.issueNo}</dd>
              <dt>Revision Date:</dt><dd className="font-semibold">{DISPLAY_DOC.revDate}</dd>
              <dt>Revision Number:</dt><dd className="font-semibold">{DISPLAY_DOC.revNo}</dd>
            </dl>
          </div>

          <div className="text-center">
            <div className="text-sm sm:text-base font-bold tracking-wide text-ink-700">SAFETY, AUTHENTICITY, LEGALITY AND QUALITY OBJECTIVES</div>
            <div className="text-sm font-semibold text-brand-600">{rec.period_label}</div>
          </div>

          {/* Wide screens: the sheet's table. Phones: one card per objective. */}
          <div className="hidden lg:block">
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-12" /><col className="w-[11%]" /><col className="w-[16%]" /><col className="w-[7%]" />
                <col className="w-[12%]" /><col className="w-[16%]" /><col className="w-[17%]" /><col />
              </colgroup>
              <thead>
                <tr>
                  <th className={th}>Sr.</th><th className={th}>Department</th><th className={th}>Objective</th><th className={th}>Target</th>
                  <th className={th}>Responsibility</th><th className={th}>KPI / Tracking Method</th><th className={th}>Action Plan</th><th className={th}>Rating Criteria</th>
                </tr>
              </thead>
              <tbody>
                {rec.objectives.map((o, i) => (
                  <Fragment key={i}>
                    <tr>
                      <td className={`${td} text-center font-semibold`}>{i + 1}</td>
                      <td className={`${td} font-semibold`}>{o.department || '—'}</td>
                      <td className={td}>{o.objective || '—'}</td>
                      <td className={td}><Multiline text={o.target} /></td>
                      <td className={td}>{o.responsibility || '—'}</td>
                      <td className={td}><Kpi docs={o.kpi_docs} notes={o.kpi_notes} /></td>
                      <td className={td}><Multiline text={o.action_plan} /></td>
                      <td className={`${td} whitespace-pre-line`}>{o.rating_criteria || '—'}</td>
                    </tr>
                    <tr>
                      <td className="border border-cream-300" />
                      <td colSpan={7} className="border border-cream-300 px-2.5 py-1.5 bg-cream-50/60">
                        <MonthStrip rec={rec} index={i} />
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-3">
            {rec.objectives.map((o, i) => (
              <div key={i} className="rounded-xl border border-cream-300 overflow-hidden">
                <div className="px-3.5 py-2 bg-cream-100/70 border-b border-cream-300 flex items-center gap-2">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <span className="min-w-0 text-sm font-bold text-ink-600 break-words">{o.department || 'Objective'}</span>
                </div>
                <dl className="divide-y divide-cream-300 text-sm">
                  {([
                    ['Objective', o.objective], ['Target', o.target], ['Responsibility', o.responsibility],
                  ] as const).map(([k, v]) => (
                    <div key={k} className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">{k}</dt><dd className="text-ink-600 whitespace-pre-line">{v || '—'}</dd></div>
                  ))}
                  <div className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">KPI / Tracking Method</dt><dd className="text-ink-600"><Kpi docs={o.kpi_docs} notes={o.kpi_notes} /></dd></div>
                  <div className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">Action Plan</dt><dd className="text-ink-600"><Multiline text={o.action_plan} /></dd></div>
                  <div className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">Rating Criteria</dt><dd className="text-ink-600 whitespace-pre-line">{o.rating_criteria || '—'}</dd></div>
                  <div className="px-3.5 py-2"><MonthStrip rec={rec} index={i} /></div>
                </dl>
              </div>
            ))}
          </div>

          {/* Signature block */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm border-t border-cream-300 pt-4">
            <div><span className="text-ink-400">Signature (H.BOD):</span> <span className="font-semibold text-ink-600">{rec.hbod_name || '—'}</span></div>
            <div><span className="text-ink-400">Dated:</span> <span className="font-semibold text-ink-600">{fmtDate(rec.signed_date) || '—'}</span></div>
            <div className="sm:text-right"><span className="text-ink-400">Prepared by:</span> <span className="font-semibold text-ink-600">{rec.prepared_by || '—'}</span>
              <span className="text-ink-300 mx-2">·</span><span className="text-ink-400">Approved by:</span> <span className="font-semibold text-ink-600">{rec.approved_by || '—'}</span></div>
          </div>
        </div>

        <FsoPerformance scheme={FSO_SCHEME} rec={rec} fetched={fetched} loading={fetching} />
      </div>
    </DashboardLayout>
  )
}

function Kpi({ docs, notes }: { docs: string[]; notes: string }) {
  if (!docs.length && !notes.trim()) return <span className="text-ink-300">—</span>
  return (
    <div className="space-y-1.5">
      {docs.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {docs.map((href) => (
            <Link key={href} href={href} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100">
              {kpiLabel(href)} <ExternalLink className="w-3 h-3" />
            </Link>
          ))}
        </div>
      )}
      {notes.trim() && <div className="text-xs text-ink-400"><Multiline text={notes} /></div>}
    </div>
  )
}

/** Twelve month chips coloured by each month's conclusion on the tracking sheet. */
function MonthStrip({ rec, index }: { rec: FsoRecord; index: number }) {
  const months = rec.objectives[index].tracking.months
  const done = months.filter((m) => m.conclusion === 'Achieved').length
  const recorded = months.filter((m) => m.conclusion).length
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-[11px] font-semibold text-ink-400 mr-1">Monthly tracking:</span>
      {months.map((m, j) => (
        <span key={j} title={`${MONTH_NAMES[j]}: ${m.conclusion || 'not recorded'}`} className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${conclusionTone(m.conclusion)}`}>
          {MONTH_NAMES[j].slice(0, 3)}
        </span>
      ))}
      <span className="text-[11px] text-ink-400 ml-1">{done}/{recorded || 0} achieved</span>
    </div>
  )
}
