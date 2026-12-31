'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'

import IngredientGrid, { blankRow, toGridRows, type GridRow } from '@/components/npd/IngredientGrid'
import { goldenSparkles } from '@/components/npd/goldenSparkles'
import TrialCard from '@/components/npd/TrialCard'
import { DraftBanner } from '@/components/training/FormShell'
import { draftTime, readDraft, useDraftAutosave } from '@/components/training/useFormDraft'
import { useCompany } from '@/contexts/CompanyContext'
import { getStoredUser } from '@/lib/api/auth'
import {
  BASE_PATH,
  customerKey,
  customerSuggestions,
  finalisedFirst,
  npdApi,
  totalOf,
  type Formulation,
} from '@/lib/api/npdFormulations'

/** Blank rows a new trial starts with. Rows left blank are not saved. */
const START_ROWS = 5

interface TrialDraft {
  name: string
  finalise: 0 | 1
  rows: GridRow[]
  /** The row just added with the button, for the grid to move to. */
  added: { id: number } | null
}

const newTrial = (n: number): TrialDraft => ({
  name: `Trial ${n}`,
  finalise: 0,
  rows: Array.from({ length: START_ROWS }, (_, i) => blankRow(i + 1)),
  added: null,
})

const filledRows = (rows: GridRow[]) =>
  rows.filter((r) => r.ingredient.trim() || r.specification.trim() || r.composition.trim())

interface FormProps {
  initial?: Formulation
  customerName?: string
}

/** What is typed so far, kept in this browser until it is saved (useFormDraft.ts). */
interface FormDraft {
  /** The record's updated_at when editing began. A draft of an older version is not restored. */
  base: string | null
  customer: string
  item: string
  note: string
  trials: Omit<TrialDraft, 'added'>[]
}

/** Create (no `initial`) or edit a formulation. `customerName` fills in the customer of a new one. */
export default function FormulationForm(props: FormProps) {
  const [round, setRound] = useState(0) // a new round starts the form again, without the draft
  return <FormFields key={round} {...props} onRestart={() => setRound((n) => n + 1)} />
}

