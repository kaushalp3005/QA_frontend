'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Pencil, Printer, Trash2 } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useDocEditBlocked } from '@/lib/useFormRestrictions'
import { canDeleteDoc, docsApi } from '@/lib/api/documentations'
import { EMPTY_KPI, kpiLabel, type KpiValues } from '../food-safety-objectives/fso'
import FsoPerformance from '../food-safety-objectives/FsoPerformance'
import { FSCE_BASE, FSCE_FORM_TYPE, FSCE_KPIS, FSCE_SCHEME, fsceDocLists, normalizeFsce, type FsceRecord } from './fsce'

function Docs({ docs }: { docs: string[] }) {
  if (!docs.length) return <span className="text-ink-300">Entered monthly</span>
  return (
    <div className="flex flex-wrap gap-1">
      {docs.map((href) => (
        <Link key={href} href={href} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100">
          {kpiLabel(href)} <ExternalLink className="w-3 h-3" />
        </Link>
      ))}
    </div>
  )
}

/** One year's Food Safety Culture Evaluation: its objectives and their quarterly scoring. */
export default function FsceDisplayView() {
  // Editing saved Documentation records is for admins (qc_users.is_super_admin).
  const editBlocked = useDocEditBlocked('food-safety-culture-evaluation')
  const router = useRouter()
  const id = Number(useParams().id)
  const [rec, setRec] = useState<FsceRecord | null>(null)
  const [nav, setNav] = useState<{ prev: number | null; next: number | null }>({ prev: null, next: null })
  const [loading, setLoading] = useState(true)
  const [fetched, setFetched] = useState<KpiValues[]>([])
  const [fetching, setFetching] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    docsApi.get(FSCE_FORM_TYPE, id)
      .then((res) => {
        setRec(normalizeFsce(res.data))
        setNav({ prev: res.data._prev_id ?? null, next: res.data._next_id ?? null })
      })
      .catch((e) => { console.error('Failed to load record:', e); setRec(null) })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!rec) return
    let live = true
    setFetching(true)
    Promise.all(
      fsceDocLists(rec).map((docs) =>
        docs.length
          ? docsApi.fsoKpiValues(rec.year, docs, rec.warehouse).then((r) => r.data).catch(() => EMPTY_KPI)
          : Promise.resolve(EMPTY_KPI),
      ),
    )
      .then((all) => { if (live) setFetched(all) })
      .finally(() => { if (live) setFetching(false) })
    return () => { live = false }
  }, [rec])

  const canDelete = canDeleteDoc(FSCE_FORM_TYPE, rec?.warehouse)
  const handleDelete = async () => {
    if (!confirm('Delete this year of the Food Safety Culture Evaluation, including its monthly values?')) return
    try {
      await docsApi.delete(FSCE_FORM_TYPE, id)
      router.push(FSCE_BASE)
    } catch (e: any) {
      alert(e?.message || 'Delete failed')
    }
  }

  if (loading) return <DashboardLayout><div className="text-center py-10 text-ink-400">Loading…</div></DashboardLayout>
  if (!rec) return <DashboardLayout><div className="text-center py-10 text-danger-600">Record not found.</div></DashboardLayout>

  const doc = FSCE_SCHEME.header(rec.warehouse)
  const th = 'border border-cream-300 bg-cream-100/70 px-2.5 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-ink-500 align-bottom'
  const td = 'border border-cream-300 px-2.5 py-2 align-top text-[13px] text-ink-600 leading-snug'

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => router.push(FSCE_BASE)} className="shrink-0 flex items-center justify-center w-9 h-9 rounded-full border border-cream-300 hover:bg-cream-100" title="Back to list">
              <ArrowLeft className="w-4 h-4 text-ink-500" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-semibold text-ink-700 leading-tight break-words">Food Safety Culture Evaluation</h1>
              <p className="text-sm text-ink-400">{rec.period_label || rec.year} · Record #{rec.id}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => nav.prev && router.push(`${FSCE_BASE}/${nav.prev}`)} disabled={!nav.prev} className="w-9 h-9 rounded-full border border-cream-300 flex items-center justify-center hover:bg-cream-100 disabled:opacity-30" title="Previous record">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => nav.next && router.push(`${FSCE_BASE}/${nav.next}`)} disabled={!nav.next} className="w-9 h-9 rounded-full border border-cream-300 flex items-center justify-center hover:bg-cream-100 disabled:opacity-30" title="Next record">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button onClick={() => router.push(FSCE_SCHEME.printHref(id))} className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600">
              <Printer className="w-4 h-4" /> Print
            </button>
            {!editBlocked && (
              <button onClick={() => router.push(`${FSCE_BASE}/${id}/edit`)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-success-600 text-white rounded-lg hover:bg-success-700">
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

        <div className="surface-card p-4 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start gap-4 border-b border-cream-300 pb-4">
            <img src="/candor-logo.jpg" alt="Candor" className="w-20 h-auto shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-lg font-bold text-ink-700">{doc.company}</div>
              <div className="text-sm text-ink-500">Document Name: {doc.docName}</div>
              <div className="text-sm text-ink-500">Document No.: {doc.docNo}</div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-ink-500 shrink-0">
              <dt>Issue Date:</dt><dd className="font-semibold">{doc.issueDate}</dd>
              <dt>Issue No.:</dt><dd className="font-semibold">{doc.issueNo}</dd>
              <dt>Revision Date:</dt><dd className="font-semibold">{doc.revDate}</dd>
              <dt>Revision Number:</dt><dd className="font-semibold">{doc.revNo}</dd>
            </dl>
          </div>

          <div className="text-center">
            <div className="text-sm sm:text-base font-bold tracking-wide text-ink-700">FOOD SAFETY CULTURE OBJECTIVES</div>
            <div className="text-sm font-semibold text-brand-600">{rec.period_label}</div>
          </div>

          {/* Wide screens: the sheet's columns. Phones: one card per objective. */}
          <div className="hidden lg:block">
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-12" /><col className="w-[9%]" /><col className="w-[18%]" /><col className="w-[14%]" /><col className="w-[10%]" />
                <col className="w-[15%]" /><col /><col className="w-[7%]" />
              </colgroup>
              <thead>
                <tr>
                  <th className={th}>Sr.</th><th className={th}>Responsible</th><th className={th}>Objective</th><th className={th}>Target</th><th className={th}>Measurement Frequency</th>
                  <th className={th}>KPI / Tracking Method</th><th className={th}>Rating Criteria</th><th className={th}>Weight</th>
                </tr>
              </thead>
              <tbody>
                {rec.kpis.map((k, i) => (
                  <tr key={k.key}>
                    <td className={`${td} text-center font-semibold`}>{i + 1}</td>
                    <td className={`${td} font-semibold`}>{k.department || '—'}</td>
                    <td className={td}>{k.objective || '—'}</td>
                    <td className={td}>{k.target || '—'}</td>
                    <td className={td}>{k.frequency || '—'}</td>
                    <td className={td}><Docs docs={k.kpi_docs} /></td>
                    <td className={td}>{FSCE_KPIS[i].ruleText}</td>
                    <td className={`${td} text-center`}>{Math.round(FSCE_KPIS[i].weight * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-3">
            {rec.kpis.map((k, i) => (
              <div key={k.key} className="rounded-xl border border-cream-300 overflow-hidden">
                <div className="px-3.5 py-2 bg-cream-100/70 border-b border-cream-300 flex items-center gap-2">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <span className="min-w-0 text-sm font-bold text-ink-600 break-words">{k.department || 'Objective'}</span>
                  <span className="ml-auto shrink-0 rounded-full bg-cream-50 border border-cream-300 px-2 py-0.5 text-[11px] font-semibold text-ink-500">Weight {Math.round(FSCE_KPIS[i].weight * 100)}%</span>
                </div>
                <dl className="divide-y divide-cream-300 text-sm">
                  {([['Objective', k.objective], ['Target', k.target], ['Measurement Frequency', k.frequency], ['Rating Criteria', FSCE_KPIS[i].ruleText]] as const).map(([label, v]) => (
                    <div key={label} className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">{label}</dt><dd className="text-ink-600">{v || '—'}</dd></div>
                  ))}
                  <div className="px-3.5 py-2"><dt className="text-[11px] font-bold uppercase text-ink-400">KPI / Tracking Method</dt><dd className="text-ink-600"><Docs docs={k.kpi_docs} /></dd></div>
                </dl>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between gap-3 text-sm border-t border-cream-300 pt-4">
            <div><span className="text-ink-400">Prepared by:</span> <span className="font-semibold text-ink-600">{rec.prepared_by || '—'}</span></div>
            <div><span className="text-ink-400">Approved by:</span> <span className="font-semibold text-ink-600">{rec.approved_by || '—'}</span></div>
          </div>
        </div>

        <FsoPerformance scheme={FSCE_SCHEME} rec={rec} fetched={fetched} loading={fetching} />
      </div>
    </DashboardLayout>
  )
}
