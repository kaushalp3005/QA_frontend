'use client'

import { Download } from 'lucide-react'
import { toast } from 'react-hot-toast'

import { specificationShown } from '@/components/npd/SpecificationOption'
import { finalisedFirst, totalOf, trialLabel, type Formulation, type Trial } from '@/lib/api/npdFormulations'
import { downloadXlsx, type XlsxCell } from '@/lib/maintenance/xlsx'

function downloadFormulation(f: Formulation, trials: Trial[]) {
  // One trial is named in the title; several get a column of their own.
  const several = trials.length > 1
  const spec = specificationShown()
  const title = [f.item_name, f.customer_name, !several && trials[0] && trialLabel(trials[0])].filter(Boolean).join(' - ')
  const rows: XlsxCell[][] = []
  const boldRows: number[] = []
  for (const t of trials) {
    const lead = several ? [trialLabel(t)] : []
    t.ingredients.forEach((r) => rows.push([...lead, r.ingredient, ...(spec ? [r.specification] : []), r.composition]))
    boldRows.push(rows.length)
    rows.push([...lead, 'Total', ...(spec ? [null] : []), totalOf(t.ingredients)])
  }
  downloadXlsx(
    {
      name: f.item_name,
      title,
      headers: [...(several ? ['Trial'] : []), 'Ingredient', ...(spec ? ['Specification'] : []), 'Composition %'],
      rows,
      bordered: true,
      boldRows,
    },
    // Characters Windows does not allow in file names become spaces.
    `${title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)}.xlsx`,
  )
}

/** Downloads an Excel file of `trial`, or without it of every trial, the
 *  finalised one marked and on top. `iconOnly` is the small version for list rows. */
export default function DownloadButton({
  formulation,
  trial,
  iconOnly = false,
}: {
  formulation: Formulation
  trial?: Trial
  iconOnly?: boolean
}) {
  const download = () => {
    try {
      downloadFormulation(formulation, trial ? [trial] : finalisedFirst(formulation.trials))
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
