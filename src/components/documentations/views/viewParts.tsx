'use client'

import { isWarehouseCode } from '@/lib/warehouseAccess'
import type { ReactNode } from 'react'
import SignatureCell from '@/components/ui/SignatureCell'
import type { WarehouseScope } from '@/lib/signatures'

/*
 * Read-only building blocks for the form-specific record panels in this folder
 * that are wired into DocViewPage through `renderJsonField` (mock recall,
 * traceability, product weight check, personal hygiene, …). View-only: nothing
 * here reads or writes the API.
 */

export const isBlank = (v: unknown): boolean =>
  v == null || (typeof v === 'string' && (v.trim() === '' || v.trim() === 'None'))

export const text = (v: unknown): string => (isBlank(v) ? '' : String(v).trim())

/** First non-blank value of `keys` on `row` — for fields saved under older names. */
export const pick = (row: Record<string, any> | null | undefined, ...keys: string[]): any => {
  if (!row) return undefined
  for (const k of keys) if (!isBlank(row[k])) return row[k]
  return undefined
}

export const asArray = <T = Record<string, any>>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

/** Muted dash for an empty value. */
export function Dash() {
  return <span className="text-gray-400">—</span>
}

/** The value as text, or a muted dash. */
export function Val({ v, className }: { v: unknown; className?: string }) {
  return isBlank(v) ? <Dash /> : <span className={className}>{String(v).trim()}</span>
}

/** yyyy-mm-dd (or an ISO timestamp) → dd/mm/yyyy; anything else is returned as is. */
export function fmtDate(v: unknown): string {
  const s = text(v)
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s
}

/** "13:15:00" → "13:15". */
export function fmtTime(v: unknown): string {
  const s = text(v)
  const m = /^(\d{1,2}:\d{2})(:\d{2})?$/.exec(s)
  return m ? m[1] : s
}

/** The record's plant, when it is one SignatureCell knows about. */
export const scopeOf = (record: Record<string, any> | null | undefined): WarehouseScope | undefined =>
  isWarehouseCode(record?.warehouse) ? record.warehouse : undefined

/** A signatory: their signature image when one is on file, else the name, else a dash. */
export function Sig({ name, warehouse, size = 'sm' }: { name: unknown; warehouse?: WarehouseScope; size?: 'sm' | 'md' }) {
  if (isBlank(name)) return <Dash />
  return (
    <SignatureCell
      name={String(name).trim()}
      warehouse={warehouse}
      maxHeight={size === 'md' ? 40 : 26}
      maxWidth={size === 'md' ? 130 : 90}
    />
  )
}

export type Tone = 'ok' | 'bad' | 'na' | 'warn' | 'plain'

export const TONE_CLASS: Record<Tone, string> = {
  ok: 'bg-green-50 text-green-700 ring-green-600/20',
  bad: 'bg-red-50 text-red-700 ring-red-600/20',
  warn: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  na: 'bg-gray-100 text-gray-600 ring-gray-500/20',
  plain: 'bg-white text-gray-700 ring-gray-300',
}

const OK_WORDS = new Set(['ok', 'okay', 'yes', 'y', '✓', '✔', 'true', 'pass', 'passed', 'good', 'ready', 'satisfactory', 'done', 'approved', 'accepted'])
const BAD_WORDS = new Set(['not ok', 'notok', 'not okay', 'no', 'n', '✗', '✕', '✘', 'false', 'fail', 'failed', 'bad', 'hold', 'rejected', 'not done'])
const NA_WORDS = new Set(['na', 'n/a', 'n.a.', 'n.a', '-', '--', 'nil', 'not applicable'])

/** OK / Yes / ✓ → ok, Not OK / No / ✗ → bad, NA / - → na, anything else plain. */
export function toneOf(v: unknown): Tone {
  if (typeof v === 'boolean') return v ? 'ok' : 'bad'
  const s = text(v).toLowerCase()
  if (OK_WORDS.has(s)) return 'ok'
  if (BAD_WORDS.has(s)) return 'bad'
  if (NA_WORDS.has(s)) return 'na'
  return 'plain'
}

