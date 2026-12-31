/**
 * NPD Formulations: product recipes per customer.
 *
 * Backed by /api/npd-formulations (table qc_npd_formulations,
 * qc/routers/npd_formulations.py). One list for every company and plant;
 * `company` is only used for the permission check.
 */
import { unauthorizedMessage } from '@/lib/api/auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'
const PREFIX = '/api/npd-formulations'

/** qc_module_permissions.module_code. Mirrors MODULE in the backend router. */
export const MODULE_CODE = 'npd_formulation'
export const BASE_PATH = '/npd-formulations'

export interface IngredientRow {
  ingredient: string
  /** Optional; missing on rows saved before the column existed. */
  specification?: string
  /** Percent of the product, e.g. 13.2 */
  composition: number
}

export interface Trial {
  /** "Trial 1"; unique within the item. */
  trial: string
  /** 1 on the chosen trial; at most one per item. */
  finalise: 0 | 1
  ingredients: IngredientRow[]
}

export interface FormulationInput {
  customer_name: string
  item_name: string
  trials: Trial[]
  process_note: string | null
}

export interface Formulation extends FormulationInput {
  id: number
  created_by: string | null
  updated_by: string | null
  created_at: string | null
  updated_at: string | null
}

/** Sum of the composition column, without floating point noise (13.2 + 13.2 + …). */
export function totalOf(rows: { composition: number }[]): number {
  return Math.round(rows.reduce((sum, r) => sum + (r.composition || 0), 0) * 1000) / 1000
}

/** "Trial 2 (Finalised)", for print and Excel, where there is no green border. */
export const trialLabel = (t: Trial) => (t.finalise === 1 ? `${t.trial} (Finalised)` : t.trial)

/** The order trials are shown in: the finalised one on top, the rest as saved. */
export const finalisedFirst = <T extends { finalise: 0 | 1 }>(trials: T[]): T[] =>
  [...trials].sort((a, b) => b.finalise - a.finalise)

export const finalisedTrial = (f: { trials: Trial[] }) => f.trials.find((t) => t.finalise === 1)

/** Customers are compared ignoring capitals and outer spaces, as the database does. */
export const customerKey = (name: string) => name.trim().toLowerCase()

/** The page listing one customer's SKUs. */
export const customerHref = (name: string) => `${BASE_PATH}/customer?name=${encodeURIComponent(name)}`

export function formatDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function errorText(body: any): string {
  if (typeof body?.detail === 'string') return body.detail
  if (Array.isArray(body?.detail) && body.detail[0]?.msg) return `Check the form: ${body.detail[0].msg}`
  return body?.detail?.message || body?.message || ''
}

async function send<T>(path: string, company: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${PREFIX}${path}?company=${encodeURIComponent(company)}`, init)
  } catch {
    throw new Error('Could not reach the server.')
  }
  if (!response.ok) {
    const detail = errorText(await response.json().catch(() => null))
    if (response.status === 401) throw new Error(unauthorizedMessage())
    throw new Error(detail || `Request failed (${response.status}).`)
  }
  return (await response.json()) as T
}

const json = (method: string, data: FormulationInput | { trial: string | null }): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})

export const npdApi = {
  list: (company: string) =>
    send<{ formulations: Formulation[] }>('', company).then((r) => r.formulations),
  get: (company: string, id: number) => send<Formulation>(`/${id}`, company),
  create: (company: string, data: FormulationInput) => send<Formulation>('', company, json('POST', data)),
  update: (company: string, id: number, data: FormulationInput) =>
    send<Formulation>(`/${id}`, company, json('PUT', data)),
  /** Finalises one trial in place of any other; null finalises none. */
  finalise: (company: string, id: number, trial: string | null) =>
    send<Formulation>(`/${id}/finalise`, company, json('PUT', { trial })),
  remove: (company: string, id: number) => send<{ deleted: number }>(`/${id}`, company, { method: 'DELETE' }),
}

/** Names from the customer master, as suggestions for the Customer Name field. */
export async function customerSuggestions(): Promise<string[]> {
  const response = await fetch(`${API_BASE_URL}/dropdown/customers?limit=1000`)
  if (!response.ok) return []
  const body = await response.json()
  return (body.customers || []).map((c: { customer_name: string }) => c.customer_name).filter(Boolean)
}
