'use client'

import { isWarehouseCode } from '@/lib/warehouseAccess'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useRouter, useParams } from 'next/navigation'
import clsx from 'clsx'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileEdit,
  FileQuestion,
  Info,
  Loader2,
  Pencil,
  Printer,
  Trash2,
  X,
} from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { docsApi, canDeleteDoc } from '@/lib/api/documentations'
import { canPrintDoc, DUPLICATABLE_SLUGS, type DocFormConfig } from '@/config/doc-forms'
import { useDocEditBlocked, useFormShortcutsBlocked } from '@/lib/useFormRestrictions'
import { isDraftRecord, supportsDrafts } from '@/lib/docDrafts'
import SignatureCell from '@/components/ui/SignatureCell'
import type { WarehouseScope } from '@/lib/signatures'

const SIGNATURE_FIELD_KEYS = new Set([
  'checked_by',
  'verified_by',
  'approved_by',
  'calibrated_by',
  'calibrated_monitored_by',
  'analysed_by',
  'operator_sign',
  'qc_sign',
  'checkedby',
  'verifiedby',
  'calibratedby',
])

const isSignatureKey = (k: string) =>
  SIGNATURE_FIELD_KEYS.has(k.toLowerCase()) || /(_by|sign)$/i.test(k)

/* ───────────────────────── Labels ───────────────────────── */

/** Words shown in a fixed form wherever they appear in a field name. */
const WORD_MAP: Record<string, string> = {
  rm: 'RM', qc: 'QC', qa: 'QA', fg: 'FG', id: 'ID', ccp: 'CCP', gmp: 'GMP', ghp: 'GHP',
  haccp: 'HACCP', kpi: 'KPI', kpis: 'KPIs', ph: 'pH', tds: 'TDS', fssai: 'FSSAI', sku: 'SKU',
  wip: 'WIP', fstl: 'FSTL', hbod: 'HBOD', mrm: 'MRM', capa: 'CAPA', ir: 'IR', po: 'PO',
  rc: 'RC', pkd: 'PKD', ffs: 'FFS', uom: 'UoM', pm: 'PM', wo: 'WO', sop: 'SOP', fso: 'FSO',
  ncr: 'NCR', coa: 'CoA', url: 'URL', urls: 'URLs', mfg: 'Mfg.', exp: 'Exp.', no: 'No.',
  sr: 'Sr.', qty: 'Qty', pct: '%', percent: '%',
}
/** Unit suffixes, shown in brackets when they follow another word ("quantity_kg"). */
const UNIT_MAP: Record<string, string> = {
  kg: '(kg)', gms: '(g)', gm: '(g)', g: '(g)', ml: '(ml)', mm: '(mm)', hrs: '(hrs)',
}
const SMALL_WORDS = new Set(['of', 'and', 'to', 'at', 'in', 'on', 'for', 'by', 'or', 'the', 'per'])

/** "rm_analysis_date" → "RM Analysis Date", "timeOfInspection" → "Time of Inspection". */
function prettifyKey(raw: string): string {
  // Keys that are already human text ("First Floor", "Quantity Issued") stay as typed.
  if (/\s/.test(raw)) return raw
  const words = raw
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-zA-Z]{3,})(\d+)/g, '$1 $2')
    .split(/[_\-\s]+/)
    .filter(Boolean)
  if (words.length === 0) return raw
  return words
    .map((w, i) => {
      const lw = w.toLowerCase()
      if (words.length === 1 && lw === 'no') return 'No'
      if (i > 0 && UNIT_MAP[lw]) return UNIT_MAP[lw]
      if (WORD_MAP[lw]) return WORD_MAP[lw]
      if (i > 0 && SMALL_WORDS.has(lw)) return lw
      if (/^[a-z]\d+$/i.test(w)) return w.toUpperCase()
      return lw.charAt(0).toUpperCase() + lw.slice(1)
    })
    .join(' ')
}

/* ───────────────────────── Values ───────────────────────── */

