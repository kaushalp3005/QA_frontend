'use client'

import { useEffect, useRef, useState } from 'react'
import { FileUp, Loader2, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import {
  SOP_FILE_ACCEPT,
  formatSize,
  librarySections,
  sectionByKey,
  docsApi,
  sopFileTypeOf,
  sopWarehouseLabel,
  type SopDocument,
  type SopFields,
  type SopSection,
  type SopWarehouse,
} from '@/lib/api/sop'
import SopFileIcon from '@/components/sop/SopFileIcon'

interface Props {
  open: boolean
  company: string
  /** The SOP library's plant the document belongs to (ignored for specifications). */
  warehouse?: SopWarehouse | null
  /** The section a new document goes into; editing keeps the document's own. */
  section: SopSection
  /** Present when editing. */
  doc?: SopDocument | null
  /** Folder names already used in this section, offered as suggestions. */
  subfolders?: string[]
  onClose: () => void
  onSaved: (doc: SopDocument) => void
}

const MAX_BYTES = 25 * 1024 * 1024
const FILE_KINDS = 'PDF, Word or Excel file'

/** Add a document (file required) or edit one (file optional: picking one replaces it). */
export default function SopFormModal({ open, company, warehouse, section, doc, subfolders = [], onClose, onSaved }: Props) {
  const editing = Boolean(doc)
  const [fields, setFields] = useState<SopFields>({ section, title: '', doc_no: '', subfolder: '' })
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  // A document moves only between the sections of its own library (SOP or Specification).
  const library = sectionByKey(doc?.section ?? section)?.library ?? 'sop'
  const choices = librarySections(library)
  const isSpec = library === 'specification'

  useEffect(() => {
    if (!open) return
    setFields({
      section: doc?.section ?? section,
      title: doc?.title ?? '',
      doc_no: doc?.doc_no ?? '',
      subfolder: doc?.subfolder ?? '',
    })
    setFile(null)
    setSaving(false)
  }, [open, doc, section])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, saving, onClose])

  if (!open) return null

  const set = (k: keyof SopFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value }))

  const pickedType = file ? sopFileTypeOf(file.name) : null

  const pickFile = (f: File | undefined) => {
    if (!f) return
    const kind = sopFileTypeOf(f.name)
    if (!kind) {
      toast.error(`Choose a ${FILE_KINDS} (.pdf, .doc, .docx, .xls, .xlsx).`)
      return
    }
    if (f.size > MAX_BYTES) {
      toast.error('The file is larger than 25 MB.')
      return
    }
    setFile(f)
    // Fill the title from the file name when it is still empty.
    if (!fields.title.trim()) {
      setFields((cur) => ({ ...cur, title: f.name.slice(0, -kind.ext.length) }))
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fields.title.trim()) {
      toast.error('Enter a title.')
      return
    }
    if (!editing && !file) {
      toast.error('Choose the file to upload.')
      return
    }
    setSaving(true)
    try {
      const saved = editing
        ? await docsApi(library, warehouse).update(company, doc!.id, fields, file)
        : await docsApi(library, warehouse).create(company, fields, file!)
      toast.success(editing ? 'Document updated' : 'Document added')
      onSaved(saved)
    } catch (err: any) {
      toast.error(err?.message || 'Could not save the document.')
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4"
      onClick={() => !saving && onClose()}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="surface-card w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink-900 dark:text-white">
            {editing ? 'Edit document' : 'Add document'}
            {!isSpec && warehouse && <span className="ml-2 text-sm font-medium text-ink-500">— {sopWarehouseLabel(warehouse)}</span>}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-cream-100 hover:text-ink-700"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label-base">Section</label>
            <select className="input-base" value={fields.section} onChange={set('section')} disabled={saving}>
              {choices.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-base">Title *</label>
            <input
              className="input-base"
              value={fields.title}
              onChange={set('title')}
              placeholder={isSpec ? 'e.g. MRPL Trail Mix Specification' : 'e.g. Control of Documents'}
              maxLength={300}
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-base">Document No.</label>
              <input
                className="input-base"
                value={fields.doc_no}
                onChange={set('doc_no')}
                placeholder={isSpec ? 'optional, e.g. CFPLB.C3.F.37' : 'e.g. CFPLA.C3.SOP.23'}
                maxLength={64}
                disabled={saving}
              />
            </div>
            <div>
              <label className="label-base">Folder</label>
              <input
                className="input-base"
                value={fields.subfolder}
                onChange={set('subfolder')}
                placeholder={isSpec ? 'optional, e.g. DATES or OIL' : 'optional, e.g. LAB'}
                maxLength={100}
                list="sop-subfolders"
                disabled={saving}
              />
              <datalist id="sop-subfolders">
                {subfolders.map((s) => <option key={s} value={s} />)}
              </datalist>
            </div>
          </div>

          <div>
            <label className="label-base">{editing ? 'Replace file (optional)' : 'File *'}</label>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={saving}
              className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-cream-300 px-4 py-4 text-left hover:border-brand-400 hover:bg-cream-50 dark:border-ink-600"
            >
              {pickedType ? (
                <SopFileIcon type={pickedType.type} size={18} className="h-9 w-9" />
              ) : (
                <FileUp className="shrink-0 text-brand-500" size={22} />
              )}
              <span className="min-w-0 text-sm">
                {file ? (
                  <>
                    <span className="block truncate font-medium text-ink-800 dark:text-white">{file.name}</span>
                    <span className="text-ink-500">{formatSize(file.size)}</span>
                  </>
                ) : editing ? (
                  <>
                    <span className="block truncate text-ink-700 dark:text-ink-200">Current: {doc?.file_name}</span>
                    <span className="text-ink-500">Tap to choose a new {FILE_KINDS}</span>
                  </>
                ) : (
                  <span className="text-ink-600 dark:text-ink-300">
                    Tap to choose a {FILE_KINDS} (max 25 MB)
                  </span>
                )}
              </span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={SOP_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                pickFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary inline-flex items-center justify-center gap-2" disabled={saving}>
            {saving && <Loader2 size={16} className="animate-spin" />}
            {editing ? 'Save changes' : 'Add document'}
          </button>
        </div>
      </form>
    </div>
  )
}
