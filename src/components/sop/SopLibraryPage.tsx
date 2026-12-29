'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Eye, FileEdit, FileText, FolderOpen, Loader2, Pencil, Plus, Search, Trash2, Warehouse, X } from 'lucide-react'
import { toast } from 'react-hot-toast'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import PageHeader from '@/components/ui/PageHeader'
import SopFileIcon from '@/components/sop/SopFileIcon'
import SopFormModal from '@/components/sop/SopFormModal'
import { useSopWarehouse } from '@/components/sop/useSopWarehouse'
import { useCompany } from '@/contexts/CompanyContext'
import { usePermissions } from '@/hooks/usePermissions'
import {
  LIBRARIES,
  MODULE_CODE,
  SOP_WAREHOUSES,
  formatDate,
  formatSize,
  librarySections,
  sectionByKey,
  sectionBySlug,
  sectionHref,
  docsApi,
  sopWarehouseLabel,
  withWarehouse,
  type SopDocument,
  type SopLibraryKey,
  type SopSection,
} from '@/lib/api/sop'

/** `plant` is the SOP library's selected plant; specifications are W202's for every plant. */
const SUBTITLE: Record<SopLibraryKey, (plant: string) => string> = {
  sop: (plant) => `${plant} quality system documents`,
  specification: () => 'W202 finished good and raw material specifications',
}

const SEARCH_HINT: Record<SopLibraryKey, string> = {
  sop: 'Search by title, document no. or folder, e.g. lab ph',
  specification: 'Search by product, document no. or folder, e.g. dates',
}

/**
 * The list page of one section of a document library: /sop/<section> for the
 * SOP library, /specification/<section> for the Specification library. Tabs
 * switch between the library's sections; a document opens at <base>/view.
 * The SOP library is kept per plant: a switch above the tabs picks W202, A185
 * or Jaipur (useSopWarehouse), and every link carries it.
 */
export default function SopLibraryPage({ library }: { library: SopLibraryKey }) {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        {/* useSearchParams (useSopWarehouse) needs a Suspense boundary. */}
        <Suspense fallback={null}>
          <SectionList library={library} />
        </Suspense>
      </ModuleGuard>
    </DashboardLayout>
  )
}

function SectionList({ library }: { library: SopLibraryKey }) {
  const params = useParams<{ section: string }>()
  const router = useRouter()
  const section = sectionBySlug(params.section, library)
  const lib = LIBRARIES[library]
  const tabs = librarySections(library)
  const { warehouse, setWarehouse, canSwitch, ready } = useSopWarehouse(library)
  const api = useMemo(() => docsApi(library, warehouse), [library, warehouse])
  const plantHref = (href: string) => withWarehouse(href, library, warehouse)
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
    if (!section || !currentCompany || !ready) return
    setLoading(true)
    try {
      const res = await api.list(currentCompany, section.key, query)
      setDocs(res.documents)
      setCounts(res.counts)
    } catch (err: any) {
      toast.error(err?.message || 'Could not load documents.')
    } finally {
      setLoading(false)
    }
  }, [api, section, currentCompany, query, ready])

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
        Unknown section. <Link href={plantHref(sectionHref(tabs[0]))} className="text-brand-600 underline">Go to {lib.noun}</Link>
      </div>
    )
  }

  const remove = async (doc: SopDocument) => {
    if (!confirm(`Delete "${doc.title}"? The file and its text are removed too. This cannot be undone.`)) return
    setDeleting(doc.id)
    try {
      await api.remove(currentCompany, doc.id)
      toast.success('Document deleted')
      load()
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete the document.')
    } finally {
      setDeleting(null)
    }
  }

  const viewHref = (doc: SopDocument) => plantHref(`${lib.base}/view?id=${doc.id}`)

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={section.plural}
        subtitle={SUBTITLE[library](warehouse ? sopWarehouseLabel(warehouse) : '')}
        icon={FolderOpen}
        badge={counts ? <span className="text-xs text-ink-500">{counts[section.key]} documents</span> : undefined}
        actions={
          canCreate(MODULE_CODE) && ready ? (
            <button
              onClick={() => setModal({ open: true, doc: null })}
              className="btn-primary inline-flex w-full sm:w-auto items-center justify-center gap-2"
            >
              <Plus size={16} /> Add {section.singular}
            </button>
          ) : undefined
        }
      />

      {/* Plant: each one has its own SOP library */}
      {lib.perPlant && warehouse && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">
            <Warehouse size={14} /> Warehouse
          </span>
          {canSwitch ? (
            <div className="inline-flex rounded-lg border border-cream-300 bg-white p-0.5 dark:border-ink-700 dark:bg-ink-800">
              {SOP_WAREHOUSES.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => w.value !== warehouse && setWarehouse(w.value)}
                  aria-pressed={w.value === warehouse}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    w.value === warehouse
                      ? 'bg-brand-500 text-white shadow-sm'
                      : 'text-ink-600 hover:bg-cream-100 dark:text-ink-200 dark:hover:bg-ink-700'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="rounded-md bg-cream-100 px-3 py-1.5 text-sm font-medium text-ink-700 dark:bg-ink-800 dark:text-ink-200">
              {sopWarehouseLabel(warehouse)}
            </span>
          )}
        </div>
      )}

      {/* Section tabs */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((s) => {
          const active = s.key === section.key
          return (
            <Link
              key={s.key}
              href={plantHref(sectionHref(s))}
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
          placeholder={SEARCH_HINT[library]}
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
          {query
            ? 'No documents match your search.'
            : `No ${section.label.toLowerCase()} documents yet${lib.perPlant && warehouse ? ` for ${sopWarehouseLabel(warehouse)}` : ''}.`}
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
                      <SopFileIcon type={doc.file_type} />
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
                            title="Edit details (title, number, folder, file)"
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
        warehouse={warehouse}
        section={section.key}
        doc={modal.doc}
        subfolders={subfolders}
        onClose={() => setModal({ open: false, doc: null })}
        onSaved={(saved) => {
          setModal({ open: false, doc: null })
          const target = sectionByKey(saved.section)
          if (target && target.key !== section.key) router.push(plantHref(sectionHref(target)))
          else load()
        }}
      />
    </div>
  )
}
