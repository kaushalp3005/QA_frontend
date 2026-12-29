'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, FlaskConical } from 'lucide-react'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import FormulationForm from '@/components/npd/FormulationForm'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { BASE_PATH, MODULE_CODE, customerHref } from '@/lib/api/npdFormulations'

/** ?customer=NAME (from that customer's page) fills in the customer, and Back returns there. */
export default function CreateFormulationPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        {/* useSearchParams needs a Suspense boundary. */}
        <Suspense fallback={null}>
          <CreateFormulation />
        </Suspense>
      </ModuleGuard>
    </DashboardLayout>
  )
}

function CreateFormulation() {
  const customer = useSearchParams().get('customer') ?? ''
  const { canCreate } = usePermissions()
  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href={customer ? customerHref(customer) : BASE_PATH}
        className="btn-outline mb-4 inline-flex items-center gap-2"
      >
        <ArrowLeft size={16} /> Back
      </Link>
      <PageHeader title="Formulation" subtitle="NPD Formulations" icon={FlaskConical} />
      {canCreate(MODULE_CODE) ? (
        <FormulationForm customerName={customer} />
      ) : (
        <p className="py-16 text-center text-ink-500">Your account cannot add formulations.</p>
      )}
    </div>
  )
}
