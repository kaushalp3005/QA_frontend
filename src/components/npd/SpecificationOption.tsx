'use client'

import { useSyncExternalStore } from 'react'

const KEY = 'npd-show-specification'

/** Kept here too, for browsers that block storage. */
let shown = true
const listeners = new Set<() => void>()

/** Whether print and Excel include the Specification column; yes until unticked.
 *  One choice for all formulations, remembered in this browser. */
export function specificationShown(): boolean {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) shown = saved === '1'
  } catch {}
  return shown
}

function setSpecificationShown(show: boolean) {
  shown = show
  try {
    localStorage.setItem(KEY, show ? '1' : '0')
  } catch {}
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener) // changed in another tab
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const useSpecificationShown = () => useSyncExternalStore(subscribe, specificationShown, () => true)

/** Every one on the page shows the same choice. */
export function SpecificationCheckbox({
  className = 'text-sm text-ink-600 dark:text-ink-200',
}: {
  className?: string
}) {
  const checked = useSpecificationShown()
  return (
    <label
      className={`inline-flex cursor-pointer select-none items-center gap-2 ${className}`}
      title="Tick to include Specification in print and download"
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => setSpecificationShown(e.target.checked)}
        className="h-4 w-4 cursor-pointer accent-brand-600"
      />
      Specification
    </label>
  )
}
