'use client'

import { useState } from 'react'
import { toast } from 'react-hot-toast'

import { SpecificationCheckbox } from '@/components/npd/SpecificationOption'
import WeightStepper, { DEFAULT_WEIGHT, gramsIn } from '@/components/npd/WeightStepper'
import SpreadsheetGrid, { type PastePlan, type SheetColumn } from '@/components/ui/SpreadsheetGrid'
import { totalOf, type IngredientRow } from '@/lib/api/npdFormulations'

export interface GridRow {
  id: number
  ingredient: string
  specification: string
  /** Kept as text, so whatever was typed or pasted stays visible until fixed. */
  composition: string
}

export const toGridRows = (ingredients: IngredientRow[]): GridRow[] =>
  ingredients.map((r, i) => ({
    id: i + 1,
    ingredient: r.ingredient,
    specification: r.specification ?? '',
    composition: String(r.composition),
  }))

export const blankRow = (id: number): GridRow => ({ id, ingredient: '', specification: '', composition: '' })

/** "13.2%" and " 13.2 " → "13.2". Anything that is not a number is left for the form to report. */
const cleanPercent = (v: string) => v.replace(/[%\s]/g, '')
const isPercent = (v: string) => /^\d*\.?\d+$|^\d+\.$/.test(cleanPercent(v))

const INGREDIENT = 0
const COMPOSITION = 1
const SPECIFICATION = 2

/**
 * Places a block copied from a formulation sheet:
 *  - a heading row ("… | New Composition %") is recognised by its composition
 *    column; it and any title above it are left out, and the rest go by name;
 *  - without a heading, the second column is the composition, unless it holds
 *    text (or is empty beside numbers): then it is ingredient, specification,
 *    composition, the order older sheets use;
 *  - a "Total" row is left out: the grid adds up its own.
 */
function planPaste(data: string[][], startCol: number): PastePlan | null {
  const width = Math.max(...data.map((r) => r.length))
  if (width < 2) return null

  const header = data.slice(0, 3).findIndex((r) => r.some((c) => /composition/i.test(c)) && !r.some(isPercent))
  let target: number[] | null = null
  let rows = data
  if (header >= 0) {
    rows = data.slice(header + 1)
    let named = false
    target = Array.from({ length: width }, (_, i) => {
      const h = data[header][i] ?? ''
      if (/composition/i.test(h)) return COMPOSITION
      if (/spec/i.test(h)) return SPECIFICATION
      if (named || !h.trim() || /weight|^\s*(#|s\.?\s*r?\.?\s*no\.?)\s*$/i.test(h)) return -1
      named = true
      return INGREDIENT
    })
  } else if (startCol === INGREDIENT) {
    const filled = (col: number) => data.map((r) => r[col] ?? '').filter((c) => c.trim())
    const second = filled(1)
    const specFirst = second.length ? !second.some(isPercent) : filled(2).some(isPercent)
    const order = specFirst ? [INGREDIENT, SPECIFICATION, COMPOSITION] : [INGREDIENT, COMPOSITION, SPECIFICATION]
    target = Array.from({ length: width }, (_, i) => order[i] ?? -1)
  }
  if (!target) return null

  const nameCol = target.indexOf(INGREDIENT)
  const kept = rows.filter((r) => !/^\s*total\s*:?\s*$/i.test(r[nameCol] ?? ''))
  return { data: kept, target, notice: kept.length < rows.length ? 'The Total row was left out.' : undefined }
}

/** The ingredients table as an Excel-style grid. Without `onChange` it can only
 *  be selected and copied. The weight column is calculated and never saved. */
export default function IngredientGrid({
  rows,
  label = 'Ingredients',
  onChange,
  disabled = false,
  activateRow,
}: {
  rows: GridRow[]
  label?: string
  onChange?: (rows: GridRow[]) => void
  disabled?: boolean
  activateRow?: { id: number } | null
}) {
  const [weight, setWeight] = useState(DEFAULT_WEIGHT)
  const editable = !!onChange
  const number = (r: GridRow) => Number(r.composition) || 0
  const total = totalOf(rows.map((r) => ({ composition: number(r) })))

  const columns: SheetColumn[] = [
    { key: 'ingredient', label: 'Ingredient', width: 230 },
    { key: 'composition', label: 'Composition %', width: 120, align: 'right', inputMode: 'decimal', suffix: editable ? undefined : '%' },
    {
      key: 'specification',
      label: 'Specification',
      width: 190,
      header: (
        // Neither a click nor the space bar on the checkbox is meant for the grid.
        <span onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <SpecificationCheckbox className="" />
        </span>
      ),
    },
    {
      key: 'weight',
      label: 'Weight',
      width: 130,
      align: 'right',
      readOnly: true,
      suffix: ' g',
      header: (
        // Using the arrows must not select the column.
        <span className="text-sm normal-case tracking-normal" onMouseDown={(e) => e.stopPropagation()}>
          <WeightStepper value={weight} onChange={setWeight} />
        </span>
      ),
    },
  ]

  return (
    <SpreadsheetGrid
      label={label}
      columns={columns}
      rows={rows.map((r) => ({ ...r, weight: number(r) ? String(gramsIn(number(r), weight)) : '' }))}
      makeRow={(id) => ({ ...blankRow(id), weight: '' })}
      onChange={(next) =>
        onChange?.(next.map(({ weight: _, ...r }) => ({ ...r, composition: cleanPercent(r.composition) })))
      }
      onRemoveRow={editable && !disabled ? (id) => onChange!(rows.filter((r) => r.id !== id)) : undefined}
      onNotice={(m) => toast(editable ? m : 'This page is view only. Click Edit to paste.')}
      planPaste={planPaste}
      readOnly={!editable || disabled}
      growOnEnter
      activateRow={activateRow}
      footer={
        <tr className="bg-cream-100 text-sm font-semibold text-ink-600">
          <td className="border border-cream-300" />
          <td className="border border-cream-300 px-2 py-2.5">Total</td>
          <td
            className={`border border-cream-300 px-2 py-2.5 text-right ${
              !editable ? '' : total === 100 ? 'text-success-600' : 'text-danger-600'
            }`}
          >
            {total}%
          </td>
          <td className="border border-cream-300" />
          <td className="border border-cream-300 px-2 py-2.5 text-right">{gramsIn(total, weight)} g</td>
          {editable && !disabled && <td className="border border-cream-300" />}
        </tr>
      }
    />
  )
}
