/**
 * Temperature & Humidity Record (CFPLA.C6.F.17) — saved-readings parsing shared
 * by the form (edit) and the record view page.
 *
 * Two storage shapes exist in `readings`:
 *  - v2: `{ version: 2, sections: [{ area, rows, observations, corrective_action }] }`
 *    — one section per monitored area.
 *  - legacy: a flat day-rows array, with the area (and any notes) on the record.
 */

export const TH_DAYS = 31

import { FLOOR_OPTIONS_BY_WAREHOUSE } from '@/lib/dailyCleaning'

/** A185's monitored areas — also the list when no plant is chosen. */
export const TH_SECTIONS = ['Lab', 'Cold storage', 'Mezzanine']

/**
 * Monitored areas per plant — the form always offers a tab for each. W202 uses
 * its floor list (the same one as the Daily Cleaning Checklist) except the
 * Service Floor, which is not monitored for temperature and humidity.
 */
export const TH_SECTIONS_BY_WAREHOUSE: Record<string, string[]> = {
  A185: TH_SECTIONS,
  W202: FLOOR_OPTIONS_BY_WAREHOUSE.W202.filter((f) => f !== 'Service Floor'),
}

export const thSectionsFor = (warehouse?: string | null): string[] =>
  (warehouse && TH_SECTIONS_BY_WAREHOUSE[warehouse]) || TH_SECTIONS

/** Start, Mid and End of shift, in that order. */
export const TH_READING_LABELS = ['Start', 'Mid', 'End'] as const

export type THReading = { temp: string; humidity: string }

export interface THSection {
  area: string
  /** day number → [Start, Mid, End] */
  grid: Record<number, THReading[]>
  checkedBy: Record<number, string>
  verifiedBy: Record<number, string>
  observations: string
  correctiveAction: string
}

/** Humidity outside this band is flagged. */
export const TH_HUMIDITY_MIN = 50
export const TH_HUMIDITY_MAX = 70

/** Older records stored readings as numbers; the form works in strings. */
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

export const thEmptyGrid = (): Record<number, THReading[]> => {
  const g: Record<number, THReading[]> = {}
  for (let d = 1; d <= TH_DAYS; d++) {
    g[d] = [{ temp: '', humidity: '' }, { temp: '', humidity: '' }, { temp: '', humidity: '' }]
  }
  return g
}

export const thEmptySection = (area: string): THSection => ({
  area,
  grid: thEmptyGrid(),
  checkedBy: {},
  verifiedBy: {},
  observations: '',
  correctiveAction: '',
})

/** Day-rows (legacy flat array, or one v2 section's rows) → section. */
export function thSectionFromRows(
  area: string,
  rows: any[],
  observations?: string,
  correctiveAction?: string,
): THSection {
  const s = thEmptySection(area)
  for (const r of Array.isArray(rows) ? rows : []) {
    const d = Number(r?.day)
    if (!d || d < 1 || d > TH_DAYS) continue
    s.grid[d] = [
      { temp: str(r.start_temp), humidity: str(r.start_humidity) },
      { temp: str(r.mid_temp), humidity: str(r.mid_humidity) },
      { temp: str(r.end_temp), humidity: str(r.end_humidity) },
    ]
    if (r.checked_by) s.checkedBy[d] = r.checked_by
    if (r.verified_by) s.verifiedBy[d] = r.verified_by
  }
  s.observations = observations || ''
  s.correctiveAction = correctiveAction || ''
  return s
}

export const thHasData = (s: THSection) =>
  s.observations.trim() !== '' ||
  s.correctiveAction.trim() !== '' ||
  Object.values(s.checkedBy).some(Boolean) ||
  Object.values(s.verifiedBy).some(Boolean) ||
  Object.values(s.grid).some((day) => day.some((r) => r.temp !== '' || r.humidity !== ''))

/** The sections actually saved on a record, in stored order (either shape). */
export function thSavedSections(record?: Record<string, any> | null): THSection[] {
  const raw = record?.readings
  if (raw && !Array.isArray(raw) && typeof raw === 'object' && Array.isArray(raw.sections)) {
    return raw.sections.map((s: any) =>
      thSectionFromRows(s?.area || '', s?.rows, s?.observations, s?.corrective_action),
    )
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return [thSectionFromRows(record?.area || '', raw, record?.observations, record?.corrective_action)]
  }
  return []
}

