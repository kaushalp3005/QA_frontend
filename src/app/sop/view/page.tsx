'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  FileEdit,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'react-hot-toast'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import SopFileIcon from '@/components/sop/SopFileIcon'
import SopFormModal from '@/components/sop/SopFormModal'
import { useSopWarehouse } from '@/components/sop/useSopWarehouse'
import { useCompany } from '@/contexts/CompanyContext'
import { usePermissions } from '@/hooks/usePermissions'
import {
  MODULE_CODE,
  LIBRARIES,
  SOP_FILE_LABEL,
  formatDate,
  formatSize,
  librarySections,
  sectionByKey,
  sectionHref,
  docsApi,
  sopWarehouseLabel,
  withWarehouse,
  type SopDocument,
} from '@/lib/api/sop'

// The editor is browser-only and fairly large: load it only on this page.
const SopEditor = dynamic(() => import('@/components/sop/SopEditor'), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-16">
      <Loader2 className="animate-spin text-brand-500" size={28} />
    </div>
  ),
})

/** 'file' is the uploaded original: a PDF is shown in the page, Word / Excel are downloaded. */
type Tab = 'document' | 'file'

/** Shown at /sop/view and /specification/view (the same page; the path only
 *  decides where "back" goes before the document has loaded). */
export default function SopViewPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        <Viewer />
      </ModuleGuard>
    </DashboardLayout>
  )
}

