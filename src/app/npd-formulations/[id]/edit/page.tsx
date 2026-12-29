'use client'

import { FlaskConical, Loader2 } from 'lucide-react'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import FormulationForm from '@/components/npd/FormulationForm'
import { useFormulation } from '@/components/npd/useFormulation'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { MODULE_CODE } from '@/lib/api/npdFormulations'

export default function EditFormulationPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        <EditFormulation />
      </ModuleGuard>
    </DashboardLayout>
  )
}

function EditFormulation() {
  const { formulation, error } = useFormulation()
  const { canEdit } = usePermissions()
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Edit Formulation" subtitle={formulation?.item_name ?? 'NPD Formulations'} icon={FlaskConical} />
      {!canEdit(MODULE_CODE) ? (
        <p className="py-16 text-center text-ink-500">Your account cannot edit formulations.</p>
      ) : error ? (
        <p className="py-16 text-center text-ink-500">{error}</p>
      ) : formulation ? (
        <FormulationForm initial={formulation} />
      ) : (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-brand-500" size={32} /></div>
      )}
    </div>
  )
}