/**
 * The form's tab list: always the plant's standard areas. When editing
 * (`keepExtraAreas`), also any other area the saved record used, so it keeps that
 * data instead of silently dropping it on save. A new record — including one
 * recreated from an older record — gets the standard areas only: W202's June 2026
 * record carries A185's Lab / Cold storage / Mezzanine tabs, which must not be
 * copied into new W202 records.
 */
export function thFormSections(
  record?: Record<string, any> | null,
  warehouse?: string | null,
  keepExtraAreas = true,
): THSection[] {
  const parsed = thSavedSections(record)
  const areas = thSectionsFor(warehouse)
  const key = (a: string) => a.trim().toLowerCase()
  const byArea = new Map(parsed.map((s) => [key(s.area), s]))
  const out = areas.map((name) => byArea.get(key(name)) ?? thEmptySection(name))
  if (!keepExtraAreas) return out
  parsed.forEach((s) => {
    if (s.area.trim() && !areas.some((n) => key(n) === key(s.area))) out.push(s)
  })
  return out
}

/** How far a recreated record's readings may differ from the original's, and the
 *  range they must stay in (user, 8/12/2026). */
export const TH_RECREATE_TEMP = { delta: 0.3, min: 22, max: 24 }
export const TH_RECREATE_HUMIDITY = { delta: 1, min: 54, max: 57 }

const decimalsOf = (v: string) => (v.split('.')[1] || '').length

/**
 * One reading moved by a random, never-zero step of at most `delta`, in steps of
 * 0.1 (or 1 for a whole-number humidity), never leaving [min, max]. An original
 * outside the range is first brought to its nearest limit. Keeps the original's
 * type and at least its decimals.
 */
function jitter(value: unknown, { delta: maxDelta, min, max }: { delta: number; min: number; max: number }, isHumidity: boolean): unknown {
  if (value === null || value === undefined || String(value).trim() === '') return value
  const text = String(value).trim()
  const v = Number(text)
  if (!Number.isFinite(v)) return value
  const dec = decimalsOf(text)
  const step = isHumidity && dec === 0 ? 1 : 0.1
  const steps = Math.round(maxDelta / step)
  const base = Math.min(max, Math.max(min, v))
  let delta = (1 + Math.floor(Math.random() * steps)) * step * (Math.random() < 0.5 ? -1 : 1)
  if (base + delta < min || base + delta > max) delta = -delta
  const next = Math.min(max, Math.max(min, base + delta))
  const out = next.toFixed(Math.max(dec, step < 1 ? 1 : 0))
  return typeof value === 'number' ? Number(out) : out
}

function jitterRow(r: any) {
  if (!r || typeof r !== 'object') return r
  const out = { ...r }
  for (const p of ['start', 'mid', 'end']) {
    out[`${p}_temp`] = jitter(r[`${p}_temp`], TH_RECREATE_TEMP, false)
    out[`${p}_humidity`] = jitter(r[`${p}_humidity`], TH_RECREATE_HUMIDITY, true)
  }
  return out
}

/**
 * A record being recreated (?duplicateFrom=): every temperature moves by up to
 * ±0.3 (staying within 22-24) and every humidity by up to ±1 (staying within
 * 54-57) from the original, so the new record is not a carbon copy. Handles both
 * storage shapes (v2 sections, legacy flat rows).
 */
export function thJitterRecord(record: Record<string, any>): Record<string, any> {
  const raw = record?.readings
  if (raw && !Array.isArray(raw) && typeof raw === 'object' && Array.isArray(raw.sections)) {
    return {
      ...record,
      readings: {
        ...raw,
        sections: raw.sections.map((s: any) => ({ ...s, rows: Array.isArray(s?.rows) ? s.rows.map(jitterRow) : s?.rows })),
      },
    }
  }
  if (Array.isArray(raw)) return { ...record, readings: raw.map(jitterRow) }
  return record
}

export const thHumidityOutOfRange = (value: string) => {
  const v = parseFloat(value)
  return !isNaN(v) && (v < TH_HUMIDITY_MIN || v > TH_HUMIDITY_MAX)
}
