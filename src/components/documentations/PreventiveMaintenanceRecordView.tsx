'use client'

import {
  PM_STATUS_LABEL,
  parsePmRows,
  pmCounts,
  pmHeaderSummary,
  pmItemDates,
  pmSections,
  pmStatus,
  type PmItemStatus,
} from '@/lib/pmChecklistDoc'

/**
 * The checklist of one Preventive Maintenance record (CFPLA.C4.F.50a / F.50b),
 * read from the `rows` JSONB the Maintenance app writes — so a sheet a
 * technician has only partly filled shows here exactly as far as they got.
 * One table per section: Sr No, equipment, checkpoint, date, status, remarks.
 */

const STATUS_STYLE: Record<PmItemStatus, string> = {
  OK: 'bg-success-50 text-success-700 border-success-200',
  NOT_OK: 'bg-danger-50 text-danger-700 border-danger-200',
  UNSET: '',
}

function StatusBadge({ status }: { status: PmItemStatus }) {
  if (status === 'UNSET') return <span className="text-xs text-ink-400">Not checked</span>
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[status]}`}>
      {PM_STATUS_LABEL[status]}
    </span>
  )
}

export function PmSheetSummary({ rows }: { rows: unknown }) {
  const { header, items } = parsePmRows(rows)
  const h = pmHeaderSummary(header)
  const c = pmCounts(items)
  const facts = [
    ['Type', h.formType],
    ['Doc No', h.docNo],
    ['Period', h.period],
    ['Done by', h.doneBy],
  ].filter(([, v]) => v)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {h.status === 'DRAFT' ? (
          <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-1 text-xs font-semibold">
            Draft — still being filled by Maintenance
          </span>
        ) : h.status ? (
          <span className="rounded-full bg-success-50 border border-success-200 text-success-700 px-2.5 py-1 text-xs font-semibold">
            Submitted by Maintenance
          </span>
        ) : null}
        <span className="text-xs font-semibold text-ink-500">
          {items.length - c.UNSET}/{items.length} checked
        </span>
      </div>
      {facts.length > 0 && (
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="text-ink-400">{k}:</dt>
              <dd className="font-medium text-ink-600">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-success-50 text-success-700 px-2.5 py-1">OK: {c.OK}</span>
        <span className="rounded-full bg-danger-50 text-danger-700 px-2.5 py-1">Not OK: {c.NOT_OK}</span>
        <span className="rounded-full bg-cream-100 border border-cream-300 text-ink-400 px-2.5 py-1">Not checked: {c.UNSET}</span>
      </div>
    </div>
  )
}

export default function PreventiveMaintenanceRecordView({ rows }: { rows: unknown }) {
  const { header, items } = parsePmRows(rows)
  const h = pmHeaderSummary(header)
  if (items.length === 0) return <p className="text-sm text-ink-400">No checklist items on this record.</p>

  return (
    <div className="space-y-5">
      <PmSheetSummary rows={rows} />
      {h.remarks && (
        <p className="text-sm text-ink-600">
          <span className="text-ink-400">Remarks: </span>
          {h.remarks}
        </p>
      )}

      {pmSections(items).map((sec) => (
        <div key={sec.section}>
          <h3 className="text-sm font-bold text-ink-600 mb-2">
            {sec.section}
            <span className="ml-2 text-[11px] font-semibold text-ink-400">
              {sec.rows.filter((r) => pmStatus(r.item.status) !== 'UNSET').length}/{sec.rows.length} checked
            </span>
          </h3>
          <div className="overflow-x-auto rounded-lg border border-cream-300">
            <table className="w-full text-sm">
              <thead className="bg-cream-100 text-xs text-ink-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold w-14">Sr No</th>
                  <th className="px-3 py-2 text-left font-semibold">Equipment</th>
                  <th className="px-3 py-2 text-left font-semibold">Checkpoint</th>
                  <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Date</th>
                  <th className="px-3 py-2 text-left font-semibold w-28">Status</th>
                  <th className="px-3 py-2 text-left font-semibold">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {sec.rows.map(({ item, index }) => {
                  const st = pmStatus(item.status)
                  return (
                    <tr key={index} className={st === 'NOT_OK' ? 'bg-danger-50/40' : ''}>
                      <td className="px-3 py-2 text-ink-400">{item.sr_no ?? '—'}</td>
                      <td className="px-3 py-2 font-semibold text-ink-600">{item.equipment || '—'}</td>
                      <td className="px-3 py-2 text-xs text-ink-500">{item.checkpoint || '—'}</td>
                      <td className="px-3 py-2 text-xs text-ink-500 whitespace-nowrap">{pmItemDates(item) || '—'}</td>
                      <td className="px-3 py-2"><StatusBadge status={st} /></td>
                      <td className="px-3 py-2 text-ink-600">{item.remarks || <span className="text-ink-300">—</span>}</td>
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
