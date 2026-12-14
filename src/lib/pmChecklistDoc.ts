/**
 * Preventive Maintenance checklist (CFPLA.C4.F.50a / F.50b) as stored in
 * doc_preventive_maintenance — the table the Maintenance app writes and the QC
 * Documentations pages read.
 *
 * The whole sheet lives in the `rows` JSONB column, in the Maintenance app's
 * shape (backend: maintenance/api/preventive_maintenance.py):
 *
 *   rows = { form_type, doc_no, status: DRAFT|SUBMITTED, period_from, period_to,
 *            done_by, checked_by, verified_by, remarks, ..., items: [
 *              { section, equipment, sr_no, checkpoint, from_date, to_date,
 *                status: OK|NOT_OK|UNSET, remarks, ... } ] }
 *
 * The oldest records hold a bare array of items instead. Both shapes are read.
 *
 * QC must write back in exactly this shape, so that a sheet a technician has
 * half-filled shows on QC, and QC's changes show back in the Maintenance app.
 * Header keys QC does not edit (status, period_from/period_to — the keys the
 * auto-maintained document is matched on) are carried through untouched.
 */

export type PmItemStatus = 'OK' | 'NOT_OK' | 'UNSET'

export interface PmItem {
  section?: string
  equipment?: string
  sr_no?: number | null
  checkpoint?: string
  from_date?: string
  to_date?: string
  equipment_date?: string
  status?: string
  remarks?: string
  [k: string]: unknown
}

export interface PmDoc {
  /** The header object, or null for the legacy bare-array shape */
  header: Record<string, any> | null
  items: PmItem[]
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

export function parsePmRows(raw: unknown): PmDoc {
  let v = raw
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v)
    } catch {
      return { header: null, items: [] }
    }
  }
  if (Array.isArray(v)) return { header: null, items: v.filter(isObj) as PmItem[] }
  if (isObj(v)) return { header: v, items: Array.isArray(v.items) ? (v.items.filter(isObj) as PmItem[]) : [] }
  return { header: null, items: [] }
}

/** A blank, missing or unknown status is an unrecorded check — never a pass. */
export function pmStatus(s: unknown): PmItemStatus {
  const u = String(s ?? '').trim().toUpperCase()
  if (u === 'OK') return 'OK'
  if (u === 'NOT_OK' || u === 'NOT OK' || u === 'NEEDS REPAIR') return 'NOT_OK'
  return 'UNSET'
}

export const PM_STATUS_LABEL: Record<PmItemStatus, string> = { OK: 'OK', NOT_OK: 'Not OK', UNSET: 'Not checked' }

export function pmCounts(items: PmItem[]): Record<PmItemStatus, number> {
  const c: Record<PmItemStatus, number> = { OK: 0, NOT_OK: 0, UNSET: 0 }
  for (const it of items) c[pmStatus(it.status)]++
  return c
}

/** Stable identity of each item, so edits can be laid onto a newer copy of the sheet. */
export function pmItemKeys(items: PmItem[]): string[] {
  const seen = new Map<string, number>()
  return items.map((it) => {
    const base = [it.section, it.equipment, it.checkpoint, it.sr_no].map((x) => String(x ?? '').trim()).join('\u0001')
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return `${base}#${n}`
  })
}

/** Items grouped by section, in sheet order; `index` is the item's position in `items`. */
export function pmSections(items: PmItem[]): Array<{ section: string; rows: Array<{ item: PmItem; index: number }> }> {
  const out: Array<{ section: string; rows: Array<{ item: PmItem; index: number }> }> = []
  const bySection = new Map<string, (typeof out)[number]>()
  items.forEach((item, index) => {
    const name = String(item.section ?? '').trim() || 'Other'
    let sec = bySection.get(name)
    if (!sec) {
      sec = { section: name, rows: [] }
      bySection.set(name, sec)
      out.push(sec)
    }
    sec.rows.push({ item, index })
  })
  return out
}

/** "08 Dec 2026" from YYYY-MM-DD; anything else is returned as is. */
export function pmDate(v: unknown): string {
  const s = String(v ?? '').trim()
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return s
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** One item's maintenance date(s): "08 Dec 2026" or "08 Dec 2026 – 07 Jan 2027". */
export function pmItemDates(it: PmItem): string {
  const from = String(it.from_date || it.equipment_date || '').trim()
  const to = String(it.to_date || '').trim()
  if (!from && !to) return ''
  if (!to || to === from) return pmDate(from)
  if (!from) return pmDate(to)
  return `${pmDate(from)} – ${pmDate(to)}`
}

const FORM_TYPE_LABEL: Record<string, string> = {
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  A185_MONTHLY: 'A-185 Monthly',
  A185_QUARTERLY: 'A-185 Quarterly',
}

/** Header facts worth showing: type, doc no, period, record status, who filled it. */
export function pmHeaderSummary(header: Record<string, any> | null) {
  const h = header ?? {}
  const from = h.period_from || h.checklist_date_from || h.checklist_date || ''
  const to = h.period_to || h.checklist_date_to || ''
  const status = String(h.status || (header ? 'SUBMITTED' : '')).trim().toUpperCase()
  return {
    formType: FORM_TYPE_LABEL[String(h.form_type || '').toUpperCase()] || String(h.form_type || ''),
    docNo: String(h.doc_no || ''),
    period: from ? (to && to !== from ? `${pmDate(from)} – ${pmDate(to)}` : pmDate(from)) : '',
    /** DRAFT = still being filled in the Maintenance app; SUBMITTED = finalised */
    status,
    doneBy: String(h.done_by || ''),
    remarks: String(h.remarks || ''),
  }
}

export class PmSheetChangedError extends Error {}

/**
 * Lay QC's edits onto the LATEST copy of the sheet, not the one QC opened.
 *
 * The Maintenance app may have saved more progress while QC had the page open;
 * writing QC's whole copy back would wipe that out. So only the items QC
 * actually changed (status or remarks differ from what QC loaded) are applied,
 * matched by pmItemKeys, and only the header fields QC changed are patched.
 * Everything else comes from `latestRaw`.
 *
 * Throws PmSheetChangedError when an item QC changed no longer exists in the
 * latest sheet (its list of machines was rebuilt) — nothing should be saved then.
 */
export function mergePmEdits(
  latestRaw: unknown,
  loadedItems: PmItem[],
  editedItems: PmItem[],
  headerPatch: Record<string, string>,
): unknown {
  const latest = parsePmRows(latestRaw)
  const loadedKeys = pmItemKeys(loadedItems)
  const changes = new Map<string, { status?: string; remarks?: string }>()
  editedItems.forEach((it, i) => {
    const before = loadedItems[i]
    const ch: { status?: string; remarks?: string } = {}
    if ((it.status ?? '') !== (before?.status ?? '')) ch.status = it.status
    if ((it.remarks ?? '') !== (before?.remarks ?? '')) ch.remarks = it.remarks
    if (ch.status !== undefined || ch.remarks !== undefined) changes.set(loadedKeys[i], ch)
  })

  const latestKeys = pmItemKeys(latest.items)
  const matched = new Set<string>()
  const items = latest.items.map((it, i) => {
    const ch = changes.get(latestKeys[i])
    if (!ch) return it
    matched.add(latestKeys[i])
    return { ...it, ...ch }
  })
  if (matched.size !== changes.size) {
    throw new PmSheetChangedError(
      'This checklist was changed in the Maintenance app while you were editing (its list of machines is different now). Reload the page and make your changes again.',
    )
  }

  if (!latest.header) return items
  return { ...latest.header, ...headerPatch, items }
}