function Viewer() {
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname()
  // Ids are per library, so the path decides which library's document this is.
  const library = LIBRARIES[pathname?.startsWith('/specification') ? 'specification' : 'sop']
  // SOP ids are per plant: the link's ?warehouse= says whose document this is.
  const { warehouse, ready } = useSopWarehouse(library.key)
  const api = useMemo(() => docsApi(library.key, warehouse), [library.key, warehouse])
  const id = Number(params.get('id'))
  const wantsEdit = params.get('edit') === '1'
  const { currentCompany } = useCompany()
  const { canEdit, canDelete } = usePermissions()
  const mayEdit = canEdit(MODULE_CODE)

  const [doc, setDoc] = useState<SopDocument | null>(null)
  const [error, setError] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Editable text: undefined = loading, null = none written yet.
  const [content, setContent] = useState<string | null | undefined>(undefined)
  const [contentError, setContentError] = useState('')
  const [tab, setTab] = useState<Tab | null>(null)
  const [fileShown, setFileShown] = useState(false)
  const [editing, setEditing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editorKey, setEditorKey] = useState(0)
  const draft = useRef('')

  const load = useCallback(async () => {
    if (!id || !currentCompany || !ready) return
    try {
      setDoc(await api.get(currentCompany, id))
      setError('')
    } catch (err: any) {
      setError(err?.message || 'Could not load the document.')
    }
  }, [api, id, currentCompany, ready])

  const loadContent = useCallback(async () => {
    if (!id || !currentCompany || !ready) return
    setContentError('')
    try {
      const res = await api.getContent(currentCompany, id)
      setContent(res.html)
    } catch (err: any) {
      setContentError(err?.message || 'Could not load the document text.')
      setContent(null)
    }
  }, [api, id, currentCompany, ready])

  useEffect(() => {
    load()
    loadContent()
  }, [load, loadContent])

  // First tab: the text when there is some, otherwise the original file.
  useEffect(() => {
    if (tab !== null || content === undefined) return
    if (wantsEdit && mayEdit) {
      setTab('document')
      startEditing(content ?? '')
    } else {
      setTab(content ? 'document' : 'file')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, tab, wantsEdit, mayEdit])

  useEffect(() => {
    if (tab === 'file') setFileShown(true)
  }, [tab])

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  const section = doc ? sectionByKey(doc.section) : null
  const back = withWarehouse(
    section ? sectionHref(section) : sectionHref(librarySections(library.key)[0]),
    library.key,
    warehouse,
  )

  function startEditing(current: string) {
    draft.current = current
    setDirty(false)
    setEditing(true)
  }

  const cancelEditing = () => {
    if (dirty && !confirm('Discard your changes to this document?')) return
    setEditing(false)
    setDirty(false)
    setEditorKey((k) => k + 1) // remount with the saved text
  }

  const save = async () => {
    if (!doc) return
    setSaving(true)
    try {
      const res = await api.saveContent(currentCompany, doc.id, draft.current)
      setContent(res.html)
      setDoc((d) => (d ? { ...d, updated_at: res.updated_at, updated_by: res.updated_by } : d))
      setEditing(false)
      setDirty(false)
      setEditorKey((k) => k + 1)
      toast.success('Document saved')
    } catch (err: any) {
      toast.error(err?.message || 'Could not save the document.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!doc) return
    if (!confirm(`Delete "${doc.title}"? The file and its text are removed too. This cannot be undone.`)) return
    setDeleting(true)
    try {
      await api.remove(currentCompany, doc.id)
      toast.success('Document deleted')
      setDirty(false)
      router.push(back)
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete the document.')
      setDeleting(false)
    }
  }

  const switchTab = (next: Tab) => {
    if (next === tab) return
    if (editing && next !== 'document') {
      toast('Save or cancel your changes first.')
      return
    }
    setTab(next)
  }

  if (!id) return <p className="py-20 text-center text-ink-500">No document selected.</p>
  if (error) {
    return (
      <div className="py-20 text-center text-ink-500">
        {error} <Link href={back} className="text-brand-600 underline">Back to {library.noun}</Link>
      </div>
    )
  }
  if (!doc) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-brand-500" size={32} />
      </div>
    )
  }

  // A backend from before Word / Excel were accepted sends no file_type; it only stored PDFs.
  const fileType = doc.file_type ?? 'pdf'
  const isPdf = fileType === 'pdf'
  const fileLabel = SOP_FILE_LABEL[fileType]

  return (
    <div className="mx-auto flex max-w-6xl flex-col">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Link href={back} className="mt-1 rounded-lg p-2 text-ink-500 hover:bg-cream-100" title="Back">
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
              {library.perPlant && warehouse ? `${sopWarehouseLabel(warehouse)} · ` : ''}
              {section?.label}{doc.subfolder ? ` · ${doc.subfolder}` : ''}
            </p>
            <h1 className="text-lg sm:text-xl font-semibold text-ink-900 dark:text-white">{doc.title}</h1>
            <p className="text-xs text-ink-500">
              {[doc.doc_no, formatSize(doc.file_size), doc.updated_at && `Updated ${formatDate(doc.updated_at)}`,
                doc.updated_by && doc.updated_by !== 'drive-import' && `by ${doc.updated_by}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {mayEdit && (
            <button
              onClick={() => setDetailsOpen(true)}
              disabled={editing}
              className="btn-outline inline-flex items-center gap-2"
              title="Change the title, number, folder or file"
            >
              <Pencil size={16} /> Details
            </button>
          )}
          {canDelete(MODULE_CODE) && (
            <button
              onClick={remove}
              disabled={deleting || editing}
              className="btn-outline inline-flex items-center gap-2 text-danger-600 hover:bg-danger-50"
            >
              {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete
            </button>
          )}
        </div>
      </div>

      {/* Tabs + actions */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-xl bg-cream-100 p-1 dark:bg-ink-800">
          {(['document', 'file'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => switchTab(t)}
              className={`flex-1 rounded-lg px-4 py-1.5 text-sm font-medium transition sm:flex-none ${
                tab === t
                  ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-700 dark:text-white'
                  : 'text-ink-500 hover:text-ink-800 dark:text-ink-300'
              }`}
            >
              {t === 'document' ? 'Document' : `Original ${fileLabel}`}
            </button>
          ))}
        </div>

        {tab === 'document' && mayEdit && content !== undefined && !contentError && (
          <div className="flex gap-2">
            {editing ? (
              <>
                <button onClick={cancelEditing} disabled={saving} className="btn-outline inline-flex items-center gap-2">
                  <X size={16} /> Cancel
                </button>
                <button
                  onClick={save}
                  disabled={saving || !dirty}
                  className="btn-primary inline-flex items-center gap-2"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
                </button>
              </>
            ) : (
              content !== null && (
                <button onClick={() => startEditing(content)} className="btn-primary inline-flex items-center gap-2">
                  <FileEdit size={16} /> Edit document
                </button>
              )
            )}
          </div>
        )}
        {tab === 'file' && doc.view_url && (
          <div className="flex gap-2">
            {isPdf && (
              <a href={doc.view_url} target="_blank" rel="noreferrer" className="btn-outline inline-flex items-center gap-2">
                <ExternalLink size={16} /> Open
              </a>
            )}
            <a href={doc.view_url} download={doc.file_name} className="btn-outline inline-flex items-center gap-2">
              <Download size={16} /> Download
            </a>
          </div>
        )}
      </div>

      {/* Document text */}
      <div className={tab === 'document' ? '' : 'hidden'}>
        {content === undefined ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-brand-500" size={28} />
          </div>
        ) : contentError ? (
          <div className="surface-card py-14 text-center text-ink-500">
            {contentError}
            <button onClick={loadContent} className="ml-2 inline-flex items-center gap-1 text-brand-600 underline">
              <RotateCcw size={14} /> Try again
            </button>
          </div>
        ) : content === null && !editing ? (
          <div className="surface-card py-14 text-center text-ink-500">
            <FileText className="mx-auto mb-3 text-ink-300" size={40} />
            This document has no editable text yet.
            {mayEdit && (
              <div className="mt-4">
                <button onClick={() => startEditing('')} className="btn-primary inline-flex items-center gap-2">
                  <FileEdit size={16} /> Start writing
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {editing && (
              <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                You are editing the document text. Saving does not change the original {fileLabel} file.
              </p>
            )}
            <div className="rounded-xl border border-cream-200 bg-white p-4 sm:p-8 dark:border-ink-700">
              <SopEditor
                key={editorKey}
                html={editing ? draft.current : content ?? ''}
                editable={editing}
                onChange={(html) => {
                  draft.current = html
                  setDirty(true)
                }}
              />
            </div>
          </>
        )}
      </div>

      {/* Original file (mounted the first time its tab opens) */}
      {fileShown && (
        <div className={tab === 'file' ? '' : 'hidden'}>
          {!doc.view_url ? (
            <div className="surface-card py-16 text-center text-ink-500">
              <FileText className="mx-auto mb-3 text-ink-300" size={40} />
              The file could not be opened. Try again in a moment.
            </div>
          ) : isPdf ? (
            <>
              <iframe
                key={doc.view_url}
                src={`${doc.view_url}#view=FitH`}
                title={doc.title}
                className="h-[78vh] w-full rounded-xl border border-cream-200 bg-white dark:border-ink-700"
              />
              <p className="mt-2 text-center text-xs text-ink-400 sm:hidden">
                If the PDF does not show on your phone, tap Open.
              </p>
            </>
          ) : (
            // Browsers cannot display Word / Excel files: offer the download.
            <div className="surface-card flex flex-col items-center px-4 py-14 text-center">
              <SopFileIcon type={doc.file_type} size={28} className="mb-3 h-14 w-14 rounded-xl" />
              <p className="max-w-full truncate font-medium text-ink-800 dark:text-white">{doc.file_name}</p>
              <p className="mt-1 text-xs text-ink-500">
                {[`${fileLabel} file`, formatSize(doc.file_size)].filter(Boolean).join(' · ')}
              </p>
              <a
                href={doc.view_url}
                download={doc.file_name}
                className="btn-primary mt-5 inline-flex items-center gap-2"
              >
                <Download size={16} /> Download to open
              </a>
              <p className="mt-3 text-xs text-ink-400">
                {fileLabel} files cannot be shown in the browser. Open it in {fileLabel} after downloading.
              </p>
            </div>
          )}
        </div>
      )}

      <SopFormModal
        open={detailsOpen}
        company={currentCompany}
        warehouse={warehouse}
        section={doc.section}
        doc={doc}
        onClose={() => setDetailsOpen(false)}
        onSaved={(saved) => {
          setDetailsOpen(false)
          setDoc(saved)
        }}
      />
    </div>
  )
}
