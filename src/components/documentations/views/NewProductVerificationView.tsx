'use client'

import { DataTable, Empty, Fields, SubHeading, asArray, fmtDate, isBlank, text, type Column } from './viewParts'

type Row = Record<string, any>

/*
 * New Product Verification: the record's trials (each with its own ingredients
 * and sensory panel) and pilot runs. Trial 1 / Pilot 1 are also mirrored into
 * flat columns, and records filed before trials existed hold their one trial
 * there only — so a record without a `trials` list is read as that one trial,
 * the same way the print page does.
 */

const TRIAL_FIELDS: { key: string; label: string; date?: boolean }[] = [
  { key: 'verify_date', label: 'Date', date: true },
  { key: 'product_name', label: 'Product Name' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'trial_no', label: 'Trial No' },
  { key: 'batch_number', label: 'Batch Number' },
  { key: 'persons_present', label: 'Persons Present for Trial' },
  { key: 'baking_roasting_time_temp', label: 'Time & Temp for Baking/Roasting' },
  { key: 'ingredients_changed', label: 'Ingredients Changed/Replaced' },
  { key: 'flow_chart', label: 'Flow Chart/Line Used' },
  { key: 'equipment_added', label: 'Equipment Added' },
]

const CHEM_FIELDS: { key: string; label: string }[] = [
  { key: 'moisture_pct', label: 'Moisture %' },
  { key: 'fat_pct', label: 'Fat %' },
  { key: 'acid_value', label: 'Acid Value' },
  { key: 'peroxide_value', label: 'Peroxide Value' },
  { key: 'salt_pct', label: 'Salt %' },
  { key: 'ph', label: 'pH' },
]

const PILOT_FIELDS: { key: string; label: string }[] = [
  { key: 'lab_scale_trial_by', label: 'Lab Scale Trial Done By' },
  { key: 'pilot_qty_kg', label: 'Quantity for Pilot Run (kg)' },
  { key: 'pilot_batch_no', label: 'Batch Number' },
  { key: 'pilot_success', label: 'Pilot Scale Production Done Successfully?' },
  { key: 'pilot_persons', label: 'Persons Present for Pilot Run' },
  { key: 'packaging_material', label: 'Packaging Material Used' },
  { key: 'claims', label: 'Claims for the Product' },
  { key: 'regulatory', label: 'Regulatory Details' },
  { key: 'shelf_life', label: 'Shelf Life' },
  { key: 'storage_condition', label: 'Storage Condition' },
  { key: 'haccp_impact', label: 'Chances of Hampering Process/HACCP?' },
  { key: 'cross_contamination', label: 'Cross Contamination Risk?' },
]

/**
 * Flat columns this panel already shows (as Trial 1 / Pilot 1), for the page's
 * `hiddenFields`. Date, product and customer stay in the header grid.
 */
export const NPV_PANEL_SHOWN_FIELDS = [
  'trials',
  'pilots',
  'ingredients_used',
  ...TRIAL_FIELDS.map((f) => f.key).filter((k) => !['verify_date', 'product_name', 'customer_name'].includes(k)),
  ...CHEM_FIELDS.map((f) => f.key),
  ...PILOT_FIELDS.map((f) => f.key),
]

const INGREDIENT_COLS: Column<Row>[] = [
  { key: 'ingredient', label: 'Ingredient', className: 'min-w-[140px] font-medium' },
  { key: 'variety', label: 'Variety', hideIfEmpty: true },
  { key: 'vendor', label: 'Vendor', hideIfEmpty: true },
  { key: 'percentage', label: '%', align: 'right', hideIfEmpty: true },
  { key: 'specification', label: 'Specification / Preparation', hideIfEmpty: true },
  { key: 'protein', label: 'Protein', align: 'right', hideIfEmpty: true },
  { key: 'fiber', label: 'Fiber', align: 'right', hideIfEmpty: true },
  { key: 'sugar', label: 'Sugar', align: 'right', hideIfEmpty: true },
  { key: 'energy', label: 'Energy (kcal)', align: 'right', hideIfEmpty: true },
]

const SCORE_KEYS = ['taste', 'odor', 'appearance', 'mouthfeel'] as const

