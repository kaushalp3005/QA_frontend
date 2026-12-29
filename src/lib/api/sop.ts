/**
 * SOP library — SOPs, Plans, Programs and Risk Assessments — and the
 * Specification library — FG and RM specifications — kept as PDF, Word or
 * Excel files. Each library has its own table and API (LIBRARIES); both use
 * the `sop` permission. The sidebar shows them as two groups.
 *
 * Backed by /api/sop-documents (table qc_sop_documents) and /api/spec-documents
 * (table qc_spec_documents) on the QC backend (qc/routers/sop_documents.py).
 * The files live in S3 under sop_records/<section>/ and spec_records/<section>/.
 * Ids are per library: SOP 1 and specification 1 are different documents, so
 * every call goes through the library's own client (docsApi). Every document comes back
 * with a short-lived `view_url` (about an hour): a PDF's opens it in the
 * browser, a Word or Excel file's downloads it (browsers cannot show those).
 * The editable text of each document is HTML stored next to its file
 * (getContent / saveContent); editing it does not change the file.
 *
 * Plants: the SOP library is kept per plant — W202's (the original, imported
 * from Drive), A185's and Jaipur's, each in its own table and S3 folder
 * (backend PLANT_LIBRARIES). Every SOP call names its plant (`warehouse`), and
 * ids are per plant, so a link to a document carries ?warehouse= as well. The
 * Specification library is one library for all plants (perPlant false).
 *
 * Same origin as NEXT_PUBLIC_API_BASE_URL, so FetchInterceptor attaches the
 * token and handles the 401 refresh; nothing auth-related happens here.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'

export const MODULE_CODE = 'sop'

export type SopSection =
  | 'sop'
  | 'plan'
  | 'program'
  | 'risk_assessment'
  | 'fg_specification'
  | 'rm_specification'

export type SopLibraryKey = 'sop' | 'specification'

/** A sidebar group: its pages live under `/${base}/<section slug>`. */
export interface SopLibrary {
  key: SopLibraryKey
  base: string
  /** Its backend API. */
  apiPrefix: string
  title: string
  /** What to call the documents in messages, e.g. "Back to SOPs". */
  noun: string
  /** Each plant has its own copy of the library (SOP_WAREHOUSES). */
  perPlant: boolean
}

export const LIBRARIES: Record<SopLibraryKey, SopLibrary> = {
  sop: { key: 'sop', base: '/sop', apiPrefix: '/api/sop-documents', title: 'SOP', noun: 'SOPs', perPlant: true },
  specification: {
    key: 'specification', base: '/specification', apiPrefix: '/api/spec-documents',
    title: 'Specification', noun: 'specifications', perPlant: false,
  },
}

export type SopWarehouse = 'W202' | 'A185' | 'JAIPUR'

/** The plants with their own SOP library. Mirrors PLANT_LIBRARIES in qc/routers/sop_documents.py. */
export const SOP_WAREHOUSES: { value: SopWarehouse; label: string }[] = [
  { value: 'W202', label: 'W202' },
  { value: 'A185', label: 'A185' },
  { value: 'JAIPUR', label: 'Jaipur' },
]

export function isSopWarehouse(value: unknown): value is SopWarehouse {
  return SOP_WAREHOUSES.some((w) => w.value === value)
}

export const sopWarehouseLabel = (value: SopWarehouse) =>
  SOP_WAREHOUSES.find((w) => w.value === value)?.label ?? value

/**
 * `href` with the plant added as ?warehouse= (or &warehouse=) for a per-plant
 * library; unchanged for the Specification library or when no plant is known.
 */
export function withWarehouse(href: string, library: SopLibraryKey, warehouse?: SopWarehouse | null): string {
  if (!LIBRARIES[library].perPlant || !warehouse) return href
  return `${href}${href.includes('?') ? '&' : '?'}warehouse=${warehouse}`
}

export interface SopSectionInfo {
  key: SopSection
  library: SopLibraryKey
  /** The URL segment under the library's base. */
  slug: string
  label: string
  /** The page title. */
  plural: string
  singular: string
}

/** Every sub-section, in sidebar order. Mirrors SECTIONS in qc/routers/sop_documents.py. */
export const SOP_SECTIONS: SopSectionInfo[] = [
  { key: 'sop', library: 'sop', slug: 'sop', label: 'SOP', plural: 'SOPs', singular: 'SOP' },
  { key: 'plan', library: 'sop', slug: 'plan', label: 'Plan', plural: 'Plans', singular: 'Plan' },
  { key: 'program', library: 'sop', slug: 'program', label: 'Program', plural: 'Programs', singular: 'Program' },
  {
    key: 'risk_assessment', library: 'sop', slug: 'risk-assessment',
    label: 'Risk Assessment', plural: 'Risk Assessments', singular: 'Risk Assessment',
  },
  {
    key: 'fg_specification', library: 'specification', slug: 'fg',
    label: 'FG Specification', plural: 'FG Specifications', singular: 'FG Specification',
  },
  {
    key: 'rm_specification', library: 'specification', slug: 'rm',
    label: 'RM Specification', plural: 'RM Specifications', singular: 'RM Specification',
  },
]

/** The sub-sections of one library, in sidebar order. */
export function librarySections(library: SopLibraryKey) {
  return SOP_SECTIONS.filter((s) => s.library === library)
}

export function sectionBySlug(slug: string, library: SopLibraryKey = 'sop') {
  return SOP_SECTIONS.find((s) => s.library === library && s.slug === slug) ?? null
}

