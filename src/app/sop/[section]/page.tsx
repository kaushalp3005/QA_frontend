'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Eye, FileEdit, FileText, FolderOpen, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'react-hot-toast'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import PageHeader from '@/components/ui/PageHeader'
import SopFormModal from '@/components/sop/SopFormModal'
import { useCompany } from '@/contexts/CompanyContext'
import { usePermissions } from '@/hooks/usePermissions'
import {
  MODULE_CODE,
  SOP_SECTIONS,
  formatDate,
  formatSize,
  sectionBySlug,
  sopApi,
  type SopDocument,
  type SopSection,
} from '@/lib/api/sop'

export default function SopSectionPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        <SectionList />
      </ModuleGuard>
    </DashboardLayout>
  )
}

function SectionList() {
  const params = useParams<{ section: string }>()
  const router = useRouter()
  const section = sectionBySlug(params.section)
  const { currentCompany } = useCompany()
  const { canCreate, canEdit, canDelete } = usePermissions()

  const [docs, setDocs] = useState<SopDocument[]>([])
  const [counts, setCounts] = useState<Record<SopSection, number> | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<{ open: boolean; doc: SopDocument | null }>({ open: false, doc: null })
  const [deleting, setDeleting] = useState<number | null>(null)

  // Search runs 300 ms after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    if (!section || !currentCompany) return
    setLoading(true)
    try {
      const res = await sopApi.list(currentCompany, section.key, query)
      setDocs(res.documents)
      setCounts(res.counts)
    } catch (err: any) {
      toast.error(err?.message || 'Could not load documents.')
    } finally {
      setLoading(false)
    }
  }, [section, currentCompany, query])

  useEffect(() => {
    load()
  }, [load])

  // Documents grouped by their Drive folder (e.g. LAB, REVIEW SOP 2026); ungrouped first.
  const groups = useMemo(() => {
    const map = new Map<string, SopDocument[]>()
    docs.forEach((d) => {
      const k = d.subfolder || ''
      map.set(k, [...(map.get(k) || []), d])
    })
    return Array.from(map.entries()).sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
  }, [docs])

  const subfolders = useMemo(
    () => Array.from(new Set(docs.map((d) => d.subfolder).filter(Boolean) as string[])).sort(),
    [docs],
  )

  if (!section) {
    return (
      <div className="py-20 text-center text-ink-500">
        Unknown section. <Link href="/sop/sop" className="text-brand-600 underline">Go to SOPs</Link>
      </div>
    )
  }

  const remove = async (doc: SopDocument) => {
    if (!confirm(`Delete "${doc.title}"? The PDF and its text are removed too. This cannot be undone.`)) return
    setDeleting(doc.id)
    try {
      await sopApi.remove(currentCompany, doc.id)
      toast.success('Document deleted')
      load()
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete the document.')
    } finally {
      setDeleting(null)
    }
  }

  const viewHref = (doc: SopDocument) => `/sop/view?id=${doc.id}`

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={section.label === 'SOP' ? 'SOPs' : `${section.label}s`}
        subtitle="W202 quality system documents"
        icon={FolderOpen}
        badge={counts ? <span className="text-xs text-ink-500">{counts[section.key]} documents</span> : undefined}
        actions={
          canCreate(MODULE_CODE) ? (
            <button
              onClick={() => setModal({ open: true, doc: null })}
              className="btn-primary inline-flex w-full sm:w-auto items-center justify-center gap-2"
            >
              <Plus size={16} /> Add {section.singular}
            </button>
          ) : undefined
        }
      />

      {/* Section tabs */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {SOP_SECTIONS.map((s) => {
          const active = s.key === section.key
          return (
            <Link
              key={s.key}
              href={`/sop/${s.slug}`}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'bg-white text-ink-600 hover:bg-cream-100 dark:bg-ink-800 dark:text-ink-200'
              }`}
            >
              {s.label}
              {counts && (
                <span className={`ml-2 rounded-full px-1.5 text-xs ${active ? 'bg-white/25' : 'bg-cream-100 dark:bg-ink-700'}`}>
                  {counts[s.key]}
                </span>
              )}
            </Link>
          )
        })}
      </div>

      {/* Search */}
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={18} />
        <input
          className="input-base pl-10 pr-10"
          placeholder="Search by title, document no. or folder, e.g. lab ph"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-brand-500" size={32} />
        </div>
      ) : docs.length === 0 ? (
        <div className="surface-card py-16 text-center text-ink-500">
          <FileText className="mx-auto mb-3 text-ink-300" size={40} />
          {query ? 'No documents match your search.' : `No ${section.label.toLowerCase()} documents yet.`}
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(([folder, items]) => (
            <section key={folder || '_'}>
              {groups.length > 1 && (
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-500">
                  <FolderOpen size={15} /> {folder || 'Other'}
                  <span className="font-normal normal-case">({items.length})</span>
                </h3>
              )}
              <ul className="surface-card divide-y divide-cream-200 overflow-hidden dark:divide-ink-700">
                {items.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-3 px-4 py-3 hover:bg-cream-50 dark:hover:bg-ink-800/60">
                    <button
                      onClick={() => router.push(viewHref(doc))}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-50 text-danger-600 dark:bg-danger-500/10">
                        <FileText size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink-900 dark:text-white">{doc.title}</span>
                        <span className="block truncate text-xs text-ink-500">
                          {[doc.doc_no, formatSize(doc.file_size), doc.updated_at && `Updated ${formatDate(doc.updated_at)}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        href={viewHref(doc)}
                        className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-600"
                        title="View"
                      >
                        <Eye size={18} />
                      </Link>
                      {canEdit(MODULE_CODE) && (
                        <>
                          <Link
                            href={`${viewHref(doc)}&edit=1`}
                            className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-600"
                            title="Edit document"
                          >
                            <FileEdit size={17} />
                          </Link>
                          <button
                            onClick={() => setModal({ open: true, doc })}
                            className="rounded-lg p-2 text-ink-500 hover:bg-cream-100 hover:text-ink-800"
                            title="Edit details (title, number, folder, PDF)"
                          >
                            <Pencil size={17} />
                          </button>
                        </>
                      )}
                      {canDelete(MODULE_CODE) && (
                        <button
                          onClick={() => remove(doc)}
                          disabled={deleting === doc.id}
                          className="rounded-lg p-2 text-ink-500 hover:bg-danger-50 hover:text-danger-600"
                          title="Delete"
                        >
                          {deleting === doc.id ? <Loader2 size={17} className="animate-spin" /> : <Trash2 size={17} />}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <SopFormModal
        open={modal.open}
        company={currentCompany}
        section={section.key}
        doc={modal.doc}
        subfolders={subfolders}
        onClose={() => setModal({ open: false, doc: null })}
        onSaved={(saved) => {
          setModal({ open: false, doc: null })
          const target = SOP_SECTIONS.find((s) => s.key === saved.section)
          if (target && target.key !== section.key) router.push(`/sop/${target.slug}`)
          else load()
        }}
      />
    </div>
  )
}
