'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, FlaskConical, Loader2, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'

import DashboardLayout from '@/components/layout/DashboardLayout'
import ModuleGuard from '@/components/ModuleGuard'
import DownloadButton from '@/components/npd/DownloadButton'
import IngredientGrid, { toGridRows } from '@/components/npd/IngredientGrid'
import TrialCard from '@/components/npd/TrialCard'
import { useFormulation } from '@/components/npd/useFormulation'
import PageHeader from '@/components/ui/PageHeader'
import { usePermissions } from '@/hooks/usePermissions'
import { BASE_PATH, MODULE_CODE, customerHref, finalisedFirst, formatDate, npdApi } from '@/lib/api/npdFormulations'

export default function FormulationPage() {
  return (
    <DashboardLayout>
      <ModuleGuard module={MODULE_CODE}>
        <FormulationView />
      </ModuleGuard>
    </DashboardLayout>
  )
}

function FormulationView() {
  const router = useRouter()
  const { formulation: f, setFormulation, error, company } = useFormulation()
  const { canEdit, canDelete } = usePermissions()
  const [deleting, setDeleting] = useState(false)
  /** The trial being finalised, or 'undo', while the request runs. */
  const [finalising, setFinalising] = useState('')

  if (error) {
    return (
      <div className="py-20 text-center text-ink-500">
        {error} <Link href={BASE_PATH} className="text-brand-600 underline">Go to NPD Formulations</Link>
      </div>
    )
  }
  if (!f) {
    return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-brand-500" size={32} /></div>
  }

  const listHref = customerHref(f.customer_name)

  const finalise = async (trial: string | null) => {
    setFinalising(trial ?? 'undo')
    try {
      setFormulation(await npdApi.finalise(company, f.id, trial))
      toast.success(trial ? `${trial} finalised` : 'Finalise removed')
    } catch (err: any) {
      toast.error(err?.message || 'Could not finalise the trial.')
    } finally {
      setFinalising('')
    }
  }

  const remove = async () => {
    if (!confirm(`Delete the formulation "${f.item_name}" for ${f.customer_name}? This cannot be undone.`)) return
    setDeleting(true)
    try {
      await npdApi.remove(company, f.id)
      toast.success('Formulation deleted')
      router.push(listHref)
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete the formulation.')
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={listHref} className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600">
        <ArrowLeft size={16} /> {f.customer_name}
      </Link>
      <PageHeader
        title={f.item_name}
        subtitle={f.customer_name}
        icon={FlaskConical}
        actions={
          <div className="flex gap-2">
            {canEdit(MODULE_CODE) && (
              <Link href={`${BASE_PATH}/${f.id}/edit`} className="btn-primary inline-flex items-center gap-2">
                <Pencil size={16} /> Edit
              </Link>
            )}
            {canDelete(MODULE_CODE) && (
              <button onClick={remove} disabled={deleting} className="btn-outline inline-flex items-center gap-2">
                {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete
              </button>
            )}
          </div>
        }
      />

      <div className="space-y-5">
        {finalisedFirst(f.trials).map((t) => (
          <TrialCard
            key={t.trial}
            name={t.trial}
            finalised={t.finalise === 1}
            actions={
              <>
                <DownloadButton formulation={f} trial={t} />
                {canEdit(MODULE_CODE) &&
                  (t.finalise ? (
                    <button type="button" onClick={() => finalise(null)} disabled={!!finalising} className="btn-outline">
                      Undo finalise
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => finalise(t.trial)}
                      disabled={!!finalising}
                      className="btn-primary inline-flex items-center gap-2"
                    >
                      {finalising === t.trial ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      Finalise
                    </button>
                  ))}
              </>
            }
          >
            <IngredientGrid label={`${t.trial} ingredients`} rows={toGridRows(t.ingredients)} />
          </TrialCard>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-500">Drag across cells and press Ctrl+C (⌘C on Mac) to copy them into Excel.</p>

      <div className="surface-card mt-5 p-4 sm:p-6">
        <h2 className="mb-2 text-base font-semibold text-ink-900 dark:text-white">Process Note</h2>
        <p className="whitespace-pre-wrap text-sm text-ink-700 dark:text-ink-200">{f.process_note || 'No process note.'}</p>
      </div>

      <p className="mt-3 text-xs text-ink-500">
        {[f.updated_at && `Updated ${formatDate(f.updated_at)}`, f.updated_by].filter(Boolean).join(' by ')}
      </p>
    </div>
  )
}
