'use client'
import { Dash, Field, Sign, TextBlock, fmtDate, isBlank, pick, type Row } from './viewKit'

/**
 * Finished Good Chemical Analysis — `entries`: one card per FG sample with its
 * six chemical parameters as tiles.
 */
const PARAMS: { label: string; keys: string[] }[] = [
  { label: 'Moisture % (hot air)', keys: ['moisture_hot_air'] },
  { label: 'Moisture % (IR)', keys: ['moisture_ir'] },
  { label: 'Acid value', keys: ['acid_value'] },
  { label: 'Peroxide value', keys: ['peroxide_value'] },
  { label: 'Salt %', keys: ['salt', 'salt_percent'] },
  { label: 'Fat %', keys: ['fat', 'fat_percent'] },
]

export default function FgChemicalAnalysisView({ record }: { record: Row }) {
  const entries: Row[] = Array.isArray(record?.entries) ? record.entries : []
  const wh = record?.warehouse
  if (!entries.length) return <p className="text-sm text-ink-400">No samples</p>

  return (
    <div className="space-y-3">
      {entries.map((e, i) => (
        <div key={i} className="rounded-lg border border-cream-300 bg-white p-3">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2 border-b border-cream-200 pb-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-700">{isBlank(e?.product_name) ? <Dash /> : String(e.product_name)}</p>
              <p className="text-xs text-ink-500">
                {[e?.customer, !isBlank(e?.fg_batch_no) ? `Batch ${e.fg_batch_no}` : ''].filter((x) => !isBlank(x)).join(' · ') || '—'}
              </p>
            </div>
            <span className="text-[11px] text-ink-400">Sample {i + 1}</span>
          </div>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Field label="Sample received">{isBlank(e?.date_receiving) ? <Dash /> : fmtDate(e.date_receiving)}</Field>
            <Field label="Analysed on">{isBlank(e?.date_analysis) ? <Dash /> : fmtDate(e.date_analysis)}</Field>
          </dl>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {PARAMS.map((p) => {
              const v = pick(e, ...p.keys)
              return (
                <div key={p.label} className="rounded-md bg-cream-50 px-2 py-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{p.label}</p>
                  <p className="text-sm font-bold tabular-nums text-ink-700">{isBlank(v) ? <Dash /> : String(v)}</p>
                </div>
              )
            })}
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            <Field label="Remarks" wide>
              <TextBlock value={e?.remarks} />
            </Field>
            <Field label="Analysed by (QC)">
              <Sign name={pick(e, 'analyzed_by', 'analysed_by')} warehouse={wh} />
            </Field>
            <Field label="Verified by">
              <Sign name={e?.verified_by} warehouse={wh} />
            </Field>
          </dl>
        </div>
      ))}
    </div>
  )
}
