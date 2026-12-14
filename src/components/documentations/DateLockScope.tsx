'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useFormDatesLocked } from '@/lib/useFormRestrictions'

/**
 * Locks every date / time / month input on documentation form pages for
 * everyone but super admins, and for super admins too on the forms in
 * DOC_DATES_FIXED (lib/useFormRestrictions.ts). They never choose a
 * date: an empty one is recorded as the current date and time, and a filled
 * one cannot change.
 *
 * Mounted once in the root layout rather than in each of the ~95 form pages:
 * the forms render their date inputs in many different ways, and a new form
 * is covered without anyone remembering to opt it in. It works on the DOM:
 *  - each matching input is made read-only, and typing, the picker and change
 *    events on it are swallowed before React sees them;
 *  - "now" is written through the native value setter plus an `input` event —
 *    the way React's onChange is reached from outside — so the form's own
 *    state holds the value it saves.
 *
 * When "now" is written:
 *  - a standalone field (the record's date / time, one entry's date) is filled
 *    as soon as it appears — on load, or when a new entry is added;
 *  - a cell inside a table is filled when it is clicked. Grids hold one date
 *    per row per period (a week's deep clean, a month's check) and most are
 *    not done yet; filling them all on load would date undone work today.
 * A value outside the input's min/max is never written (e.g. an effectiveness
 * check that may only be dated 1–30 days after the training).
 *
 * Inputs marked `data-date-free` are left alone. They hold a date that is DATA
 * rather than when the entry was made — a medicine's expiry, a batch's
 * production date, a planned date, an end time — where "now" would be wrong.
 *
 * Time fields drawn as text (Time12Picker) are locked by that component itself.
 */
const LOCKED_TYPES = new Set(['date', 'time', 'datetime-local', 'month'])

const pad = (n: number) => String(n).padStart(2, '0')

function nowFor(type: string): string {
  const d = new Date()
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (type === 'time') return time
  if (type === 'datetime-local') return `${date}T${time}`
  if (type === 'month') return date.slice(0, 7)
  return date
}

/** min/max use the same zero-padded formats as the value, so strings compare. */
const withinRange = (el: HTMLInputElement, v: string) =>
  (!el.min || v >= el.min) && (!el.max || v <= el.max)

const isLocked = (t: EventTarget | null): t is HTMLInputElement =>
  t instanceof HTMLInputElement && t.dataset.dateLocked === 'true'

const STAMP_ON_CLICK_TITLE = 'Click to record the current date and time'
const LOCKED_TITLE = 'Recorded automatically — dates cannot be changed'

export default function DateLockScope({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const locked = useFormDatesLocked()

  useEffect(() => {
    const root = ref.current
    if (!locked || !root) return

    // Our own write dispatches an `input` event; that one must reach React.
    let writing = false
    // Auto-fill each standalone field once: a form that refuses it must not loop.
    const tried = new WeakSet<HTMLInputElement>()

    /** Write "now" into an empty input the way a user edit would. */
    const stamp = (el: HTMLInputElement) => {
      if (el.value || el.disabled) return
      const v = nowFor(el.type)
      if (!withinRange(el, v)) return
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      if (!set) return
      set.call(el, v)
      writing = true
      try {
        el.dispatchEvent(new Event('input', { bubbles: true }))
      } finally {
        writing = false
      }
      el.title = LOCKED_TITLE
    }

    const lockAll = () => {
      root.querySelectorAll('input').forEach((el) => {
        if (!LOCKED_TYPES.has(el.type)) return
        if (el.dataset.dateFree !== undefined) return
        const inGrid = !!el.closest('td')
        if (el.dataset.dateLocked !== 'true') {
          el.dataset.dateLocked = 'true'
          el.readOnly = true
          el.setAttribute('aria-readonly', 'true')
          el.style.cursor = inGrid ? 'pointer' : 'not-allowed'
          el.style.opacity = '0.75'
        }
        el.title = inGrid && !el.value ? STAMP_ON_CLICK_TITLE : LOCKED_TITLE
        if (inGrid || el.value || tried.has(el)) return
        tried.add(el)
        stamp(el)
      })
    }

    // A click (or Enter / Space) on a locked input never opens the picker; on
    // an empty grid cell it records "now" instead.
    const onPointer = (e: Event) => {
      if (!isLocked(e.target)) return
      e.preventDefault()
      if (e.type === 'click' && e.target.closest('td')) stamp(e.target)
    }
    const onKey = (e: KeyboardEvent) => {
      if (!isLocked(e.target) || e.key === 'Tab') return
      e.preventDefault()
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('td')) stamp(e.target)
    }
    const swallowChange = (e: Event) => {
      if (writing || !isLocked(e.target)) return
      e.stopPropagation()
      // Put back what React last rendered; it keeps the value attribute in sync.
      const el = e.target
      el.value = el.getAttribute('value') ?? ''
    }

    let frame = 0
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        lockAll()
      })
    }

    lockAll()
    const observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, subtree: true })
    root.addEventListener('mousedown', onPointer, true)
    root.addEventListener('click', onPointer, true)
    root.addEventListener('keydown', onKey, true)
    root.addEventListener('input', swallowChange, true)
    root.addEventListener('change', swallowChange, true)

    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      root.removeEventListener('mousedown', onPointer, true)
      root.removeEventListener('click', onPointer, true)
      root.removeEventListener('keydown', onKey, true)
      root.removeEventListener('input', swallowChange, true)
      root.removeEventListener('change', swallowChange, true)
    }
  }, [locked])

  return (
    <div ref={ref} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
