/** Display helpers. The plant runs on IST, so every timestamp is shown in
 *  Asia/Kolkata whatever the browser's own zone is (mirrors the Android
 *  app's util/DateTimeFormatter). */

const IST = 'Asia/Kolkata'

type Stamp = number | string | null | undefined

/** epoch-ms number, numeric string, ISO string or YYYY-MM-DD → Date */
export function toDate(v: Stamp): Date | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return new Date(v)
  if (/^\d+$/.test(v)) return new Date(Number(v))
  // A bare YYYY-MM-DD is a plant calendar day — pin it to IST midnight.
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00+05:30`)
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Display language, set by the maintenance language switch (MtLanguageProvider).
 *  Dates use Hindi / Marathi month names with ordinary 0-9 digits. */
export type FormatLang = 'en' | 'hi' | 'mr'
let LANG: FormatLang = 'en'
export function setFormatLang(l: FormatLang) {
  LANG = l
}
const LOCALE: Record<FormatLang, string> = { en: 'en-GB', hi: 'hi-IN', mr: 'mr-IN' }

const fmtCache = new Map<string, Intl.DateTimeFormat>()
const fmt = (name: string, opts: Intl.DateTimeFormatOptions) => {
  const key = `${LANG}:${name}`
  let f = fmtCache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALE[LANG], { timeZone: IST, numberingSystem: 'latn', ...opts })
    fmtCache.set(key, f)
  }
  return f
}
const dateF = { format: (d: Date) => fmt('date', { day: '2-digit', month: 'short', year: 'numeric' }).format(d) }
const timeF = { format: (d: Date) => fmt('time', { hour: '2-digit', minute: '2-digit', hour12: false }).format(d) }
const dayMonthF = { format: (d: Date) => fmt('dayMonth', { day: '2-digit', month: 'short' }).format(d) }
const monthYearF = { format: (d: Date) => fmt('monthYear', { month: 'long', year: 'numeric' }).format(d) }

const REL: Record<FormatLang, { now: string; s: string; m: string; h: string; d: string }> = {
  en: { now: 'just now', s: '{n}s ago', m: '{n}m ago', h: '{n}h ago', d: '{n}d ago' },
  hi: { now: 'अभी', s: '{n} सेकंड पहले', m: '{n} मिनट पहले', h: '{n} घंटे पहले', d: '{n} दिन पहले' },
  mr: { now: 'आत्ताच', s: '{n} सेकंदांपूर्वी', m: '{n} मिनिटांपूर्वी', h: '{n} तासांपूर्वी', d: '{n} दिवसांपूर्वी' },
}

/** "22 Aug 2026" */
export const fmtDate = (v: Stamp, empty = '—') => {
  const d = toDate(v)
  return d ? dateF.format(d) : empty
}
/** "14:05" */
export const fmtTime = (v: Stamp, empty = '—') => {
  const d = toDate(v)
  return d ? timeF.format(d) : empty
}
/** "22 Aug 2026, 14:05" */
export const fmtDateTime = (v: Stamp, empty = '—') => {
  const d = toDate(v)
  return d ? `${dateF.format(d)}, ${timeF.format(d)}` : empty
}
/** "22 Aug" */
export const fmtDayMonth = (v: Stamp, empty = '—') => {
  const d = toDate(v)
  return d ? dayMonthF.format(d) : empty
}
/** "August 2026" */
export const fmtMonthYear = (v: Stamp, empty = '—') => {
  const d = toDate(v)
  return d ? monthYearF.format(d) : empty
}

/** "3h 12m" */
export function fmtDuration(startMs: number, endMs: number): string {
  const diff = Math.max(0, endMs - startMs)
  return `${Math.floor(diff / 3_600_000)}h ${Math.floor((diff % 3_600_000) / 60_000)}m`
}

/** "5m ago" … falls back to the date after 30 days */
export function fmtRelative(v: Stamp, now = Date.now()): string {
  const d = toDate(v)
  if (!d) return '—'
  const sec = Math.max(0, Math.floor((now - d.getTime()) / 1000))
  const min = Math.floor(sec / 60)
  const hr = Math.floor(min / 60)
  const day = Math.floor(hr / 24)
  const r = REL[LANG]
  if (sec < 30) return r.now
  if (min < 1) return r.s.replace('{n}', String(sec))
  if (min < 60) return r.m.replace('{n}', String(min))
  if (hr < 24) return r.h.replace('{n}', String(hr))
  if (day < 30) return r.d.replace('{n}', String(day))
  return dateF.format(d)
}

/** YYYY-MM-DD of the given instant on the IST calendar — what the backend
 *  stores in reading_date / checklist_date / record_date. */
export function isoDateIst(v: Stamp = Date.now()): string {
  const d = toDate(v) ?? new Date()
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(d)
}

/** Epoch ms of IST midnight for a YYYY-MM-DD (or now) */
export function startOfDayIst(v: Stamp = Date.now()): number {
  return new Date(`${isoDateIst(v)}T00:00:00+05:30`).getTime()
}

export function fmtNumber(n: number | null | undefined, digits = 2, empty = '—'): string {
  if (n === null || n === undefined || Number.isNaN(n)) return empty
  return n.toLocaleString('en-IN', { maximumFractionDigits: digits })
}

export function fmtInr(n: number | null | undefined, empty = '—'): string {
  if (n === null || n === undefined || Number.isNaN(n)) return empty
  return n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
}

/** "A-185", "a185", "185-Koparkhairnae" → "A185"; same rule as canonicalPlant()
 *  in the Android app and building_for() on the backend. */
export function canonicalPlant(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim()
  const squashed = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (squashed.includes('A185') || squashed.includes('185')) return 'A185'
  if (squashed.includes('W202') || squashed.includes('202')) return 'W202'
  return trimmed
}

/** "A185" → "A-185" for display */
export function plantLabel(raw: string | null | undefined): string {
  const c = canonicalPlant(raw)
  if (c === 'A185') return 'A-185'
  if (c === 'W202') return 'W-202'
  if (!c) return '—'
  return c.toLowerCase() === 'both' ? 'Both plants' : c
}