const pad2 = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const TS_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/
const TIME_RE = /^(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/
const YEAR_MONTH_RE = /^(\d{4})-(\d{2})$/
const URL_RE = /^https?:\/\/\S+$/i
const IMAGE_URL_RE = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i
const TICK_RE = /^[✓✔]$/
const CROSS_RE = /^[✕✗✘×]$/

/**
 * Dates → dd/mm/yyyy, timestamps → dd/mm/yyyy HH:MM (local time when the
 * value carries a zone, as the API's created_at does), HH:MM:00 → HH:MM.
 */
function formatText(key: string, s: string): string {
  const t = s.trim()
  let m = DATE_RE.exec(t)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  m = TS_RE.exec(t)
  if (m) {
    if (m[6]) {
      // Trim microseconds (older Safari rejects them) and normalise "+0530".
      const iso = t.replace(/(\.\d{3})\d+/, '$1').replace(/([+-]\d{2})(\d{2})$/, '$1:$2').replace(' ', 'T')
      const d = new Date(iso)
      if (!isNaN(d.getTime())) {
        return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
      }
    }
    return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`
  }
  m = TIME_RE.exec(t)
  if (m) return m[3] === '00' ? `${m[1]}:${m[2]}` : `${m[1]}:${m[2]}:${m[3]}`
  m = YEAR_MONTH_RE.exec(t)
  if (m && /month|date/i.test(key)) {
    const mi = Number(m[2])
    if (mi >= 1 && mi <= 12) return `${MONTHS[mi - 1]} ${m[1]}`
  }
  return s
}

const isPlainObject = (v: unknown): v is Record<string, any> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isPrimitive = (v: unknown) => v == null || typeof v !== 'object'

/** Null, blank text, and arrays/objects holding nothing but those. */
function isDeepEmpty(v: unknown): boolean {
  if (v == null) return true
  if (typeof v === 'string') return v.trim() === ''
  if (Array.isArray(v)) return v.every(isDeepEmpty)
  if (isPlainObject(v)) return Object.values(v).every(isDeepEmpty)
  return false
}

/** Text length of a primitive, for layout decisions. */
const textLen = (v: unknown) => (v == null ? 0 : String(v).length)
const isLongText = (v: unknown) => typeof v === 'string' && (v.length > 80 || v.includes('\n'))

/** Keys inside table rows that are bookkeeping, not data. */
const isInternalRowKey = (k: string) => k === 'id' || k.startsWith('_')

const SERIAL_KEYS = new Set(['sr', 'sr_no', 's_no', 'sno', 'serial_no', 'sl_no', 'slno', 'si_no'])

/* ───────────────────────── Context ───────────────────────── */

interface ViewCtx {
  /** Viewport is at least Tailwind's `sm` (640px). */
  wide: boolean
  warehouse?: WarehouseScope
}
const ViewContext = createContext<ViewCtx>({ wide: true })

function useIsWide(): boolean {
  const query = '(min-width: 640px)'
  const [wide, setWide] = useState(() =>
    typeof window === 'undefined' || typeof window.matchMedia !== 'function'
      ? true
      : window.matchMedia(query).matches
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const update = () => setWide(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])
  return wide
}

/* ───────────────────────── Small pieces ───────────────────────── */

const Dash = () => <span className="text-gray-400">—</span>

function YesNo({ value }: { value: boolean }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        value ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
      )}
    >
      {value ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      {value ? 'Yes' : 'No'}
    </span>
  )
}

function UrlValue({ url }: { url: string }) {
  const path = url.split('?')[0]
  const name = decodeURIComponentSafe(path.substring(path.lastIndexOf('/') + 1)) || 'Open file'
  if (IMAGE_URL_RE.test(path)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block" title={name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={name}
          className="h-20 w-auto max-w-[10rem] rounded border border-gray-200 bg-gray-50 object-contain hover:opacity-90"
        />
      </a>
    )
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1 text-brand-600 hover:underline"
      title={url}
    >
      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{name}</span>
    </a>
  )
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** One scalar value: dash, Yes/No badge, signature, link, tick/cross or text. */
function Primitive({ fieldKey, value, size = 'cell' }: { fieldKey: string; value: unknown; size?: 'cell' | 'field' }) {
  const { warehouse } = useContext(ViewContext)
  if (value == null || (typeof value === 'string' && value.trim() === '')) return <Dash />
  if (typeof value === 'boolean') return <YesNo value={value} />
  if (typeof value === 'number') return <span className="tabular-nums">{String(value)}</span>
  const s = String(value)
  if (isSignatureKey(fieldKey)) {
    return size === 'field' ? (
      <SignatureCell name={s} warehouse={warehouse} empty="—" maxHeight={48} maxWidth={140} />
    ) : (
      <SignatureCell name={s} warehouse={warehouse} maxHeight={28} maxWidth={90} />
    )
  }
  const t = s.trim()
  if (URL_RE.test(t)) return <UrlValue url={t} />
  if (TICK_RE.test(t)) return <span className="font-semibold text-green-600" title="Done">{t}</span>
  if (CROSS_RE.test(t)) return <span className="font-semibold text-red-600" title="Not done">{t}</span>
  return <span className="whitespace-pre-wrap break-words">{formatText(fieldKey, s)}</span>
}

/* ───────────────────────── Recursive renderer ───────────────────────── */

/**
 * Readable rendering of any JSON value: objects as label/value lists,
 * arrays of objects as tables (cards on phones), arrays of text as chips.
 * `compact` is for values nested inside a table cell or card line.
 */
function ValueView({ fieldKey, value, compact = false }: { fieldKey: string; value: unknown; compact?: boolean }) {
  if (isPrimitive(value)) return <Primitive fieldKey={fieldKey} value={value} />
  if (isDeepEmpty(value)) return <span className="text-gray-400">{compact ? '—' : 'None recorded'}</span>

  if (Array.isArray(value)) {
    const items = value.filter((v) => !isDeepEmpty(v))
    if (items.every(isPlainObject)) {
      return <DataTable rows={items as Record<string, any>[]} nested={compact} />
    }
    if (items.every(isPrimitive)) {
      const asChips = items.every(
        (v) => typeof v !== 'string' || (v.length <= 40 && !URL_RE.test(v.trim()))
      )
      if (asChips) {
        return (
          <div className="flex flex-wrap gap-1.5">
            {items.map((v, i) => (
              <span
                key={i}
                className="inline-flex max-w-full items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs text-gray-800 break-words"
              >
                {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : formatText(fieldKey, String(v))}
              </span>
            ))}
          </div>
        )
      }
      return (
        <ul className={clsx('space-y-1', items.every((v) => typeof v === 'string' && URL_RE.test(v.trim())) ? 'flex flex-wrap gap-2 space-y-0' : 'list-disc pl-5')}>
          {items.map((v, i) => (
            <li key={i} className="min-w-0">
              <Primitive fieldKey={fieldKey} value={v} />
            </li>
          ))}
        </ul>
      )
    }
    return (
      <ul className="space-y-2">
        {items.map((v, i) => (
          <li key={i} className="min-w-0">
            <ValueView fieldKey={fieldKey} value={v} compact={compact} />
          </li>
        ))}
      </ul>
    )
  }

  const obj = value as Record<string, any>
  const entries = Object.entries(obj).filter(([k]) => !k.startsWith('_'))

  // { apr: { checked_by, verified_by }, aug: {...} } — same-shaped children read best as a table.
  if (
    entries.length >= 2 &&
    entries.every(([, v]) => isPlainObject(v) && Object.values(v).every(isPrimitive))
  ) {
    return (
      <DataTable
        rows={entries.map(([, v]) => v as Record<string, any>)}
        rowLabels={entries.map(([k]) => prettifyKey(k))}
        nested={compact}
      />
    )
  }

  return <DefinitionList entries={entries} compact={compact} />
}

function DefinitionList({ entries, compact }: { entries: [string, any][]; compact: boolean }) {
  if (compact) {
    const shown = entries.filter(([, v]) => !isDeepEmpty(v))
    if (shown.length === 0) return <Dash />
    return (
      <dl className="space-y-0.5 text-left">
        {shown.map(([k, v]) =>
          isPrimitive(v) ? (
            <div key={k} className="min-w-0">
              <dt className="inline text-gray-500">{prettifyKey(k)}: </dt>
              <dd className="inline text-gray-900">
                <Primitive fieldKey={k} value={v} />
              </dd>
            </div>
          ) : (
            <div key={k} className="min-w-0">
              <dt className="text-gray-500">{prettifyKey(k)}</dt>
              <dd className="mt-0.5 border-l-2 border-gray-200 pl-2">
                <ValueView fieldKey={k} value={v} compact />
              </dd>
            </div>
          )
        )}
      </dl>
    )
  }

  const flat = entries.filter(([, v]) => isPrimitive(v))
  const nested = entries.filter(([, v]) => !isPrimitive(v))
  // Day / week grids ({ "1": "✓", "2": "✓", ... }) pack tightly.
  const dense = flat.length > 6 && flat.every(([k, v]) => k.length <= 6 && textLen(v) <= 6)

  return (
    <div className="space-y-4">
      {flat.length > 0 && (
        <dl
          className={clsx(
            'grid gap-x-4 gap-y-3',
            dense
              ? 'grid-cols-4 sm:grid-cols-6 lg:grid-cols-8'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          )}
        >
          {flat.map(([k, v]) => (
            <div
              key={k}
              className={clsx(
                'min-w-0',
                dense && 'rounded border border-gray-100 bg-gray-50/60 px-2 py-1 text-center',
                !dense && isLongText(v) && 'sm:col-span-2 lg:col-span-3'
              )}
            >
              <dt className="text-xs font-medium text-gray-500">{prettifyKey(k)}</dt>
              <dd className="mt-0.5 text-sm text-gray-900">
                <Primitive fieldKey={k} value={v} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {nested.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <h4 className="mb-2 text-sm font-semibold text-gray-700">{prettifyKey(k)}</h4>
          <div className="border-l-2 border-gray-200 pl-3 sm:pl-4">
            <ValueView fieldKey={k} value={v} />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ───────────────────────── Tables ───────────────────────── */

interface Column {
  key: string
  label: string
  /** Every value is short (ticks, numbers, codes) — centre it and keep it on one line. */
  short: boolean
  /** Some value is long text — give the column room to wrap. */
  long: boolean
}

function buildColumns(rows: Record<string, any>[]): Column[] {
  // Union of every row's keys (rows don't always share a shape), first-seen order.
  const keys: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const k of Object.keys(row)) {
      if (!seen.has(k) && !isInternalRowKey(k)) {
        seen.add(k)
        keys.push(k)
      }
    }
  }
  return keys
    .filter((k) => rows.some((r) => !isDeepEmpty(r[k])))
    .map((k) => {
      const vals = rows.map((r) => r[k]).filter((v) => !isDeepEmpty(v))
      const allPrimitive = vals.every(isPrimitive)
      return {
        key: k,
        label: prettifyKey(k),
        short:
          allPrimitive &&
          (isSignatureKey(k) ||
            vals.every((v) => typeof v === 'boolean' || typeof v === 'number' || (textLen(v) <= 8 && !String(v).includes('\n')))),
        long: vals.some((v) => (isPrimitive(v) ? textLen(v) > 40 : true)),
      }
    })
}

function DataTable({
  rows,
  rowLabels,
  nested = false,
}: {
  rows: Record<string, any>[]
  /** Leading row headings, for tables built from an object's entries. */
  rowLabels?: string[]
  nested?: boolean
}) {
  const { wide } = useContext(ViewContext)
  const columns = buildColumns(rows)
  if (columns.length === 0 && !rowLabels) return <span className="text-gray-400">None recorded</span>

  const showIndex = !rowLabels && rows.length > 1 && !columns.some((c) => SERIAL_KEYS.has(c.key.toLowerCase()))
  const asCards = !wide && columns.length > 3

  if (asCards) {
    return (
      <ol className="space-y-3">
        {rows.map((row, i) => (
          <li key={i} className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600">
              {rowLabels ? rowLabels[i] : `#${i + 1}`}
            </div>
            <dl className="divide-y divide-gray-100">
              {columns.map((c) => {
                const v = row[c.key]
                return isPrimitive(v) ? (
                  <div key={c.key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3 py-2">
                    <dt className="text-xs text-gray-500">{c.label}</dt>
                    <dd className="min-w-0 text-sm text-gray-900">
                      <Primitive fieldKey={c.key} value={v} />
                    </dd>
                  </div>
                ) : (
                  <div key={c.key} className="px-3 py-2">
                    <dt className="mb-1 text-xs text-gray-500">{c.label}</dt>
                    <dd className="min-w-0 text-sm text-gray-900">
                      <ValueView fieldKey={c.key} value={v} compact />
                    </dd>
                  </div>
                )
              })}
            </dl>
          </li>
        ))}
      </ol>
    )
  }

  const tall = !nested && rows.length > 15
  const small = nested || columns.length > 8

  return (
    <div
      className={clsx(
        'rounded-md border border-gray-200',
        tall ? 'max-h-[70vh] overflow-auto' : 'overflow-x-auto'
      )}
    >
      <table className={clsx('min-w-full border-collapse', small ? 'text-xs' : 'text-sm')}>
        <thead>
          <tr>
            {showIndex && <Th className="w-10 text-center">#</Th>}
            {rowLabels && <Th className="text-left" />}
            {columns.map((c) => (
              <Th key={c.key} className={clsx(c.short ? 'text-center whitespace-nowrap' : 'text-left', c.long && 'min-w-[12rem]')}>
                {c.label}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row, i) => (
            <tr key={i} className="odd:bg-white even:bg-gray-50/70 hover:bg-brand-50/40">
              {showIndex && <td className="px-2 py-2 text-center align-top text-gray-400 tabular-nums">{i + 1}</td>}
              {rowLabels && (
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-left align-top font-medium text-gray-700">
                  {rowLabels[i]}
                </th>
              )}
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={clsx(
                    'px-3 py-2 align-top text-gray-800',
                    c.short ? 'text-center whitespace-nowrap' : 'text-left',
                    c.long && 'max-w-[28rem]'
                  )}
                >
                  <ValueView fieldKey={c.key} value={row[c.key]} compact />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={clsx(
        'sticky top-0 z-10 border-b border-gray-200 bg-gray-100 px-3 py-2 align-bottom font-semibold text-gray-700',
        className
      )}
    >
      {children}
    </th>
  )
}

/* ───────────────────────── Page ───────────────────────── */

/** Bookkeeping columns shown in the muted "Record info" footer. */
const META_KEYS = new Set(['created_at', 'updated_at', 'created_by', 'updated_by'])
/** Shown as chips in the page header instead of in the field grid. */
const HEADER_KEYS = new Set(['warehouse', 'status'])

const iconBtn =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'
const actionBtn =
  'inline-flex h-10 min-w-[2.5rem] items-center justify-center gap-1.5 rounded-md px-2.5 sm:px-3 text-sm font-medium shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1'

interface Props {
  config: DocFormConfig
  /**
   * Render a JSONB/array field yourself instead of as the generic table.
   * Return null to fall back to the default. Mirrors DocListPage's
   * `renderExpanded`, so a form-specific panel serves both pages.
   */
  renderJsonField?: (
    key: string,
    value: any,
    record: Record<string, any>
  ) => React.ReactNode | null
  /**
   * Columns to leave off the page altogether — for fields a custom
   * `renderJsonField` panel already shows as part of another field.
   */
  hiddenFields?: readonly string[]
  /** Headings to show instead of a field's column name, e.g. { grid: 'Inspection grid' }. */
  fieldLabels?: Record<string, string>
}

export default function DocViewPage({ config, renderJsonField, hiddenFields, fieldLabels }: Props) {
  const router = useRouter()
  const base = config.basePath ?? '/documentations'
  const params = useParams()
  const id = Number(params.id)
  const wide = useIsWide()
  const [record, setRecord] = useState<Record<string, any> | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [prevId, setPrevId] = useState<number | null>(null)
  const [nextId, setNextId] = useState<number | null>(null)
  const canDelete = canDeleteDoc(config.formType, record?.warehouse)
  const showPrint = canPrintDoc(config, record?.warehouse)
  // Super admins only — a duplicate is a recreated entry.
  const shortcutsBlocked = useFormShortcutsBlocked()
  // Editing saved Documentation records is for admins (Training / MRM pages are not affected).
  const editBlocked = useDocEditBlocked(base === '/documentations' ? config.routeSlug : null)
  const showDuplicate = DUPLICATABLE_SLUGS.has(config.routeSlug) && !shortcutsBlocked

  useEffect(() => {
    if (!id) return
    setLoading(true)
    setLoadError(null)
    docsApi.get(config.formType, id)
      .then((res) => {
        setRecord(res.data)
        setPrevId(res.data._prev_id ?? null)
        setNextId(res.data._next_id ?? null)
      })
      .catch((e) => {
        console.error('Failed to load record:', e)
        setRecord(null)
        setLoadError(e?.message || null)
      })
      .finally(() => setLoading(false))
  }, [id])

  const listPath = `${base}/${config.routeSlug}`

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this record?')) return
    try {
      await docsApi.delete(config.formType, id)
      router.push(listPath)
    } catch (e: any) {
      alert(e.message || 'Delete failed')
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3 rounded-lg bg-white px-6 py-12 text-center shadow">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" aria-hidden />
          <p className="text-sm text-gray-500">Loading record…</p>
        </div>
      </DashboardLayout>
    )
  }

  if (!record) {
    return (
      <DashboardLayout>
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-lg bg-white px-6 py-10 text-center shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
            <FileQuestion className="h-6 w-6 text-red-500" aria-hidden />
          </div>
          <h1 className="text-lg font-semibold text-gray-900">Record not found</h1>
          <p className="text-sm text-gray-500">
            {loadError
              ? `This record could not be loaded (${loadError}).`
              : 'It may have been deleted, or the link is wrong.'}
          </p>
          <button
            onClick={() => router.push(listPath)}
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-md bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600"
          >
            <ArrowLeft className="h-4 w-4" /> Back to {config.label}
          </button>
        </div>
      </DashboardLayout>
    )
  }

  const isHidden = (k: string) => !!hiddenFields?.includes(k)
  const labelFor = (k: string) => fieldLabels?.[k] ?? prettifyKey(k)

  const shortFields: [string, any][] = []
  const longFields: [string, any][] = []
  const jsonFields: [string, any][] = []
  const metaFields: [string, any][] = []
  for (const [k, v] of Object.entries(record)) {
    if (k === 'id' || k.startsWith('_')) continue
    if (isHidden(k)) continue
    if (HEADER_KEYS.has(k) && isPrimitive(v)) continue
    if (Array.isArray(v) || isPlainObject(v)) {
      jsonFields.push([k, v])
    } else if (META_KEYS.has(k) || (/_id$/.test(k) && !fieldLabels?.[k])) {
      metaFields.push([k, v])
    } else if (isLongText(v)) {
      longFields.push([k, v])
    } else {
      shortFields.push([k, v])
    }
  }

  const rawWarehouse = !isHidden('warehouse') && typeof record.warehouse === 'string' ? record.warehouse.trim() : ''
  const warehouse: WarehouseScope | undefined =
    isWarehouseCode(rawWarehouse) ? rawWarehouse : undefined
  const status = !isHidden('status') && typeof record.status === 'string' ? record.status.trim() : ''
  const isDraft = supportsDrafts(config) && isDraftRecord(record)
  const editPath = `${base}/${config.routeSlug}/${id}/edit`

  return (
    <DashboardLayout>
      <ViewContext.Provider value={{ wide, warehouse }}>
        <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 sm:space-y-6">
          {/* Header: title block, then navigation + actions (side by side from lg). */}
          <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <button onClick={() => router.push(listPath)} className={iconBtn} title="Back to list" aria-label="Back to list">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="break-words text-lg font-semibold leading-snug text-gray-900 sm:text-xl">{config.label}</h1>
                {/* config.docNo is the W202 number and ignores the warehouse selector,
                    so it's left off here too — the printout carries the right one. */}
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500">
                  <span>Record #{record.id}</span>
                  {rawWarehouse && (
                    <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-700">
                      {rawWarehouse}
                    </span>
                  )}
                  {status && (
                    <span
                      className={clsx(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                        status.toLowerCase() === 'draft'
                          ? 'bg-warning-100 text-warning-800'
                          : status.toLowerCase() === 'submitted'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-700'
                      )}
                    >
                      {prettifyKey(status)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 lg:shrink-0 lg:justify-end">
              {/* Prev/Next navigation */}
              <div className="inline-flex overflow-hidden rounded-md border border-gray-300 bg-white shadow-sm">
                <button
                  onClick={() => prevId && router.push(`${base}/${config.routeSlug}/${prevId}`)}
                  disabled={!prevId}
                  className="inline-flex h-10 w-10 items-center justify-center text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                  title="Previous record"
                  aria-label="Previous record"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="w-px bg-gray-300" aria-hidden />
                <button
                  onClick={() => nextId && router.push(`${base}/${config.routeSlug}/${nextId}`)}
                  disabled={!nextId}
                  className="inline-flex h-10 w-10 items-center justify-center text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                  title="Next record"
                  aria-label="Next record"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Actions: icon-only on phones, labelled from sm */}
              <div className="flex flex-wrap items-center gap-2">
                {showPrint && (
                  <button
                    onClick={() => router.push(`${base}/${config.routeSlug}/print?id=${id}`)}
                    className={clsx(actionBtn, 'bg-brand-500 text-white hover:bg-brand-600 focus-visible:ring-brand-500')}
                    title="Print this record"
                    aria-label="Print"
                  >
                    <Printer className="h-4 w-4" /> <span className="hidden sm:inline">Print</span>
                  </button>
                )}
                {showDuplicate && (
                  <button
                    onClick={() => router.push(`${base}/${config.routeSlug}/create?duplicateFrom=${id}`)}
                    className={clsx(actionBtn, 'bg-purple-600 text-white hover:bg-purple-700 focus-visible:ring-purple-500')}
                    title="Duplicate this record as a new entry"
                    aria-label="Duplicate"
                  >
                    <Copy className="h-4 w-4" /> <span className="hidden sm:inline">Duplicate</span>
                  </button>
                )}
                {isDraft ? (
                  <button
                    onClick={() => router.push(editPath)}
                    className={clsx(actionBtn, 'bg-warning-500 text-white hover:bg-warning-600 focus-visible:ring-warning-500')}
                    title="This record is a draft — continue filling it"
                    aria-label="Continue"
                  >
                    <FileEdit className="h-4 w-4" /> <span className="hidden sm:inline">Continue</span>
                  </button>
                ) : (
                  !editBlocked && (
                    <button
                      onClick={() => router.push(editPath)}
                      className={clsx(actionBtn, 'bg-green-600 text-white hover:bg-green-700 focus-visible:ring-green-500')}
                      title="Edit this record"
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" /> <span className="hidden sm:inline">Edit</span>
                    </button>
                  )
                )}
                {canDelete && (
                  <button
                    onClick={handleDelete}
                    className={clsx(actionBtn, 'border border-red-300 bg-white text-red-600 hover:bg-red-50 focus-visible:ring-red-500')}
                    title="Delete this record"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Scalar fields */}
          {(shortFields.length > 0 || longFields.length > 0) && (
            <section className="rounded-lg bg-white p-4 shadow sm:p-6">
              <h2 className="mb-4 text-base font-semibold text-gray-900">Details</h2>
              {shortFields.length > 0 && (
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shortFields.map(([key, val]) => (
                    <div key={key} className="min-w-0">
                      <dt className="text-xs font-medium text-gray-500">{labelFor(key)}</dt>
                      <dd className="mt-1 text-sm text-gray-900">
                        <Primitive fieldKey={key} value={val} size="field" />
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {longFields.length > 0 && (
                <dl className={clsx('space-y-4', shortFields.length > 0 && 'mt-5 border-t border-gray-100 pt-5')}>
                  {longFields.map(([key, val]) => (
                    <div key={key} className="min-w-0">
                      <dt className="text-xs font-medium text-gray-500">{labelFor(key)}</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-900">
                        {String(val)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}

          {/* JSONB / array fields */}
          {jsonFields.map(([key, val]) => {
            const custom = renderJsonField?.(key, val, record) ?? null
            const count = Array.isArray(val) ? val.filter((v) => !isDeepEmpty(v)).length : null
            return (
              <section key={key} className="min-w-0 rounded-lg bg-white p-4 shadow sm:p-6">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-gray-900">{labelFor(key)}</h2>
                  {custom == null && count != null && count > 0 && val.some(isPlainObject) && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                      {count} {count === 1 ? 'entry' : 'entries'}
                    </span>
                  )}
                </div>
                <div className="min-w-0">{custom ?? <ValueView fieldKey={key} value={val} />}</div>
              </section>
            )
          })}

          {/* Record info */}
          {metaFields.some(([, v]) => !isDeepEmpty(v)) && (
            <footer className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1 font-medium text-gray-600">
                <Info className="h-3.5 w-3.5" /> Record info
              </span>
              {metaFields
                .filter(([, v]) => !isDeepEmpty(v))
                .map(([k, v]) => (
                  <span key={k} className="min-w-0 break-words">
                    <span className="text-gray-400">{labelFor(k)}:</span>{' '}
                    <span className="text-gray-700">{formatText(k, String(v))}</span>
                  </span>
                ))}
            </footer>
          )}
        </div>
      </ViewContext.Provider>
    </DashboardLayout>
  )
}
