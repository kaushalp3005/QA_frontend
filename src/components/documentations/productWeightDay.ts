// Product Weight & Sealing Check — one check date is one record.
//
// The database keeps one row per product (each prints as its own sheet), and a
// date's rows together make up that day's record. Continue and Edit open every
// product of the date in one form, so a day is never split across records.

import { docsApi } from '@/lib/api/documentations'

const FORM = 'productweightcheck'

/** yyyy-mm-dd of a stored check_date. */
export const dayOf = (v: unknown): string => String(v ?? '').slice(0, 10)

/**
 * Every product saved on `date` at `warehouse`, oldest first. The API filters by
 * date; the check here also keeps it right against a backend without that
 * filter, which hands back the whole plant instead.
 */
export async function loadDayProducts(date: string, warehouse?: string | null) {
  const rows = await docsApi.listAll(FORM, warehouse ? { date, warehouse } : { date })
  return rows
    .filter((r) => dayOf(r.check_date) === date && (!warehouse || !r.warehouse || r.warehouse === warehouse))
    .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
}

/** The products of the date `id` belongs to, with `id` itself guaranteed in the list. */
export async function loadDayOfRecord(id: number) {
  const res = await docsApi.get(FORM, id)
  const rec = res?.data
  if (!rec) throw new Error('Record not found')
  const day = dayOf(rec.check_date)
  if (!day) return [rec]
  const all = await loadDayProducts(day, rec.warehouse)
  return all.some((r) => r.id === rec.id) ? all : [...all, rec].sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
}
