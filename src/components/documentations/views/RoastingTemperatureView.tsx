'use client'

import { Badge, Empty, Sig, asArray, fmtDate, fmtTime, isBlank, scopeOf, text } from './viewParts'

type Row = Record<string, any>

const POINTS: { label: string; time: string; temp: string }[] = [
  { label: 'Start', time: 'start_obs_time', temp: 'start_obs_temp' },
  { label: 'Middle', time: 'middle_obs_time', temp: 'middle_obs_temp' },
  { label: 'End', time: 'end_obs_time', temp: 'end_obs_temp' },
]

const FLAT_KEYS = ['date', 'product_name', 'customer', 'set_temperature', 'quantity', 'roasting_stage', 'duration', 'in_time', 'out_time', 'operator_sign', 'qc_verification']

const filled = (e: Row) =>
  FLAT_KEYS.some((k) => !isBlank(e?.[k])) || POINTS.some((p) => !isBlank(e?.monitoring_points?.[p.time]) || !isBlank(e?.monitoring_points?.[p.temp]))

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-900 break-words">{children}</dd>
    </div>
  )
}

const show = (v: unknown, suffix = '') => (isBlank(v) ? <span className="text-gray-400">—</span> : `${text(v)}${suffix}`)

/**
 * Roasting Temperature & Time `entries`: one card per roasting batch — product,
 * customer and set temperature up top, in / out times and duration, the three
 * monitoring observations (time + temperature) side by side, then corrective
 * action and sign-offs. Unfilled placeholder rows are skipped. The generic
 * table had 13 columns plus a JSON-dumped `monitoring_points`.
 */
export default function RoastingTemperatureView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const entries = asArray(record?.entries).filter(filled)
  if (entries.length === 0) return <Empty>No roasting batches recorded.</Empty>

  return (
    <ol className="space-y-3">
      {entries.map((e, i) => {
        const mp: Row = e?.monitoring_points && typeof e.monitoring_points === 'object' ? e.monitoring_points : {}
        const action = text(e?.corrective_action)
        const actionNeeded = action && !/^no$/i.test(action)
        return (
          <li key={i} className="rounded-lg border border-gray-200 p-3 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">
                  <span className="mr-1.5 text-xs font-normal text-gray-400">{i + 1}.</span>
                  {text(e?.product_name) || 'Product not named'}
                </p>
                <p className="text-xs text-gray-500">
                  {[fmtDate(e?.date), text(e?.customer)].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!isBlank(e?.roasting_stage) && <Badge tone="plain">Stage {text(e.roasting_stage).replace(/^stage\s*/i, '')}</Badge>}
                {!isBlank(e?.set_temperature) && <Badge tone="plain">Set {text(e.set_temperature)} °C</Badge>}
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
              <Item label="Quantity">{show(e?.quantity)}</Item>
              <Item label="In time">{show(fmtTime(e?.in_time))}</Item>
              <Item label="Out time">{show(fmtTime(e?.out_time))}</Item>
              <Item label="Duration">{show(e?.duration, /^\d+(\.\d+)?$/.test(text(e?.duration)) ? ' min' : '')}</Item>
            </dl>

            <div className="mt-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Monitoring</p>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {POINTS.map((p) => (
                  <div key={p.label} className="rounded-md bg-gray-50 px-2 py-1.5 text-center">
                    <p className="text-[10px] uppercase tracking-wide text-gray-500">{p.label}</p>
                    <p className="text-sm font-semibold text-gray-900">{isBlank(mp[p.temp]) ? '—' : `${text(mp[p.temp])} °C`}</p>
                    <p className="text-[11px] text-gray-500">{fmtTime(mp[p.time]) || '—'}</p>
                  </div>
                ))}
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              <Item label="Corrective action">
                {!action ? <span className="text-gray-400">—</span> : actionNeeded ? <Badge tone="warn">{action}</Badge> : <span className="text-gray-500">{action}</span>}
              </Item>
              <Item label="Operator">
                <Sig name={e?.operator_sign} warehouse={warehouse} />
              </Item>
              <Item label="QC verification">
                <Sig name={e?.qc_verification} warehouse={warehouse} />
              </Item>
            </dl>
          </li>
        )
      })}
    </ol>
  )
}
