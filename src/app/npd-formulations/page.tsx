'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Building2, FlaskConical, Loader2, Plus } from 'lucide-react'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import SearchBox from '@/components/npd/SearchBox'
import SkuList from '@/components/npd/SkuList'
import { useFormulations } from '@/components/npd/useFormulations'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { BASE_PATH, MODULE_CODE, customerHref, customerKey } from '@/lib/api/npdFormulations'

/**
 * NPD Formulations, two ways in:
 *   Customer wise  a tile per customer; each opens that customer's own page
 *   All SKU        every SKU (?view=all, so Back returns to it)
 */
export default function NpdFormulationsPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        {/* useSearchParams needs a Suspense boundary. */}
        <Suspense fallback={null}>
          <FormulationList />
        </Suspense>
      </ModuleGuard>
    </DashboardLayout>
  )
}

function chipClass(active: boolean) {
  return `rounded-full px-4 py-2 text-sm font-medium transition ${
    active
      ? 'bg-brand-500 text-white shadow-sm'
      : 'bg-white text-ink-600 hover:bg-cream-100 dark:bg-ink-800 dark:text-ink-200'
  }`
}

function Count({ n, active }: { n: number; active: boolean }) {
  return (
    <span className={`ml-2 rounded-full px-1.5 text-xs ${active ? 'bg-white/25' : 'bg-cream-100 dark:bg-ink-700'}`}>{n}</span>
  )
}

function FormulationList() {
  const router = useRouter()
  const all = useSearchParams().get('view') === 'all'
  const { canCreate } = usePermissions()
  const { items, loading, failed, load } = useFormulations()
  const [search, setSearch] = useState('')

  const customers = useMemo(() => {
    const map = new Map<string, { key: string; name: string; count: number }>()
    items.forEach((f) => {
      const key = customerKey(f.customer_name)
      const c = map.get(key)
      if (c) c.count += 1
      else map.set(key, { key, name: f.customer_name, count: 1 })
    })
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [items])

  const q = search.trim().toLowerCase()
  const shownCustomers = customers.filter((c) => c.name.toLowerCase().includes(q))
  const shownItems = items.filter(
    (f) => f.item_name.toLowerCase().includes(q) || f.customer_name.toLowerCase().includes(q),
  )

  const go = (query: string) => {
    setSearch('')
    router.push(`${BASE_PATH}${query}`)
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="NPD Formulations"
        icon={FlaskConical}
        actions={
          canCreate(MODULE_CODE) ? (
            <Link
              href={`${BASE_PATH}/create`}
              className="btn-primary inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              <Plus size={16} /> New Formulation
            </Link>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" aria-pressed={!all} onClick={() => go('')} className={chipClass(!all)}>
          Customer wise <Count n={customers.length} active={!all} />
        </button>
        <button type="button" aria-pressed={all} onClick={() => go('?view=all')} className={chipClass(all)}>
          All SKU <Count n={items.length} active={all} />
        </button>
      </div>

      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder={all ? 'Search by item or customer' : 'Search customers'}
      />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-brand-500" size={32} /></div>
      ) : failed ? (
        <div className="surface-card py-16 text-center text-ink-500">
          {failed} <button type="button" onClick={load} className="text-brand-600 underline">Try again</button>
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card py-16 text-center text-ink-500">
          <FlaskConical className="mx-auto mb-3 text-ink-300" size={40} />
          No formulations yet.
        </div>
      ) : all ? (
        shownItems.length ? (
          <SkuList items={shownItems} showCustomer onDeleted={load} />
        ) : (
          <div className="surface-card py-16 text-center text-ink-500">No items match your search.</div>
        )
      ) : shownCustomers.length ? (
        <div className="grid grid-cols-2 gap-0.5 lg:grid-cols-3 xl:grid-cols-4">
          {shownCustomers.map((c) => (
            <Link
              key={c.key}
              href={customerHref(c.name)}
              title={c.name}
              className="surface-card flex min-h-[5rem] items-center gap-2.5 px-3 py-3 transition sm:min-h-[6.5rem] sm:gap-4 sm:px-5 sm:py-4 hover:border-brand-500 hover:shadow-lift"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 sm:h-12 sm:w-12 text-brand-600">
                <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 break-words text-sm font-semibold sm:text-base text-ink-900 dark:text-white">{c.name}</span>
                <span className="mt-0.5 block text-xs text-ink-500 sm:text-sm">{c.count} {c.count === 1 ? 'SKU' : 'SKUs'}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="surface-card py-16 text-center text-ink-500">No customers match your search.</div>
      )}
    </div>
  )
}