const score = (v: unknown) => {
  const n = Number(text(v))
  if (isBlank(v) || !Number.isFinite(n)) return <span className="text-gray-400">—</span>
  const cls = n >= 4 ? 'text-green-700' : n >= 3 ? 'text-gray-800' : 'text-red-700'
  return <span className={`font-semibold ${cls}`}>{n}</span>
}

const SENSORY_COLS: Column<Row>[] = [
  { key: 'panel_name', label: 'Panel', className: 'font-medium' },
  ...SCORE_KEYS.map(
    (k): Column<Row> => ({ key: k, label: `${k[0].toUpperCase()}${k.slice(1)} (0–5)`, align: 'center', render: (r) => score(r[k]) }),
  ),
]

/** `ingredients_used` is a jsonb list inside a trial but a JSON string in the flat column. */
function ingredientsOf(src: Row): Row[] {
  const v = src?.ingredients_used
  if (Array.isArray(v)) return v
  if (typeof v === 'string' && v.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(v)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

const hasAny = (r: Row) => Object.values(r ?? {}).some((v) => !isBlank(v) && !(typeof v === 'object'))

function TrialCard({ trial, title }: { trial: Row; title: string | null }) {
  const ingredients = ingredientsOf(trial).filter(hasAny)
  const sensory = asArray(trial?.sensory_rows).filter((r) => !isBlank(r?.panel_name) || SCORE_KEYS.some((k) => !isBlank(r?.[k])))
  const chemFilled = CHEM_FIELDS.some((f) => !isBlank(trial?.[f.key]))

  return (
    <section className="space-y-4 rounded-lg border border-gray-200 p-3 sm:p-4">
      {title && <SubHeading>{title}</SubHeading>}
      <Fields
        hideEmpty
        items={TRIAL_FIELDS.map((f) => ({ label: f.label, value: f.date ? fmtDate(trial?.[f.key]) : trial?.[f.key] }))}
      />

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Ingredients</h4>
        {ingredients.length ? <DataTable rows={ingredients} columns={INGREDIENT_COLS} cards /> : <Empty>No ingredients listed.</Empty>}
      </div>

      {chemFilled && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Chemical analysis</h4>
          <Fields cols={4} items={CHEM_FIELDS.map((f) => ({ label: f.label, value: trial?.[f.key] }))} />
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sensory evaluation</h4>
        {sensory.length ? <DataTable rows={sensory} columns={SENSORY_COLS} stickyFirst /> : <Empty>No sensory panel recorded.</Empty>}
      </div>
    </section>
  )
}

export default function NewProductVerificationView({ record }: { record: Row }) {
  const trials = Array.isArray(record?.trials) && record.trials.length ? record.trials : [record]
  const pilots = Array.isArray(record?.pilots) && record.pilots.length ? record.pilots : [record]
  const multiTrial = trials.length > 1
  const filledPilots = pilots.filter((p: Row) => PILOT_FIELDS.some((f) => !isBlank(p?.[f.key])))

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <SubHeading aside={multiTrial ? `${trials.length} trials` : undefined}>Trial information</SubHeading>
        {trials.map((t: Row, i: number) => (
          <TrialCard key={i} trial={t} title={multiTrial ? `Trial ${i + 1}${text(t?.trial_no) ? ` · No. ${text(t.trial_no)}` : ''}` : null} />
        ))}
      </div>

      <div className="space-y-3">
        <SubHeading aside={filledPilots.length > 1 ? `${filledPilots.length} pilot runs` : undefined}>Pilot run details</SubHeading>
        {filledPilots.length === 0 ? (
          <Empty>No pilot run recorded.</Empty>
        ) : (
          filledPilots.map((p: Row, i: number) => (
            <section key={i} className="space-y-3 rounded-lg border border-gray-200 p-3 sm:p-4">
              {filledPilots.length > 1 && <h4 className="text-sm font-semibold text-gray-900">Pilot {i + 1}</h4>}
              <Fields cols={2} hideEmpty items={PILOT_FIELDS.map((f) => ({ label: f.label, value: p?.[f.key] }))} />
            </section>
          ))
        )}
      </div>
    </div>
  )
}
