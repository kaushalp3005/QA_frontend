'use client'
import { useState } from 'react'
import { gmpGhpFormatFor, type GmpGhpFormat } from '@/config/gmpGhpInspection'
import { RowsTable, StatTile, StatusBadge, SubHeading, isBlank, pick, type Col, type Row, type Tone } from './viewKit'

/**
 * Monthly GMP & GHP Inspection.
 *   checklist → items grouped under the format's section headings, each with an
 *               obtained/max score badge, plus the scoring-card bands on top.
 *   capa      → non-conformities with corrective / preventive action.
 */

const num = (v: unknown): number | null => {
  if (isBlank(v)) return null
  const n = Number(v)
  return Number.isNaN(n) ? null : n
}

/** The plant's format — or, for records saved with the other plant's item list, the one whose Sr range fits. */
function formatFor(warehouse: unknown, items: Row[]): GmpGhpFormat {
  const own = gmpGhpFormatFor(String(warehouse ?? ''))
  const maxSr = Math.max(0, ...items.map((it) => num(it?.sr) ?? 0))
  const lastSr = (f: GmpGhpFormat) => f.scoringCard[f.scoringCard.length - 1]?.toSr
  if (maxSr && lastSr(own) !== maxSr) {
    const other = gmpGhpFormatFor(warehouse === 'A185' ? 'W202' : 'A185')
    if (lastSr(other) === maxSr) return other
  }
  return own
}

function scoreTone(obtained: number | null, max: number | null): Tone {
  if (obtained == null) return 'na'
  if (max != null && obtained >= max) return 'good'
  if (obtained <= 0) return 'bad'
  return 'warn'
}

const pct = (o: number, m: number) => (m ? Math.round((o / m) * 1000) / 10 : 0)

function sumOf(items: Row[]) {
  let obtained = 0
  let max = 0
  for (const it of items) {
    obtained += num(it?.obtained_score) ?? 0
    max += num(it?.max_score) ?? 0
  }
  return { obtained, max }
}

export function GmpChecklistView({ record }: { record: Row }) {
  const items: Row[] = Array.isArray(record?.checklist) ? record.checklist : []
  const [onlyLost, setOnlyLost] = useState(false)
  if (!items.length) return <p className="text-sm text-ink-400">No checklist items</p>

  const fmt = formatFor(record?.warehouse, items)
  const srOf = (it: Row, i: number) => num(it?.sr) ?? i + 1
  const sections = fmt.sections.map((s, k) => {
    const end = fmt.sections[k + 1]?.startSr ?? Infinity
    return { title: s.title, items: items.filter((it, i) => srOf(it, i) >= s.startSr && srOf(it, i) < end) }
  })
  // Anything that fell outside the known ranges (e.g. Sr missing) still shows.
  const placed = new Set(sections.flatMap((s) => s.items))
  const rest = items.filter((it) => !placed.has(it))
  if (rest.length) sections.push({ title: 'Other items', items: rest })

  const bands = fmt.scoringCard.map((b) => {
    const inBand = items.filter((it, i) => srOf(it, i) >= b.fromSr && srOf(it, i) <= b.toSr)
    const s = sumOf(inBand)
    return { label: b.label, obtained: s.obtained, max: inBand.length ? s.max : b.max }
  })
  const lost = items.filter((it) => {
    const o = num(it?.obtained_score)
    const m = num(it?.max_score)
    return o != null && m != null && o < m
  }).length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {bands.map((b) => {
          const p = pct(b.obtained, b.max)
          return (
            <StatTile
              key={b.label}
              label={b.label}
              value={`${b.obtained} / ${b.max}`}
              sub={`${p}%`}
              tone={p > 85 ? 'good' : p >= 70 ? 'warn' : 'bad'}
            />
          )
        })}
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-600">
        <input type="checkbox" checked={onlyLost} onChange={(e) => setOnlyLost(e.target.checked)} className="h-4 w-4 rounded border-cream-300" />
        Show only items that lost marks ({lost})
      </label>

      {sections.map((s) => {
        const shown = onlyLost
          ? s.items.filter((it) => {
              const o = num(it?.obtained_score)
              const m = num(it?.max_score)
              return o != null && m != null && o < m
            })
          : s.items
        if (!shown.length) return null
        const sum = sumOf(s.items)
        return (
          <section key={s.title}>
            <SubHeading right={`${sum.obtained} / ${sum.max}`}>{s.title}</SubHeading>
            <ul className="divide-y divide-cream-200 rounded-lg border border-cream-300">
              {shown.map((it, i) => {
                const o = num(it?.obtained_score)
                const m = num(it?.max_score)
                return (
                  <li key={i} className="flex items-start gap-2 px-3 py-2">
                    <span className="mt-0.5 w-6 shrink-0 text-right text-[11px] font-semibold text-ink-400">{it?.sr ?? ''}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink-700">{isBlank(it?.description) ? '—' : String(it.description)}</p>
                      {!isBlank(it?.remarks) && <p className="mt-0.5 text-xs text-ink-500">{String(it.remarks)}</p>}
                    </div>
                    <span className="shrink-0">
                      <StatusBadge value={o ?? ''} tone={scoreTone(o, m)} label={o == null ? '—' : `${o}${m != null ? ` / ${m}` : ''}`} />
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

const CAPA_COLS: Col[] = [
  { key: 'non_conformity', label: 'Non-conformity', kind: 'long', title: true },
  { key: 'corrective_action', label: 'Corrective action', kind: 'long', get: (r) => pick(r, 'corrective_action', 'correction') },
  { key: 'preventive_action', label: 'Preventive action', kind: 'long', get: (r) => pick(r, 'preventive_action', 'preventive') },
  {
    key: 'status',
    label: 'Status',
    center: true,
    render: (r) =>
      isBlank(pick(r, 'corrective_action', 'correction')) ? <StatusBadge value="Pending" tone="warn" /> : <StatusBadge value="Actioned" tone="good" />,
  },
  { key: 'done_by', label: 'Done by', kind: 'sign' },
  { key: 'verified_by', label: 'Verified by', kind: 'sign' },
]

export function GmpCapaView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.capa) ? record.capa : []
  return <RowsTable rows={rows} cols={CAPA_COLS} warehouse={record?.warehouse} cardsBelow="md" emptyText="No non-conformities recorded" />
}
