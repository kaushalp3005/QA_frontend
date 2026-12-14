'use client'

import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { markDraftIntent } from '@/lib/docDrafts'

/** A button that saves the record (Submit, Update Record, Save, …) — as StickyFormBar reads them. */
const ACTION_LABEL = /^(submit|save|update|saving|submitting|updating)\b/i
/** A form's own draft button: such a form saves drafts itself. */
const NATIVE_DRAFT_LABEL = /(save draft|submit partially|saving draft)/i

function labelOf(btn: HTMLButtonElement) {
  return (btn.textContent || '').replace(/\s+/g, ' ').trim()
}

interface Found {
  /** The form's own final save button. */
  target: HTMLButtonElement | null
  /** The form renders its own draft button. */
  native: boolean
}

function scan(root: HTMLElement): Found {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).filter(
    (b) => !b.closest('[data-sticky-form-bar]') && !b.hasAttribute('data-draft-save') && b.offsetParent !== null,
  )
  const native = buttons.some((b) => NATIVE_DRAFT_LABEL.test(labelOf(b)))
  const actions = buttons.filter((b) => ACTION_LABEL.test(labelOf(b)))
  return { target: actions[actions.length - 1] ?? null, native }
}

interface Props {
  /** The element holding the form. */
  rootRef: RefObject<HTMLElement | null>
  /** Told whether the form has its own draft button (then this one stays hidden). */
  onNative?: (native: boolean) => void
}

/**
 * "Save Draft" placed beside the form's own submit button. Clicking it marks a
 * draft intent (lib/docDrafts) and clicks the form's button, so the form runs
 * its own checks and builds its own payload; the page's save handler then
 * saves it with status 'draft'. Hidden for a form that has its own draft
 * button. The sticky bottom bar copies it along with the form's buttons.
 */
export default function DraftSaveButton({ rootRef, onNative }: Props) {
  const [found, setFound] = useState<Found>({ target: null, native: false })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = scan(root)
        setFound((prev) => (prev.target === next.target && prev.native === next.native ? prev : next))
        setBusy(!!next.target?.disabled)
      })
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'class', 'style'], characterData: true })
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [rootRef])

  useEffect(() => { onNative?.(found.native) }, [found.native, onNative])

  const group = found.target?.parentElement
  if (!found.target || found.native || !group) return null

  return createPortal(
    <button
      type="button"
      data-draft-save=""
      disabled={busy}
      onClick={() => {
        markDraftIntent()
        found.target?.click()
      }}
      className="btn-outline"
      title="Save what is filled so far. Anyone in the plant can Continue it later."
    >
      Save Draft
    </button>,
    group,
  )
}