/** A small coloured pill. `tone` defaults to what the value reads as. */
export function Badge({ value, tone, children }: { value?: unknown; tone?: Tone; children?: ReactNode }) {
  if (children == null && isBlank(value)) return <Dash />
  const t = tone ?? toneOf(value)
  const label = children ?? (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value).trim())
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 ring-1 ring-inset ${TONE_CLASS[t]}`}
    >
      <span className="truncate">{label}</span>
    </span>
  )
}

/** Small heading inside a panel. */
export function SubHeading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 className="text-sm font-semibold text-gray-900">{children}</h3>
      {aside != null && <div className="text-xs text-gray-500">{aside}</div>}
    </div>
  )
}

export interface FieldItem {
  label: string
  value?: unknown
  /** Rendered instead of `value` as text. */
  render?: ReactNode
  /** Span the whole row (long text). */
  wide?: boolean
}

/** Label/value pairs in a responsive grid. Pass `hideEmpty` to drop blank values. */
export function Fields({ items, hideEmpty = false, cols = 3 }: { items: FieldItem[]; hideEmpty?: boolean; cols?: 2 | 3 | 4 }) {
  const shown = hideEmpty ? items.filter((i) => !isBlank(i.value) || (i.value === undefined && i.render != null)) : items
  if (shown.length === 0) return null
  const grid = cols === 2 ? 'sm:grid-cols-2' : cols === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'
  return (
    <dl className={`grid grid-cols-1 gap-x-4 gap-y-3 ${grid}`}>
      {shown.map((i) => (
        <div key={i.label} className={i.wide ? 'sm:col-span-full' : undefined}>
          <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{i.label}</dt>
          <dd className="mt-0.5 text-sm text-gray-900 break-words whitespace-pre-line">{i.render ?? <Val v={i.value} />}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A figure for a panel summary. */
export function Stat({ label, value, tone = 'plain' }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className={`rounded-lg px-3 py-2 ring-1 ring-inset ${TONE_CLASS[tone]}`}>
      <div className="text-[10px] font-medium uppercase tracking-wide opacity-80">{label}</div>
      <div className="mt-0.5 text-sm font-semibold leading-tight sm:text-base">{value}</div>
    </div>
  )
}

export function Empty({ children = 'Nothing recorded.' }: { children?: ReactNode }) {
  return <p className="text-sm text-gray-400">{children}</p>
}

export interface Column<R> {
  key: string
  label: string
  /** Cell content; defaults to the row's `key` value as text. */
  render?: (row: R, index: number) => ReactNode
  /** Value used to decide emptiness (for `hideIfEmpty` and the mobile cards). Defaults to row[key]. */
  value?: (row: R, index: number) => unknown
  align?: 'left' | 'center' | 'right'
  /** Leave the column out when no row has a value in it. */
  hideIfEmpty?: boolean
  /** Extra classes for the table cells, e.g. a min width. */
  className?: string
  /** Leave the column out of the mobile cards (e.g. a serial number already in the card title). */
  hideInCard?: boolean
}

/**
 * Rows as a table (horizontal scroll, optional sticky first column) and, with
 * `cards`, as one stacked card per row below `sm`, so a phone never has to
 * scroll sideways through a dozen columns.
 */
export function DataTable<R extends Record<string, any>>({
  rows,
  columns,
  stickyFirst = false,
  cards = false,
  cardTitle,
  rowTone,
}: {
  rows: R[]
  columns: Column<R>[]
  stickyFirst?: boolean
  cards?: boolean
  /** Card heading; defaults to the first column. */
  cardTitle?: (row: R, index: number) => ReactNode
  /** Tint a row that needs attention. */
  rowTone?: (row: R, index: number) => 'bad' | 'warn' | undefined
}) {
  if (rows.length === 0) return <Empty />

  const valueOf = (c: Column<R>, r: R, i: number) => (c.value ? c.value(r, i) : r?.[c.key])
  const cols = columns.filter((c) => !c.hideIfEmpty || rows.some((r, i) => !isBlank(valueOf(c, r, i))))
  const cell = (c: Column<R>, r: R, i: number) => (c.render ? c.render(r, i) : <Val v={valueOf(c, r, i)} />)
  const align = (c: Column<R>) => (c.align === 'center' ? 'text-center' : c.align === 'right' ? 'text-right' : 'text-left')
  const tint = (r: R, i: number) => {
    const t = rowTone?.(r, i)
    return t === 'bad' ? 'bg-red-50/60' : t === 'warn' ? 'bg-amber-50/60' : ''
  }

  const table = (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="min-w-full text-xs">
        <thead className="bg-gray-50">
          <tr>
            {cols.map((c, ci) => (
              <th
                key={c.key}
                scope="col"
                className={`border-b border-gray-200 px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap ${align(c)} ${
                  stickyFirst && ci === 0 ? 'sticky left-0 z-10 border-r bg-gray-50' : ''
                }`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r, i) => (
            <tr key={i} className={tint(r, i)}>
              {cols.map((c, ci) => (
                <td
                  key={c.key}
                  className={`px-2 py-1.5 align-top text-gray-800 ${align(c)} ${c.className ?? ''} ${
                    stickyFirst && ci === 0 ? 'sticky left-0 z-10 border-r border-gray-200 bg-white' : ''
                  }`}
                >
                  {cell(c, r, i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  if (!cards) return table

  return (
    <>
      <div className="hidden sm:block">{table}</div>
      <ul className="space-y-2 sm:hidden">
        {rows.map((r, i) => {
          const [first, ...rest] = cols
          const body = (cardTitle ? cols : rest).filter((c) => !c.hideInCard && !isBlank(valueOf(c, r, i)))
          return (
            <li key={i} className={`rounded-lg border border-gray-200 bg-white p-3 ${tint(r, i)}`}>
              <div className="text-sm font-semibold text-gray-900 break-words">
                {cardTitle ? cardTitle(r, i) : first ? cell(first, r, i) : null}
              </div>
              {body.length > 0 ? (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
                  {body.map((c) => (
                    <div key={c.key} className="min-w-0">
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{c.label}</dt>
                      <dd className="mt-0.5 text-xs text-gray-900 break-words">{cell(c, r, i)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-1 text-xs text-gray-400">No details recorded.</p>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
