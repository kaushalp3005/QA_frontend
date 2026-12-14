'use client'
import { Dash, Field, Sign, StatusBadge, TextBlock, fmtDate, isBlank, type Row } from './viewKit'

/**
 * Inward Raw Material Check — `entries`: one card per inward lot with its
 * chemical parameters and a nested sensory evaluation table.
 */
const PARAMS: { label: string; key: string }[] = [
  { label: 'Moisture % (IR)', key: 'moisture_ir' },
  { label: 'Fat %', key: 'fat' },
  { label: 'Acid value', key: 'acid_value' },
  { label: 'Peroxide value', key: 'peroxide_value' },
]

const txt = (v: unknown) => (isBlank(v) ? <Dash /> : <>{String(v)}</>)

export default function InwardRmCheckView({ record }: { record: Row }) {
  const entries: Row[] = Array.isArray(record?.entries) ? record.entries : []
  const wh = record?.warehouse
  if (!entries.length) return <p className="text-sm text-ink-400">No materials recorded</p>

  return (
    <div className="space-y-3">
      {entries.map((e, i) => {
        const sensory: Row[] = Array.isArray(e?.sensory) ? e.sensory : []
        return (
          <div key={i} className="rounded-lg border border-cream-300 bg-white p-3">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2 border-b border-cream-200 pb-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-700">{txt(e?.material_name)}</p>
                <p className="text-xs text-ink-500">
                  {[e?.vendor_name, !isBlank(e?.lot_number) ? `Lot ${e.lot_number}` : ''].filter((x) => !isBlank(x)).join(' · ') || '—'}
                </p>
              </div>
              <span className="text-[11px] text-ink-400">Entry {i + 1}</span>
            </div>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
              <Field label="Inward date">{isBlank(e?.inward_date) ? <Dash /> : fmtDate(e.inward_date)}</Field>
              <Field label="Customer">{txt(e?.customer_name)}</Field>
              <Field label="Quantity (kg)">{txt(e?.quantity_kg)}</Field>
              <Field label="Mfg date">{isBlank(e?.mfg_date) ? <Dash /> : fmtDate(e.mfg_date)}</Field>
              <Field label="Expiry date">{isBlank(e?.exp_date) ? <Dash /> : fmtDate(e.exp_date)}</Field>
              <Field label="Packaging condition">{txt(e?.packaging_condition)}</Field>
            </dl>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PARAMS.map((p) => (
                <div key={p.key} className="rounded-md bg-cream-50 px-2 py-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{p.label}</p>
                  <p className="text-sm font-bold tabular-nums text-ink-700">{txt(e?.[p.key])}</p>
                </div>
              ))}
            </div>

            {sensory.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-400">Sensory evaluation</p>
                <ul className="divide-y divide-cream-200 rounded-md border border-cream-200">
                  {sensory.map((s, k) => (
                    <li key={k} className="flex flex-col gap-1 px-2 py-1.5 sm:flex-row sm:items-center sm:gap-3">
                      <span className="w-28 shrink-0 text-xs font-semibold text-ink-700">{txt(s?.parameter)}</span>
                      <span className="flex-1 text-xs text-ink-600">
                        {txt(s?.observations)}
                        {!isBlank(s?.defects) && <span className="text-ink-400"> · Defects: {String(s.defects)}</span>}
                      </span>
                      <span className="shrink-0">
                        <StatusBadge value={s?.result} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-cream-200 pt-2">
              <Field label="Remarks" wide>
                <TextBlock value={e?.remarks} />
              </Field>
              <Field label="Checked by">
                <Sign name={e?.checked_by} warehouse={wh} />
              </Field>
              <Field label="Verified by">
                <Sign name={e?.verified_by} warehouse={wh} />
              </Field>
            </dl>
          </div>
        )
      })}
    </div>
  )
}
