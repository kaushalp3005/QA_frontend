'use client'

/*
 * Small building blocks shared by the form-specific record VIEW panels in this
 * folder (passed to DocViewPage through `renderJsonField`). View-only: nothing
 * here edits a record.
 *
 *   RowsTable   — ordered, labelled columns; a table from `sm` up, stacked
 *                 cards on phones.
 *   StatusBadge — ✓ / OK / Yes green, ✕ / Not OK / No red, NA grey.
 *   Sign        — SignatureCell with a muted dash when nobody signed.
 *   fmtDate     — ISO dates as dd/mm/yyyy ("2026-10" → "Oct 2026").
 */

import { isWarehouseCode } from '@/lib/warehouseAccess'
import type { ReactNode } from 'react'
import SignatureCell from '@/components/ui/SignatureCell'
import type { WarehouseScope } from '@/lib/signatures'

export type Row = Record<string, any>

export const isBlank = (v: unknown): boolean =>
  v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)

/** First non-blank value of `keys` on `row` — for fields saved under older names. */
export const pick = (row: Row | null | undefined, ...keys: string[]): any => {
  if (!row) return undefined
  for (const k of keys) if (!isBlank(row[k])) return row[k]
  return undefined
}

export const whScope = (w: unknown): WarehouseScope | undefined =>
  isWarehouseCode(w) ? w : undefined