function FormFields({ initial, customerName = '', onRestart }: FormProps & { onRestart: () => void }) {
  const router = useRouter()
  const { currentCompany } = useCompany()

  const base = initial?.updated_at ?? null
  // Per user, as some computers are shared.
  const [draftKey] = useState(
    () => `npd-formulation-draft:${getStoredUser()?.email ?? ''}:${initial?.id ?? `new:${customerKey(customerName)}`}`,
  )
  const [restored] = useState(() => {
    const saved = readDraft<FormDraft>(draftKey)
    return saved && saved.base === base ? saved : null
  })

  const [customer, setCustomer] = useState(restored?.customer ?? initial?.customer_name ?? customerName)
  const [item, setItem] = useState(restored?.item ?? initial?.item_name ?? '')
  const [note, setNote] = useState(restored?.note ?? initial?.process_note ?? '')
  const [trials, setTrials] = useState<TrialDraft[]>(() =>
    restored
      ? restored.trials.map((t) => ({ ...t, added: null }))
      : initial
      ? initial.trials.map((t) => ({ name: t.trial, finalise: t.finalise, rows: toGridRows(t.ingredients), added: null }))
      : [newTrial(1)],
  )
  const [customers, setCustomers] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const typed: FormDraft = {
    base,
    customer,
    item,
    note,
    trials: trials.map(({ name, finalise, rows }) => ({ name, finalise, rows })),
  }
  const draft = useDraftAutosave(draftKey, typed, true, restored?._savedAt)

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

  const change = (name: string, patch: Partial<TrialDraft>) =>
    setTrials((ts) => ts.map((t) => (t.name === name ? { ...t, ...patch } : t)))

  const addRow = (t: TrialDraft) => {
    const id = Math.max(0, ...t.rows.map((r) => r.id)) + 1
    change(t.name, { rows: [...t.rows, blankRow(id)], added: { id } })
  }

  /** Numbered after the highest one, so a removed trial's name is not given to another. */
  const addTrial = () =>
    setTrials((ts) => [...ts, newTrial(Math.max(0, ...ts.map((t) => Number(/\d+$/.exec(t.name)?.[0]) || 0)) + 1)])

  const removeTrial = (t: TrialDraft) => {
    if (filledRows(t.rows).length && !confirm(`Remove ${t.name} and its ingredients?`)) return
    setTrials((ts) => ts.filter((x) => x.name !== t.name))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customer.trim()) return void toast.error('Enter the customer name.')
    if (!item.trim()) return void toast.error('Enter the item name.')

    const notFull: string[] = []
    for (const t of trials) {
      const filled = filledRows(t.rows)
      if (!filled.length) {
        return void toast.error(
          trials.length > 1 ? `Add at least one ingredient to ${t.name}, or remove it.` : 'Add at least one ingredient.',
        )
      }
      for (const r of filled) {
        if (!r.ingredient.trim()) {
          return void toast.error(`${t.name}: enter the ingredient name in row ${t.rows.indexOf(r) + 1}.`)
        }
        const pct = Number(r.composition)
        if (!r.composition.trim() || Number.isNaN(pct) || pct < 0 || pct > 100) {
          return void toast.error(`${t.name}: enter a composition from 0 to 100 for ${r.ingredient.trim()}.`)
        }
      }
      const total = totalOf(filled.map((r) => ({ composition: Number(r.composition) })))
      if (total !== 100) notFull.push(`${t.name} adds up to ${total}%`)
    }
    if (notFull.length && !confirm(`${notFull.join('\n')}\n\nThe composition should be 100%. Save anyway?`)) return

    const data = {
      customer_name: customer.trim(),
      item_name: item.trim(),
      trials: trials.map((t) => ({
        trial: t.name,
        finalise: t.finalise,
        ingredients: filledRows(t.rows).map((r) => ({
          ingredient: r.ingredient.trim(),
          specification: r.specification.trim(),
          composition: Number(r.composition),
        })),
      })),
      process_note: note.trim() || null,
    }
    setSaving(true)
    try {
      const saved = initial
        ? await npdApi.update(currentCompany, initial.id, data)
        : await npdApi.create(currentCompany, data)
      draft.forget()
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
      {restored && (
        <DraftBanner
          savedAt={draftTime(restored._savedAt)}
          onDiscard={() => {
            draft.forget()
            onRestart()
          }}
        />
      )}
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

      <div>
        <h2 className="text-base font-semibold text-ink-900 dark:text-white">Trials</h2>
        <p className="mb-3 mt-0.5 text-xs text-ink-500">
          The tables work like Excel: click a cell and type, or copy cells in Excel and paste them here.
        </p>
        <div className="space-y-5">
          {finalisedFirst(trials).map((t) => (
            <TrialCard
              key={t.name}
              name={t.name}
              finalised={t.finalise === 1}
              actions={
                trials.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTrial(t)}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-ink-500 hover:bg-danger-50 hover:text-danger-600"
                    aria-label={`Remove ${t.name}`}
                  >
                    <Trash2 size={16} /> Remove
                  </button>
                )
              }
            >
              <IngredientGrid
                label={`${t.name} ingredients`}
                rows={t.rows}
                onChange={(rows) => change(t.name, { rows })}
                disabled={saving}
                activateRow={t.added}
              />
              <button
                type="button"
                onClick={() => addRow(t)}
                disabled={saving}
                className="btn-outline mt-3 inline-flex items-center gap-2"
              >
                <Plus size={16} /> Add ingredient
              </button>
            </TrialCard>
          ))}
        </div>
        <button
          type="button"
          onClick={addTrial}
          disabled={saving}
          className="btn-outline mt-4 inline-flex w-full items-center justify-center gap-2"
        >
          <Plus size={16} /> Add trial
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

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {(draft.error || draft.savedAt) && (
          <p className={`text-xs sm:mr-auto ${draft.error ? 'text-danger-600' : 'text-ink-500'}`}>
            {draft.error ?? `Draft saved on this device · ${draftTime(draft.savedAt)}`}
          </p>
        )}
        <button
          type="button"
          className="btn-outline"
          onClick={() => {
            draft.forget()
            router.back()
          }}
          disabled={saving}
        >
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
