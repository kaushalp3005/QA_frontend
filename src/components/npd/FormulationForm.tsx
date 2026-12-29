'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'react-hot-toast'

import { goldenSparkles } from '@/components/npd/goldenSparkles'
import IngredientGrid, { blankRow, type GridRow } from '@/components/npd/IngredientGrid'
import { useCompany } from '@/contexts/CompanyContext'
import {
  BASE_PATH,
  customerKey,
  customerSuggestions,
  npdApi,
  totalOf,
  type Formulation,
} from '@/lib/api/npdFormulations'

/** Blank rows a new formulation starts with. Rows left blank are not saved. */
const START_ROWS = 5

/** Create (no `initial`) or edit a formulation. */
export default function FormulationForm({ initial }: { initial?: Formulation }) {
  const router = useRouter()
  const { currentCompany } = useCompany()

  const [customer, setCustomer] = useState(initial?.customer_name ?? '')
  const [item, setItem] = useState(initial?.item_name ?? '')
  const [note, setNote] = useState(initial?.process_note ?? '')
  const [rows, setRows] = useState<GridRow[]>(() =>
    initial
      ? initial.ingredients.map((r, i) => ({
          id: i + 1,
          ingredient: r.ingredient,
          specification: r.specification ?? '',
          composition: String(r.composition),
        }))
      : Array.from({ length: START_ROWS }, (_, i) => blankRow(i + 1)),
  )
  const [customers, setCustomers] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  // The row just added with the button, for the grid to move to.
  const [added, setAdded] = useState<{ id: number } | null>(null)

  useEffect(() => {
    if (!currentCompany) return
    // Suggestions only; the form works without them. Names already used here
    // come first, so an existing spelling wins over the customer master's.
    Promise.allSettled([npdApi.list(currentCompany), customerSuggestions()]).then(([used, master]) => {
      const names = [
        ...(used.status === 'fulfilled' ? used.value.map((f) => f.customer_name) : []),
        ...(master.status === 'fulfilled' ? master.value : []),
      ]
      const unique = new Map<string, string>()
      names.forEach((n) => !unique.has(customerKey(n)) && unique.set(customerKey(n), n))
      setCustomers(Array.from(unique.values()).sort((a, b) => a.localeCompare(b)))
    })
  }, [currentCompany])

  const total = useMemo(() => totalOf(rows.map((r) => ({ composition: Number(r.composition) || 0 }))), [rows])

  const addRow = () => {
    const id = Math.max(0, ...rows.map((r) => r.id)) + 1
    setRows([...rows, blankRow(id)])
    setAdded({ id })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customer.trim()) return void toast.error('Enter the customer name.')
    if (!item.trim()) return void toast.error('Enter the item name.')

    const filled = rows.filter((r) => r.ingredient.trim() || r.specification.trim() || r.composition.trim())
    if (!filled.length) return void toast.error('Add at least one ingredient.')
    for (const r of filled) {
      if (!r.ingredient.trim()) return void toast.error(`Enter the ingredient name in row ${rows.indexOf(r) + 1}.`)
      const pct = Number(r.composition)
      if (!r.composition.trim() || Number.isNaN(pct) || pct < 0 || pct > 100) {
        return void toast.error(`Enter a composition from 0 to 100 for ${r.ingredient.trim()}.`)
      }
    }
    if (total !== 100 && !confirm(`The composition adds up to ${total}%, not 100%. Save anyway?`)) return

    const data = {
      customer_name: customer.trim(),
      item_name: item.trim(),
      ingredients: filled.map((r) => ({
        ingredient: r.ingredient.trim(),
        specification: r.specification.trim(),
        composition: Number(r.composition),
      })),
      process_note: note.trim() || null,
    }
    setSaving(true)
    try {
      const saved = initial
        ? await npdApi.update(currentCompany, initial.id, data)
        : await npdApi.create(currentCompany, data)
      toast.success(initial ? 'Formulation updated' : 'Formulation saved')
      if (!initial) goldenSparkles()
      router.push(`${BASE_PATH}/${saved.id}`)
    } catch (err: any) {
      toast.error(err?.message || 'Could not save the formulation.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="surface-card grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
        <div>
          <label className="label-base" htmlFor="npd-customer">Customer Name *</label>
          <input
            id="npd-customer"
            className="input-base"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Choose or type a new customer"
            list="npd-customers"
            maxLength={255}
            autoComplete="off"
            disabled={saving}
          />
          <datalist id="npd-customers">
            {customers.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <label className="label-base" htmlFor="npd-item">Item Name *</label>
          <input
            id="npd-item"
            className="input-base"
            value={item}
            onChange={(e) => setItem(e.target.value)}
            placeholder="e.g. BBQ trail mix"
            maxLength={300}
            autoComplete="off"
            disabled={saving}
          />
        </div>
      </div>

      <div className="surface-card p-4 sm:p-6">
        <h2 className="text-base font-semibold text-ink-900 dark:text-white">Ingredients</h2>
        <p className="mb-3 mt-0.5 text-xs text-ink-500">
          Works like Excel: click a cell and type, or copy cells in Excel and paste them here.
        </p>
        <IngredientGrid rows={rows} onChange={setRows} disabled={saving} activateRow={added} />
        <button
          type="button"
          onClick={addRow}
          disabled={saving}
          className="btn-outline mt-3 inline-flex items-center gap-2"
        >
          <Plus size={16} /> Add ingredient
        </button>
      </div>

      <div className="surface-card p-4 sm:p-6">
        <label className="label-base" htmlFor="npd-note">Process Note</label>
        <textarea
          id="npd-note"
          className="input-base min-h-[110px]"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Process steps or remarks (optional)"
          maxLength={20000}
          disabled={saving}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-outline" onClick={() => router.back()} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn-primary inline-flex items-center justify-center gap-2" disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />}
          {initial ? 'Save changes' : 'Save formulation'}
        </button>
      </div>
    </form>
  )
}
