'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Building2, Loader2, Plus } from 'lucide-react'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import SearchBox from '@/components/npd/SearchBox'
import SkuList from '@/components/npd/SkuList'
import { useFormulations } from '@/components/npd/useFormulations'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { BASE_PATH, MODULE_CODE, customerKey } from '@/lib/api/npdFormulations'

/** /npd-formulations/customer?name=…: every SKU of one customer. The name is a
 *  query parameter because customer names can contain "/". */
export default function CustomerFormulationsPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        {/* useSearchParams needs a Suspense boundary. */}
        <Suspense fallback={null}>
          <CustomerSkus />
        </Suspense>
      </ModuleGuard>
    </DashboardLayout>
  )
}

function CustomerSkus() {
  const name = useSearchParams().get('name') ?? ''
  const { items, loading, failed, load } = useFormulations()
  const { canCreate } = usePermissions()
  const [search, setSearch] = useState('')

  const skus = items.filter((f) => customerKey(f.customer_name) === customerKey(name))
  const q = search.trim().toLowerCase()
  const shown = skus.filter((f) => f.item_name.toLowerCase().includes(q))

  return (
    <div className="mx-auto max-w-6xl">
      <Link href={BASE_PATH} className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600">
        <ArrowLeft size={16} /> All customers
      </Link>
      <PageHeader
        title={name || 'Customer'}
        subtitle={loading || failed ? 'NPD Formulations' : `${skus.length} ${skus.length === 1 ? 'SKU' : 'SKUs'}`}
        icon={Building2}
        actions={
          name && canCreate(MODULE_CODE) ? (
            <Link
              href={`${BASE_PATH}/create?customer=${encodeURIComponent(name)}`}
              className="btn-primary inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              <Plus size={16} /> New Formulation
            </Link>
          ) : undefined
        }
      />
      <SearchBox value={search} onChange={setSearch} placeholder="Search items" />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-brand-500" size={32} /></div>
      ) : failed ? (
        <div className="surface-card py-16 text-center text-ink-500">
          {failed} <button type="button" onClick={load} className="text-brand-600 underline">Try again</button>
        </div>
      ) : shown.length ? (
        <SkuList items={shown} onDeleted={load} />
      ) : (
        <div className="surface-card py-16 text-center text-ink-500">
          {skus.length ? 'No items match your search.' : 'No formulations for this customer.'}
        </div>
      )}
    </div>
  )
}