export function sectionByKey(key: string) {
  return SOP_SECTIONS.find((s) => s.key === key) ?? null
}

/** The list page of a section, e.g. /specification/fg. */
export function sectionHref(section: SopSectionInfo) {
  return `${LIBRARIES[section.library].base}/${section.slug}`
}

export type SopFileType = 'pdf' | 'word' | 'excel'

/** Files the library accepts, by extension. Mirrors FILE_TYPES in qc/routers/sop_documents.py. */
export const SOP_FILE_TYPES: Record<string, SopFileType> = {
  '.pdf': 'pdf',
  '.doc': 'word',
  '.docx': 'word',
  '.xls': 'excel',
  '.xlsx': 'excel',
}

export const SOP_FILE_LABEL: Record<SopFileType, string> = { pdf: 'PDF', word: 'Word', excel: 'Excel' }

/** For the file picker's `accept`: the extensions plus their MIME types (some phones filter by type). */
export const SOP_FILE_ACCEPT = [
  ...Object.keys(SOP_FILE_TYPES),
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
].join(',')

/** "Plan.docx" → { type: 'word', ext: '.docx' }; null for a file the library does not take. */
export function sopFileTypeOf(fileName: string): { type: SopFileType; ext: string } | null {
  const ext = /\.[^.]+$/.exec(fileName.toLowerCase())?.[0] ?? ''
  const type = SOP_FILE_TYPES[ext]
  return type ? { type, ext } : null
}

export interface SopDocument {
  id: number
  section: SopSection
  subfolder: string | null
  doc_no: string | null
  sort_no: number | null
  title: string
  file_name: string
  /** What `view_url` serves: a PDF opens in the browser, Word / Excel download. */
  file_type: SopFileType
  file_size: number | null
  from_drive: boolean
  source_modified_at: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string | null
  updated_at: string | null
  view_url: string | null
}

export interface SopList {
  documents: SopDocument[]
  counts: Record<SopSection, number>
}

export interface SopFields {
  section: SopSection
  title: string
  doc_no: string
  subfolder: string
}

/** Editable text of a document. `html` is null when none has been written yet. */
export interface SopContent {
  id: number
  html: string | null
  updated_by: string | null
  updated_at: string | null
}

export class SopError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'SopError'
    this.status = status
  }
}

function buildUrl(prefix: string, path: string, params: Record<string, unknown> = {}): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value))
  })
  const qs = search.toString()
  return `${API_BASE_URL}${prefix}${path}${qs ? `?${qs}` : ''}`
}

function errorText(body: any): string {
  if (typeof body?.detail === 'string') return body.detail
  if (typeof body?.detail?.message === 'string') return body.detail.message
  if (typeof body?.message === 'string') return body.message
  return ''
}

async function send<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new SopError('Could not reach the server.', 0)
  }
  if (!response.ok) {
    let detail = ''
    try {
      detail = errorText(await response.json())
    } catch {
      /* non-JSON error body */
    }
    if (response.status === 401) throw new SopError('Your session has expired.', 401)
    if (response.status === 403) throw new SopError(detail || 'You do not have access to this.', 403)
    if (response.status === 413) throw new SopError('The file is too large to upload.', 413)
    throw new SopError(detail || `Request failed (${response.status}).`, response.status)
  }
  return (await response.json()) as T
}

function formOf(fields: Partial<SopFields>, file?: File | null): FormData {
  const form = new FormData()
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null) form.append(k, String(v))
  })
  if (file) form.append('file', file)
  return form
}

/**
 * The API client of one library. For the SOP library, `warehouse` picks the
 * plant's copy (the backend's default is W202); the Specification library
 * ignores it.
 */
export function docsApi(library: SopLibraryKey, warehouse?: SopWarehouse | null) {
  const prefix = LIBRARIES[library].apiPrefix
  const plant = LIBRARIES[library].perPlant ? warehouse ?? undefined : undefined
  return {
    list(company: string, section?: SopSection, search?: string): Promise<SopList> {
      return send(buildUrl(prefix, '', { company, warehouse: plant, section, search: search?.trim() || undefined }))
    },
    get(company: string, id: number): Promise<SopDocument> {
      return send(buildUrl(prefix, `/${id}`, { company, warehouse: plant }))
    },
    create(company: string, fields: SopFields, file: File): Promise<SopDocument> {
      return send(buildUrl(prefix, '', { company, warehouse: plant }), { method: 'POST', body: formOf(fields, file) })
    },
    /** Sends every field; a file only when the user picked a new one. */
    update(company: string, id: number, fields: SopFields, file?: File | null): Promise<SopDocument> {
      return send(buildUrl(prefix, `/${id}`, { company, warehouse: plant }), { method: 'PUT', body: formOf(fields, file) })
    },
    remove(company: string, id: number): Promise<{ deleted: number }> {
      return send(buildUrl(prefix, `/${id}`, { company, warehouse: plant }), { method: 'DELETE' })
    },
    getContent(company: string, id: number): Promise<SopContent> {
      return send(buildUrl(prefix, `/${id}/content`, { company, warehouse: plant }))
    },
    saveContent(company: string, id: number, html: string): Promise<SopContent> {
      return send(buildUrl(prefix, `/${id}/content`, { company, warehouse: plant }), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html }),
      })
    },
  }
}

/** The SOP library's client. */
export const sopApi = docsApi('sop')

export function formatSize(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
