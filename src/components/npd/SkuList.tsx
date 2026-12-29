'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, Pencil, Printer, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'

import DownloadButton from '@/components/npd/DownloadButton'
import { useCompany } from '@/contexts/CompanyContext'
import { usePermissions } from '@/hooks/usePermissions'
import { FinalisedBadge } from '@/components/npd/TrialCard'
import { BASE_PATH, MODULE_CODE, finalisedTrial, formatDate, npdApi, type Formulation } from '@/lib/api/npdFormulations'

/** Formulations as rows with view, download, print, edit and delete. */
export default function SkuList({
  items,
  showCustomer = false,
  onDeleted,
}: {
  items: Formulation[]
  showCustomer?: boolean
  onDeleted: () => Promise<void>
}) {
  const { currentCompany } = useCompany()
  const { canEdit, canDelete } = usePermissions()
  const [deleting, setDeleting] = useState<number | null>(null)

  const remove = async (f: Formulation) => {
    if (!confirm(`Delete the formulation "${f.item_name}" for ${f.customer_name}? This cannot be undone.`)) return
    setDeleting(f.id)
    try {
      await npdApi.remove(currentCompany, f.id)
      toast.success('Formulation deleted')
      await onDeleted()
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete the formulation.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <ul className="surface-card divide-y divide-cream-200 overflow-hidden dark:divide-ink-700">
      {items.map((f) => {
        const final = finalisedTrial(f)
        return (
          <li
            key={f.id}
            className={`flex items-center gap-3 px-4 py-3 hover:bg-cream-50 dark:hover:bg-ink-800/60 ${
              final ? 'rounded-2xl ring-2 ring-inset ring-success-500' : ''
            }`}
          >
            <Link href={`${BASE_PATH}/${f.id}`} className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium text-ink-900 dark:text-white">{f.item_name}</span>
                {final && <FinalisedBadge>{final.trial}</FinalisedBadge>}
              </span>
              <span className="block truncate text-xs text-ink-500">
                {[showCustomer && f.customer_name, `${f.trials.length} ${f.trials.length === 1 ? 'trial' : 'trials'}`, f.updated_at && `Updated ${formatDate(f.updated_at)}`]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-1">
              <DownloadButton formulation={f} iconOnly />
              <Link
                href={`${BASE_PATH}/${f.id}/print${showCustomer ? '?from=all' : ''}`}
                className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-600"
                title="Print"
                aria-label={`Print ${f.item_name}`}
              >
                <Printer size={17} />
              </Link>
              {canEdit(MODULE_CODE) && (
                <Link
                  href={`${BASE_PATH}/${f.id}/edit`}
                  className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-600"
                  title="Edit"
                >
                  <Pencil size={17} />
                </Link>
              )}
              {canDelete(MODULE_CODE) && (
                <button
                  type="button"
                  onClick={() => remove(f)}
                  disabled={deleting === f.id}
                  className="rounded-lg p-2 text-ink-500 hover:bg-danger-50 hover:text-danger-600"
                  title="Delete"
                >
                  {deleting === f.id ? <Loader2 size={17} className="animate-spin" /> : <Trash2 size={17} />}
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
