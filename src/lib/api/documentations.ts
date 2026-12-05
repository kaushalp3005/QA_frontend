// frontend/src/lib/api/documentations.ts

import { getStoredWarehouse } from '@/components/ui/WarehouseSelector'
import { adminScope, canDeleteForm, getUserEmail, isFullAdmin } from '@/lib/warehouseAccess'

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || ''


async function request<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const email = getUserEmail()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(email && { 'X-User-Email': email }),
    ...(options.headers as Record<string, string> || {}),
  }
  const res = await fetch(url, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(errorMessage(err, res.status))
  }
  return res.json()
}

/**
 * A readable message from any error body the backend sends: a string `detail`
 * (HTTPException), a list `detail` (FastAPI request validation), or QC's
 * `{error, message}` from its global handler.
 */
function errorMessage(err: any, status: number): string {
  const detail = err?.detail
  if (typeof detail === 'string' && detail) return detail
  if (detail && typeof detail === 'object' && !Array.isArray(detail) && typeof detail.message === 'string' && detail.message) {
    return detail.message
  }
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d: any) => {
        const field = Array.isArray(d?.loc) ? d.loc.filter((p: any) => p !== 'body').join(' → ') : ''
        return field ? `${field}: ${d?.msg}` : String(d?.msg ?? d)
      })
      .join('; ')
  }
  if (typeof err?.message === 'string' && err.message && err?.error) return err.message
  if (status >= 500) return 'Server error while saving. Please try again; if it keeps happening, tell the QC system admin.'
  return err?.message || `Request failed: ${status}`
}

export const docsApi = {
  // Stamp the active warehouse onto every new record so it is stored in the
  // `warehouse` column (caller can override by passing `warehouse` explicitly).
  // The backend drops the key for tables that have no warehouse column.
  create: (formType: string, data: Record<string, any>) =>
    request<{ success: boolean; data: Record<string, any> }>(
      `${API_BASE}/api/docs/${formType}`,
      { method: 'POST', body: JSON.stringify({ warehouse: getStoredWarehouse(), ...data }) }
    ),

  // Filter the listing to the active warehouse by default. Callers can override
  // (e.g. pass `warehouse: null` to list across all plants).
  list: (formType: string, params: Record<string, any> = {}) => {
    const merged: Record<string, any> = { warehouse: getStoredWarehouse(), ...params }
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(merged).filter(([, v]) => v != null && v !== ''))
    ).toString()
    return request<{
      success: boolean
      records: Record<string, any>[]
      total: number
      page: number
      per_page: number
      total_pages: number
      form_type: string
      label: string
    }>(`${API_BASE}/api/docs/${formType}${qs ? `?${qs}` : ''}`)
  },

  // Every record for a form type, pulled in 500-row pages (the backend cap).
  // Listings that collapse rows into groups (one row per date) have to hold the
  // whole set before they can page the groups — a single server page of records
  // is only a handful of groups.
  listAll: async (formType: string, params: Record<string, any> = {}) => {
    // 100, not 500: some forms carry large JSON rows (pre-production inspection
    // ~13 KB a record), and 500 of them uncompressed pass Lambda's 6 MB response
    // limit when the call reaches the API without gzip (e.g. a server-side proxy).
    const CHUNK = 100
    const records: Record<string, any>[] = []
    let page = 1
    // Cap at 100 chunks (10k rows) so a misbehaving response cannot spin here.
    while (page <= 100) {
      const res = await docsApi.list(formType, { ...params, page, per_page: CHUNK })
      const batch = res.records ?? []
      records.push(...batch)
      if (batch.length < CHUNK) break
      page++
    }
    return records
  },

  get: (formType: string, id: number) =>
    request<{ success: boolean; data: Record<string, any> }>(
      `${API_BASE}/api/docs/${formType}/${id}`
    ),

  update: (formType: string, id: number, data: Record<string, any>) =>
    request<{ success: boolean; data: Record<string, any> }>(
      `${API_BASE}/api/docs/${formType}/${id}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  delete: (formType: string, id: number) =>
    request<{ success: boolean; message: string }>(
      `${API_BASE}/api/docs/${formType}/${id}`,
      { method: 'DELETE' }
    ),

  /**
   * Food Safety Objectives: one objective's month-by-month values, counted from
   * the records filed on its "KPI / Tracking Method" pages (backend
   * qc/services/fso_kpi_service.py).
   */
  fsoKpiValues: (year: number | string, kpi: string[], warehouse?: string | null) => {
    const qs = new URLSearchParams({ year: String(year) })
    kpi.forEach((k) => qs.append('kpi', k))
    const wh = warehouse || getStoredWarehouse()
    if (wh) qs.set('warehouse', wh)
    return request<{
      success: boolean
      data: { metrics: string[]; months: { date: string; values: Record<string, string> }[]; sources: { href: string; kind: string }[] }
    }>(`${API_BASE}/api/docs/food-safety-objectives/kpi-values?${qs}`)
  },
}

// ── Customer Tolerance ────────────────────────────────────────────────────────

export interface ToleranceParam {
  tolerance: string
  method?: string
}

export interface CustomerToleranceRecord {
  id: number
  customer_name: string
  sample_name: string
  organoleptic_sensory: Record<string, ToleranceParam | string>
  physical: Record<string, ToleranceParam | string>
  chemical: Record<string, ToleranceParam | string>
  remarks: string
}

export const customerToleranceApi = {
  /** Fetch by customer_name (optionally narrow by sample_name) */
  get: (customerName: string, sampleName?: string) => {
    const qs = new URLSearchParams({ customer_name: customerName })
    if (sampleName) qs.set('sample_name', sampleName)
    return request<{ success: boolean; data: CustomerToleranceRecord | null }>(
      `${API_BASE}/api/customer-tolerance?${qs}`
    )
  },

  list: () =>
    request<{ success: boolean; data: CustomerToleranceRecord[] }>(
      `${API_BASE}/api/customer-tolerance`
    ),

  create: (data: Partial<CustomerToleranceRecord>) =>
    request<CustomerToleranceRecord>(
      `${API_BASE}/api/customer-tolerance`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  update: (id: number, data: Partial<CustomerToleranceRecord>) =>
    request<{ success: boolean; data: CustomerToleranceRecord }>(
      `${API_BASE}/api/customer-tolerance/${id}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  remove: (id: number) =>
    request<{ success: boolean; message: string }>(
      `${API_BASE}/api/customer-tolerance/${id}`,
      { method: 'DELETE' }
    ),
}

