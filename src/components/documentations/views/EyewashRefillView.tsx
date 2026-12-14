'use client'
import { Field, Sign, SubHeading, TONE_CLS, fmtDate, isBlank, toneOf, type Row } from './viewKit'

/**
 * Eye Wash Bottle Refilling — `quarters`: one block per month, each a day →
 * ✓ / ✕ grid plus who did and verified the refills.
 */
function daysIn(month: unknown): number {
  const m = /^(\d{4})-(\d{2})/.exec(String(month ?? ''))
  return m ? new Date(Number(m[1]), Number(m[2]), 0).getDate() : 31
}

export default function EyewashRefillView({ record }: { record: Row }) {
  const quarters: Row[] = Array.isArray(record?.quarters) ? record.quarters : []
  const wh = record?.warehouse
  if (!quarters.length) return <p className="text-sm text-ink-400">No months recorded</p>

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {quarters.map((q, i) => {
        const grid: Row = q?.grid && typeof q.grid === 'object' ? q.grid : {}
        const days = Array.from({ length: daysIn(q?.month) }, (_, d) => d + 1)
        const ok = days.filter((d) => toneOf(grid[d]) === 'good').length
        const bad = days.filter((d) => toneOf(grid[d]) === 'bad').length
        return (
          <div key={i} className="rounded-lg border border-cream-300 bg-white p-3">
            <SubHeading right={`${ok} ✓ · ${bad} ✕ · ${days.length - ok - bad} blank`}>
              {isBlank(q?.month) ? `Month ${i + 1}` : fmtDate(q.month)}
            </SubHeading>
            <div className="flex flex-wrap gap-1">
              {days.map((d) => {
                const v = grid[d] ?? grid[String(d)]
                const t = toneOf(v)
                return (
                  <div
                    key={d}
                    title={`Day ${d}: ${isBlank(v) ? 'not filled' : String(v)}`}
                    className={`flex h-9 w-9 flex-col items-center justify-center rounded-md text-[10px] leading-none ring-1 ring-inset ${
                      isBlank(v) ? 'bg-white text-ink-300 ring-cream-200' : TONE_CLS[t]
                    }`}
                  >
                    <span className="opacity-70">{d}</span>
                    <span className="mt-0.5 text-xs font-bold">{isBlank(v) ? '·' : String(v)}</span>
                  </div>
                )
              })}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-cream-200 pt-2">
              <Field label="Done by">
                <Sign name={q?.done_by} warehouse={wh} />
              </Field>
              <Field label="Verified by">
                <Sign name={q?.verified_by} warehouse={wh} />
              </Field>
            </dl>
          </div>
        )
      })}
    </div>
  )
}