export function Dash() {
  return <span className="text-ink-300">—</span>
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-10-05…" → "05/10/2026", "2026-10" → "Oct 2026"; anything else unchanged. */
export function fmtDate(v: unknown): string {
  if (isBlank(v)) return ''
  const s = String(v).trim()
  const full = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (full) return `${full[3]}/${full[2]}/${full[1]}`
  const month = /^(\d{4})-(\d{2})$/.exec(s)
  if (month) return `${MONTHS[Number(month[2]) - 1] ?? month[2]} ${month[1]}`
  return s
}

export const fmtMonth = fmtDate

// ── Status badges ────────────────────────────────────────────────────────────

export type Tone = 'good' | 'bad' | 'warn' | 'na' | 'neutral'

const GOOD = new Set([
  '✓', '✔', 'ok', 'okay', 'yes', 'y', 'pass', 'passed', 'accept', 'accepted', 'closed', 'cleaned',
  'correct', 'normal', 'done', 'good', 'complied', 'satisfactory', 'proper', 'clean', 'working',
  'within spec', 'within limit', 'present', 'available',
])
const BAD = new Set([
  '✕', '✗', '✘', 'x', 'not ok', 'notok', 'no', 'n', 'fail', 'failed', 'reject', 'rejected', 'open',
  'uncleaned', 'not cleaned', 'incorrect', 'abnormal', 'damaged', 'not complied', 'broken', 'missing',
  'not working', 'expired',
])
const NA = new Set(['na', 'n/a', 'n.a', 'n.a.', '-', '--', 'nil', 'not applicable', 'not measured'])
const WARN = new Set(['pending', 'in progress', 'partial', 'hold', 'on hold'])

export function toneOf(v: unknown): Tone {
  if (isBlank(v)) return 'na'
  const s = String(v).trim().toLowerCase()
  if (GOOD.has(s)) return 'good'
  if (BAD.has(s)) return 'bad'
  if (NA.has(s)) return 'na'
  if (WARN.has(s)) return 'warn'
  return 'neutral'
}

export const TONE_CLS: Record<Tone, string> = {
  good: 'bg-success-50 text-success-700 ring-success-200',
  bad: 'bg-danger-50 text-danger-700 ring-danger-200',
  warn: 'bg-warning-50 text-warning-700 ring-warning-200',
  na: 'bg-cream-100 text-ink-400 ring-cream-300',
  neutral: 'bg-cream-50 text-ink-600 ring-cream-300',
}

/** Small coloured pill. `tone` defaults to one guessed from the value. */
export function StatusBadge({ value, tone, label }: { value: unknown; tone?: Tone; label?: ReactNode }) {
  if (isBlank(value) && label == null) return <Dash />
  const t = tone ?? toneOf(value)
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${TONE_CLS[t]}`}
    >
      {label ?? String(value).trim()}
    </span>
  )
}

/** Signature image (or the plain name), muted dash when blank. */
export function Sign({ name, warehouse, size = 'sm' }: { name: unknown; warehouse?: unknown; size?: 'sm' | 'md' }) {
  if (isBlank(name)) return <Dash />
  return (
    <SignatureCell
      name={String(name).trim()}
      warehouse={whScope(warehouse)}
      maxHeight={size === 'md' ? 40 : 26}
      maxWidth={size === 'md' ? 120 : 84}
    />
  )
}

// ── Layout helpers ───────────────────────────────────────────────────────────

export function SubHeading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 className="text-xs font-bold uppercase tracking-wide text-ink-600">{children}</h3>
      {right ? <div className="text-[11px] text-ink-400">{right}</div> : null}
    </div>
  )
}

export function StatTile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  const toneText =
    tone === 'good' ? 'text-success-700' : tone === 'bad' ? 'text-danger-700' : tone === 'warn' ? 'text-warning-700' : 'text-ink-700'
  return (
    <div className="rounded-xl border border-cream-300 bg-white px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{label}</p>
      <p className={`mt-0.5 text-base font-bold leading-tight sm:text-lg ${toneText}`}>{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] text-ink-400">{sub}</p> : null}
    </div>
  )
}

/** Label/value pair for card bodies. */
export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-ink-700">{children}</dd>
    </div>
  )
}

export function TextBlock({ value }: { value: unknown }) {
  if (isBlank(value)) return <Dash />
  return <span className="whitespace-pre-wrap">{String(value)}</span>
}

// ── RowsTable ────────────────────────────────────────────────────────────────

export type CellKind = 'text' | 'date' | 'sign' | 'status' | 'num' | 'long'

export interface Col {
  key: string
  label: string
  /** Value accessor — use for keys saved under more than one name. */
  get?: (row: Row) => any
  kind?: CellKind
  /** Full custom cell. */
  render?: (row: Row, index: number) => ReactNode
  /** Used as the card heading on phones (in addition to the row number). */
  title?: boolean
  /** Keep the column narrow / centred. */
  center?: boolean
}

const valueOf = (col: Col, row: Row) => (col.get ? col.get(row) : row?.[col.key])

export function CellValue({ col, row, index, warehouse }: { col: Col; row: Row; index: number; warehouse?: unknown }) {
  if (col.render) return <>{col.render(row, index)}</>
  const v = valueOf(col, row)
  if (isBlank(v)) return <Dash />
  switch (col.kind) {
    case 'date':
      return <span className="whitespace-nowrap">{fmtDate(v)}</span>
    case 'sign':
      return <Sign name={v} warehouse={warehouse} />
    case 'status':
      return <StatusBadge value={v} />
    case 'num':
      return <span className="tabular-nums">{String(v)}</span>
    case 'long':
      return <span className="whitespace-pre-wrap">{String(v)}</span>
    default:
      return <>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</>
  }
}

interface RowsTableProps {
  rows: Row[]
  cols: Col[]
  warehouse?: unknown
  /** Leading "#" column. Default true. */
  numbered?: boolean
  /** Pin the first data column while scrolling sideways. */
  stickyFirst?: boolean
  emptyText?: string
  /** Use the stacked-card layout below this breakpoint. Default 'sm'. */
  cardsBelow?: 'sm' | 'md' | 'lg'
}

const SHOW_TABLE = { sm: 'hidden sm:block', md: 'hidden md:block', lg: 'hidden lg:block' }
const SHOW_CARDS = { sm: 'sm:hidden', md: 'md:hidden', lg: 'lg:hidden' }

export function RowsTable({
  rows,
  cols,
  warehouse,
  numbered = true,
  stickyFirst = false,
  emptyText = 'No entries',
  cardsBelow = 'sm',
}: RowsTableProps) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p className="text-sm text-ink-400">{emptyText}</p>
  }
  const titleCols = cols.filter((c) => c.title)
  const bodyCols = cols.filter((c) => !c.title)
  const thBase = 'border-b border-cream-300 bg-cream-50 px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-ink-500'
  const tdBase = 'border-b border-cream-200 px-2 py-1.5 align-top text-ink-700'
  const stickyCls = 'sticky left-0 z-10 bg-white shadow-[1px_0_0_0_rgb(0_0_0/0.06)]'

  return (
    <>
      {/* Table (sm and up) */}
      <div className={`${SHOW_TABLE[cardsBelow]} overflow-x-auto rounded-lg border border-cream-300`}>
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              {numbered && <th className={`${thBase} w-8 text-center`}>#</th>}
              {cols.map((c, ci) => (
                <th
                  key={c.key}
                  className={`${thBase} ${c.center ? 'text-center' : 'text-left'} ${
                    stickyFirst && ci === 0 ? 'sticky left-0 z-20 bg-cream-50' : ''
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="group">
                {numbered && <td className={`${tdBase} text-center text-ink-400`}>{i + 1}</td>}
                {cols.map((c, ci) => (
                  <td
                    key={c.key}
                    className={`${tdBase} ${c.center ? 'text-center' : ''} ${c.kind === 'long' ? 'min-w-[180px]' : ''} ${
                      stickyFirst && ci === 0 ? `${stickyCls} font-medium` : ''
                    }`}
                  >
                    <CellValue col={c} row={row} index={i} warehouse={warehouse} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stacked cards (phones) */}
      <div className={`${SHOW_CARDS[cardsBelow]} space-y-2`}>
        {rows.map((row, i) => (
          <div key={i} className="rounded-lg border border-cream-300 bg-white p-3">
            <div className="mb-2 flex items-start gap-2 border-b border-cream-200 pb-2">
              {numbered && (
                <span className="mt-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-cream-100 px-1 text-[10px] font-bold text-ink-500">
                  {i + 1}
                </span>
              )}
              <div className="min-w-0 flex-1 text-sm font-semibold text-ink-700">
                {titleCols.length ? (
                  titleCols.map((c, k) => (
                    <span key={c.key} className={k ? 'block text-xs font-normal text-ink-500' : 'block'}>
                      <CellValue col={c} row={row} index={i} warehouse={warehouse} />
                    </span>
                  ))
                ) : (
                  <span className="text-ink-400">Entry {i + 1}</span>
                )}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {bodyCols.map((c) => (
                <Field key={c.key} label={c.label} wide={c.kind === 'long'}>
                  <CellValue col={c} row={row} index={i} warehouse={warehouse} />
                </Field>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </>
  )
}