// ── FG COA ────────────────────────────────────────────────────────────────────

export interface FgCoaParamRow {
  key: string
  label: string
  result: string
  tolerance: string
  method: string
  included: boolean
}

export interface FgCoaPayload {
  ipqc_no?: string | null
  coa_no: string
  coa_dated: string                  // YYYY-MM-DD
  sample_type: string
  sampling_date?: string | null
  sample_name: string
  customer_name: string
  batch_no?: string | null
  physical_category?: string | null
  batch_qty?: string | null
  ingredient_name?: string | null
  country_of_origin?: string | null
  packing_date?: string | null
  expiry_date?: string | null
  shelf_life?: string | null
  storage_condition?: string | null
  packaging_type?: string | null
  asin_code?: string | null
  allergen_declaration?: string | null
  /** Product Information fields chosen to fill and print. null/absent = all (older reports). */
  product_fields?: string[] | null
  sensory: FgCoaParamRow[]
  physical: FgCoaParamRow[]
  chemical: FgCoaParamRow[]
  verdict?: string | null
  remarks?: string | null
  analysed_by?: string | null
  verified_by?: string | null
  created_by?: string | null
}

export interface FgCoaRecord extends FgCoaPayload {
  id: number
  created_at: string
  updated_at: string
}

export const fgCoaApi = {
  create: (data: FgCoaPayload) =>
    request<{ success: boolean; data: FgCoaRecord }>(
      `${API_BASE}/api/fg-coa`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  list: (params: { search?: string; customer_name?: string; page?: number; page_size?: number } = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)]))
    ).toString()
    return request<{ success: boolean; records: FgCoaRecord[]; total: number; page: number; page_size: number }>(
      `${API_BASE}/api/fg-coa${qs ? `?${qs}` : ''}`
    )
  },

  get: (id: number) =>
    request<{ success: boolean; data: FgCoaRecord }>(
      `${API_BASE}/api/fg-coa/${id}`
    ),

  update: (id: number, data: FgCoaPayload) =>
    request<{ success: boolean; data: FgCoaRecord }>(
      `${API_BASE}/api/fg-coa/${id}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  remove: (id: number) =>
    request<{ success: boolean; message: string }>(
      `${API_BASE}/api/fg-coa/${id}`,
      { method: 'DELETE' }
    ),
}

// ADMIN_EMAIL and the warehouse-scoped account list live in @/lib/warehouseAccess,
// which is also what hides the warehouse switch for a pinned account. Re-exported
// here because callers have long imported ADMIN_EMAIL from this module.
export { ADMIN_EMAIL } from '@/lib/warehouseAccess'

/** Full admin — every record, any warehouse. */
export function isDocAdmin(): boolean {
  return isFullAdmin()
}

/**
 * Admin-level rights for one specific record: true for the full admin always,
 * or for a scoped admin when `warehouse` matches their assigned scope. Pass
 * the record's own `warehouse` field (or undefined for tables that don't
 * have one — scoped admins get no elevated rights there).
 */
export function isDocAdminFor(warehouse?: string | null): boolean {
  if (isDocAdmin()) return true
  if (!warehouse) return false
  // adminScope(), NOT lockedWarehouse(): plant-pinned accounts are confined to a
  // warehouse without administering it, and reading the lock here would hand
  // every one of them admin rights over their own plant's records.
  return adminScope() === warehouse
}

/**
 * Delete rights for one record of `formType`: the doc admins above, plus any
 * account granted delete on this form (FORM_DELETE_GRANTS) — a grant that
 * carries no other admin right.
 */
export function canDeleteDoc(formType: string, warehouse?: string | null): boolean {
  return isDocAdminFor(warehouse) || canDeleteForm(formType)
}
