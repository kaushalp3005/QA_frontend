/**
 * SOP library — SOPs, Plans, Programs and Risk Assessments, kept as PDF, Word
 * or Excel files.
 *
 * Backed by /api/sop-documents on the QC backend (qc/routers/sop_documents.py).
 * The files live in S3 under sop_records/<section>/; every document comes back
 * with a short-lived `view_url` (about an hour): a PDF's opens it in the
 * browser, a Word or Excel file's downloads it (browsers cannot show those).
 * The editable text of each document is HTML stored next to its file
 * (getContent / saveContent); editing it does not change the file.
 *
 * Same origin as NEXT_PUBLIC_API_BASE_URL, so FetchInterceptor attaches the
 * token and handles the 401 refresh; nothing auth-related happens here.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'
const PREFIX = '/api/sop-documents'

export const MODULE_CODE = 'sop'

export type SopSection = 'sop' | 'plan' | 'program' | 'risk_assessment'

/** The four sub-sections, in sidebar order. `slug` is the URL segment. */
export const SOP_SECTIONS: { key: SopSection; slug: string; label: string; singular: string }[] = [
  { key: 'sop', slug: 'sop', label: 'SOP', singular: 'SOP' },
  { key: 'plan', slug: 'plan', label: 'Plan', singular: 'Plan' },
  { key: 'program', slug: 'program', label: 'Program', singular: 'Program' },
  { key: 'risk_assessment', slug: 'risk-assessment', label: 'Risk Assessment', singular: 'Risk Assessment' },
]

export function sectionBySlug(slug: string) {
  return SOP_SECTIONS.find((s) => s.slug === slug) ?? null
}

export function sectionByKey(key: string) {
  return SOP_SECTIONS.find((s) => s.key === key) ?? null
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

function buildUrl(path: string, params: Record<string, unknown> = {}): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value))
  })
  const qs = search.toString()
  return `${API_BASE_URL}${PREFIX}${path}${qs ? `?${qs}` : ''}`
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

export const sopApi = {
  list(company: string, section?: SopSection, search?: string): Promise<SopList> {
    return send(buildUrl('', { company, section, search: search?.trim() || undefined }))
  },
  get(company: string, id: number): Promise<SopDocument> {
    return send(buildUrl(`/${id}`, { company }))
  },
  create(company: string, fields: SopFields, file: File): Promise<SopDocument> {
    return send(buildUrl('', { company }), { method: 'POST', body: formOf(fields, file) })
  },
  /** Sends every field; a file only when the user picked a new one. */
  update(company: string, id: number, fields: SopFields, file?: File | null): Promise<SopDocument> {
    return send(buildUrl(`/${id}`, { company }), { method: 'PUT', body: formOf(fields, file) })
  },
  remove(company: string, id: number): Promise<{ deleted: number }> {
    return send(buildUrl(`/${id}`, { company }), { method: 'DELETE' })
  },
  getContent(company: string, id: number): Promise<SopContent> {
    return send(buildUrl(`/${id}/content`, { company }))
  },
  saveContent(company: string, id: number, html: string): Promise<SopContent> {
    return send(buildUrl(`/${id}/content`, { company }), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html }),
    })
  },
}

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
