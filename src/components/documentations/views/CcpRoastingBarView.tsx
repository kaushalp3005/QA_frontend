'use client'
import { Dash, Field, Sign, TextBlock, fmtDate, isBlank, pick, type Row } from './viewKit'

/**
 * CCP Roasting (Bar Line) — `rows`: one card per roasting batch with its three
 * monitoring points (start / middle / end of stage). Older rows kept a single
 * QC time/temperature (qc_time / qc_temp) and sku_name / qty / qc_sign; those
 * are shown in the same places.
 */
const STAGES = ['Start of Stage', 'At the middle Stage', 'End of Stage']

function monitoringOf(r: Row): { stage: string; time: unknown; temp: unknown }[] {
  if (Array.isArray(r?.monitoring) && r.monitoring.length) {
    return r.monitoring.map((m: Row, i: number) => ({
      stage: m?.stage || STAGES[i] || `Point ${i + 1}`,
      time: m?.obs_time,
      temp: m?.obs_temp,
    }))
  }
  if (!isBlank(r?.qc_time) || !isBlank(r?.qc_temp)) return [{ stage: 'QC check', time: r.qc_time, temp: r.qc_temp }]
  return []
}

export default function CcpRoastingBarView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  const wh = record?.warehouse
  if (!rows.length) return <p className="text-sm text-ink-400">No batches</p>

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {rows.map((r, i) => {
        const product = pick(r, 'product_name', 'sku_name')
        const points = monitoringOf(r)
        return (
          <div key={i} className="rounded-lg border border-cream-300 bg-white p-3">
            <div className="mb-2 flex items-start gap-2 border-b border-cream-200 pb-2">
              <span className="mt-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-cream-100 px-1 text-[10px] font-bold text-ink-500">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-700">{isBlank(product) ? <Dash /> : String(product)}</p>
                <p className="text-xs text-ink-500">
                  {[fmtDate(r?.date), r?.customer].filter((x) => !isBlank(x)).join(' · ') || '—'}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
              <Field label="Set temp (°C)">{isBlank(r?.set_temp) ? <Dash /> : String(r.set_temp)}</Field>
              <Field label="Quantity">{isBlank(pick(r, 'quantity', 'qty', 'qty_units_kg')) ? <Dash /> : String(pick(r, 'quantity', 'qty', 'qty_units_kg'))}</Field>
              <Field label="Roasting stage">{isBlank(r?.roasting_stage) ? <Dash /> : String(r.roasting_stage)}</Field>
              <Field label="Duration">{isBlank(r?.duration) ? <Dash /> : String(r.duration)}</Field>
              <Field label="In time">{isBlank(r?.in_time) ? <Dash /> : String(r.in_time)}</Field>
              <Field label="Out time">{isBlank(r?.out_time) ? <Dash /> : String(r.out_time)}</Field>
            </dl>

            {points.length > 0 && (
              <div className="mt-3 overflow-hidden rounded-md border border-cream-200">
                <table className="w-full text-xs">
                  <thead className="bg-cream-50 text-[10px] uppercase tracking-wide text-ink-500">
                    <tr>
                      <th className="px-2 py-1 text-left font-semibold">Monitoring</th>
                      <th className="px-2 py-1 text-center font-semibold">Time</th>
                      <th className="px-2 py-1 text-center font-semibold">Temp (°C)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p, k) => (
                      <tr key={k} className="border-t border-cream-200">
                        <td className="px-2 py-1 text-ink-600">{p.stage}</td>
                        <td className="px-2 py-1 text-center tabular-nums">{isBlank(p.time) ? <Dash /> : String(p.time)}</td>
                        <td className="px-2 py-1 text-center tabular-nums">{isBlank(p.temp) ? <Dash /> : String(p.temp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!isBlank(r?.corrective_action) && (
              <dl className="mt-3">
                <Field label="Corrective action">
                  <TextBlock value={r.corrective_action} />
                </Field>
              </dl>
            )}

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-cream-200 pt-2">
              <Field label="Operator">
                <Sign name={r?.operator_sign} warehouse={wh} />
              </Field>
              <Field label="QC verification">
                <Sign name={pick(r, 'qc_verification', 'qc_sign')} warehouse={wh} />
              </Field>
            </dl>
          </div>
        )
      })}
    </div>
  )
}
