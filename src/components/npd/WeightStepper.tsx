import { ChevronDown, ChevronUp } from 'lucide-react'

/** The weight column's starting value and step, in grams. */
export const DEFAULT_WEIGHT = 100
const STEP = 50

/** Grams of an ingredient in `weight` grams of product: 13.2% of 200 g → 26.4. */
export function gramsIn(composition: number, weight: number): number {
  return Math.round(composition * weight) / 100
}

/** Header of the weight column: the product weight, 50 g up or down per click.
 *  For viewing only; the weight is never saved. */
export default function WeightStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const button = 'flex h-5 w-7 items-center justify-center text-ink-500 hover:bg-brand-50 hover:text-brand-600 disabled:opacity-30'
  return (
    <span className="inline-flex items-center overflow-hidden rounded-lg border border-cream-300 bg-white dark:border-ink-600">
      <span className="min-w-[68px] px-2 text-center font-semibold text-ink-900 dark:text-white" aria-live="polite">
        {value} g
      </span>
      <span className="flex flex-col divide-y divide-cream-300 border-l border-cream-300 dark:divide-ink-600 dark:border-ink-600">
        <button type="button" className={button} onClick={() => onChange(value + STEP)} aria-label="Increase weight by 50 g">
          <ChevronUp size={14} />
        </button>
        <button
          type="button"
          className={button}
          onClick={() => onChange(value - STEP)}
          disabled={value <= STEP}
          aria-label="Decrease weight by 50 g"
        >
          <ChevronDown size={14} />
        </button>
      </span>
    </span>
  )
}
