'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  BookOpen,
  Search,
  FileText,
  Pin,
  PinOff,
} from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import WarehouseSelector, { getStoredWarehouse, type WarehouseCode } from '@/components/ui/WarehouseSelector'
import PageHeader from '@/components/ui/PageHeader'
import { DOCS, type DocItem } from '@/config/documentation-cards'

const CATEGORIES: Array<DocItem['category'] | 'All'> = ['All', 'CCP', 'QC', 'Hygiene', 'Maintenance', 'Safety', 'Records']

// Pinned cards are a per-person convenience, kept in this browser only and
// keyed by the signed-in email so two people sharing a PC keep separate pins.
// Stored as the card hrefs, in the order they were pinned.
function pinsKey(): string {
  let email = ''
  try {
    email =
      localStorage.getItem('user_email') ||
      JSON.parse(localStorage.getItem('user') || 'null')?.email ||
      ''
  } catch {
    /* no stored user — fall back to a shared key */
  }
  return `doc_pins:${email || 'anonymous'}`
}

function readPins(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(pinsKey()) || '[]')
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

function writePins(pins: string[]): void {
  try {
    localStorage.setItem(pinsKey(), JSON.stringify(pins))
  } catch {
    /* storage blocked — pins just won't survive a reload */
  }
}

export default function DocumentationsPage() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<DocItem['category'] | 'All'>('All')
  // null until mounted — the active plant is only knowable client-side. Plant-
  // specific cards stay hidden until it resolves, so one never flashes up at a
  // plant that has no such format.
  const [warehouse, setWarehouse] = useState<WarehouseCode | null>(null)
  const [pins, setPins] = useState<string[]>([])

  const togglePin = (href: string) => {
    setPins((prev) => {
      const next = prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]
      writePins(next)
      return next
    })
  }

  useEffect(() => {
    setPins(readPins())
    setWarehouse(getStoredWarehouse())
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.warehouse) setWarehouse(detail.warehouse)
    }
    window.addEventListener('warehouseChanged', handler)
    return () => window.removeEventListener('warehouseChanged', handler)
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return DOCS.filter((d) => {
      if (d.warehouses && (!warehouse || !d.warehouses.includes(warehouse))) return false
      if (activeCategory !== 'All' && d.category !== activeCategory) return false
      if (!q) return true
      return (
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      )
    })
  }, [search, activeCategory, warehouse])

  // Pinned cards keep pin order; everything else keeps the catalogue order.
  const pinnedDocs = useMemo(
    () =>
      pins
        .map((href) => filtered.find((d) => d.href === href))
        .filter((d): d is DocItem => Boolean(d)),
    [pins, filtered]
  )
  const otherDocs = useMemo(() => filtered.filter((d) => !pins.includes(d.href)), [pins, filtered])

  const toneClass = (tone?: DocItem['tone']) => {
    if (tone === 'warning') return 'bg-warning-500'
    if (tone === 'ink') return 'bg-ink-600'
    return 'bg-brand-500'
  }

  const renderCard = (doc: DocItem, i: number, pinned: boolean) => {
    const Icon = doc.icon
    return (
      <div
        key={doc.href}
        onClick={() => router.push(doc.href)}
        className={`group relative surface-card p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all cursor-pointer animate-fade-in-up ${
          pinned ? 'ring-1 ring-brand-200' : ''
        }`}
        style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            togglePin(doc.href)
          }}
          title={pinned ? 'Unpin' : 'Pin to top'}
          aria-label={pinned ? `Unpin ${doc.title}` : `Pin ${doc.title} to top`}
          aria-pressed={pinned}
          className={`absolute right-3 top-3 rounded-lg p-1.5 transition-colors ${
            pinned
              ? 'bg-brand-50 text-brand-600 hover:bg-brand-100'
              : 'text-ink-300 hover:bg-cream-200 hover:text-ink-500 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100'
          }`}
        >
          {pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
        </button>
        <div className="flex items-start gap-3">
          <div
            className={`shrink-0 w-11 h-11 rounded-xl ${toneClass(doc.tone)} text-white flex items-center justify-center shadow-soft`}
          >
            <Icon className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div className="flex-1 min-w-0 pr-7">
            <h2 className="text-sm font-bold text-ink-600 line-clamp-2">{doc.title}</h2>
            <p className="text-[11px] text-ink-400 font-medium mt-1 line-clamp-2">{doc.description}</p>
            <span className="inline-block mt-2 rounded-full text-[11px] font-semibold px-2.5 py-0.5 bg-brand-50 text-brand-600">
              {doc.category}
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        <PageHeader
          title="Documentations"
          subtitle="Quality, safety & compliance record registers"
          icon={BookOpen}
          actions={<WarehouseSelector />}
        />

        {/* Search + Filters */}
        <div className="surface-card p-4 mb-6 animate-fade-in">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents by title, description or category..."
                className="input-base pl-10 w-full"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-500 text-white shadow-soft'
                        : 'bg-cream-200 text-ink-500 hover:bg-cream-300'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Cards */}
        {filtered.length === 0 ? (
          <div className="surface-card p-12 flex flex-col items-center text-center animate-fade-in">
            <div className="bg-cream-200 w-16 h-16 rounded-full flex items-center justify-center mb-3">
              <FileText className="w-7 h-7 text-ink-300" />
            </div>
            <p className="text-sm font-semibold text-ink-500">No documents found</p>
            <p className="text-xs text-ink-400 mt-0.5">Try adjusting your search or category filter</p>
          </div>
        ) : (
          <div className="space-y-6">
            {pinnedDocs.length > 0 && (
              <section>
                <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-400">
                  <Pin className="h-3.5 w-3.5" /> Pinned
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pinnedDocs.map((doc, i) => renderCard(doc, i, true))}
                </div>
              </section>
            )}
            {otherDocs.length > 0 && (
              <section>
                {pinnedDocs.length > 0 && (
                  <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-ink-400">All documents</h2>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {otherDocs.map((doc, i) => renderCard(doc, i, false))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
