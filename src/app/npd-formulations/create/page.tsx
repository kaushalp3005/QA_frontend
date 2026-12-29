'use client'

import Link from 'next/link'
import { ArrowLeft, FlaskConical } from 'lucide-react'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import FormulationForm from '@/components/npd/FormulationForm'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { BASE_PATH, MODULE_CODE } from '@/lib/api/npdFormulations'

export default function CreateFormulationPage() {
  const { canCreate } = usePermissions()
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        <div className="mx-auto max-w-4xl">
          <Link href={BASE_PATH} className="btn-outline mb-4 inline-flex items-center gap-2">
            <ArrowLeft size={16} /> Back
          </Link>
          <PageHeader title="Formulation" subtitle="NPD Formulations" icon={FlaskConical} />
          {canCreate(MODULE_CODE) ? (
            <FormulationForm />
          ) : (
            <p className="py-16 text-center text-ink-500">Your account cannot add formulations.</p>
          )}
        </div>
      </ModuleGuard>
    </DashboardLayout>
  )
}
