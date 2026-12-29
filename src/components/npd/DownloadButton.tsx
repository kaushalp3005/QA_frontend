'use client'

import { Download } from 'lucide-react'
import { toast } from 'react-hot-toast'

import { totalOf, type Formulation } from '@/lib/api/npdFormulations'
import { downloadXlsx } from '@/lib/maintenance/xlsx'

function downloadFormulation(f: Formulation) {
  downloadXlsx(
    {
      name: f.item_name,
      title: `${f.item_name} - ${f.customer_name}`,
      headers: ['Ingredient', 'Specification', 'Composition %'],
      rows: [
        ...f.ingredients.map((r) => [r.ingredient, r.specification, r.composition]),
        ['Total', null, totalOf(f.ingredients)],
      ],
      bordered: true,
      boldLastRow: true,
    },
    // Characters Windows does not allow in file names become spaces.
    `${`${f.item_name} - ${f.customer_name}`.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)}.xlsx`,
  )
}

/** Downloads the formulation as an Excel file. `iconOnly` is the small version for list rows. */
export default function DownloadButton({
  formulation,
  iconOnly = false,
}: {
  formulation: Formulation
  iconOnly?: boolean
}) {
  const download = () => {
    try {
      downloadFormulation(formulation)
      toast.success('Excel file downloaded')
    } catch {
      toast.error('Could not create the Excel file.')
    }
  }

  return iconOnly ? (
    <button
      type="button"
      onClick={download}
      className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-600"
      title="Download Excel"
      aria-label={`Download ${formulation.item_name}`}
    >
      <Download size={17} />
    </button>
  ) : (
    <button type="button" onClick={download} className="btn-outline inline-flex items-center gap-2">
      <Download size={16} /> Download
    </button>
  )
}
