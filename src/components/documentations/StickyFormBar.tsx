'use client'

import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'

/**
 * Bottom bar that stays on screen while a document form is scrolled, so Back
 * and Save / Update can be clicked from anywhere on a long form.
 *
 * Every form renders its own action buttons at the very bottom, with its own
 * validation and saving logic. Rather than touch each form, this bar finds
 * those buttons in the DOM and shows a copy of them: clicking a copy clicks
 * the real button, so all validation, "Saving…" states and disabled states
 * stay exactly as the form defines them.
 *
 * Once the form's own buttons scroll into view (the bottom of the form), the
 * copies are hidden, so the same Save / Submit never shows twice; Back stays.
 */

/** Label of a button that saves the record (Submit, Save Draft, Update Record, …). */
const ACTION_LABEL = /^(submit|save|update|saving|submitting|updating)\b/i

/** Set by an outer wrapper that already renders a bar, so inner ones skip theirs. */
const StickyBarContext = createContext(false)

interface MirroredButton {
  el: HTMLButtonElement
  label: string
  disabled: boolean
}

function labelOf(btn: HTMLButtonElement) {
  return (btn.textContent || '').replace(/\s+/g, ' ').trim()
}

/** The form's own save buttons: the last matching button and the matching buttons next to it. */
function findActionButtons(root: HTMLElement): HTMLButtonElement[] {
  const all = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).filter(
    (b) => !b.closest('[data-sticky-form-bar]') && b.offsetParent !== null && ACTION_LABEL.test(labelOf(b)),
  )
  const last = all[all.length - 1]
  if (!last) return []
  // Siblings in the same button group (e.g. "Save Draft" beside "Submit").
  const group = last.parentElement
  return all.filter((b) => b === last || b.parentElement === group)
}

interface Props {
  /** Called by the Back button. */
  onBack: () => void
  /** The area holding the form whose buttons are copied. */
  children: ReactNode
}

/**
 * Wrap a form page's content with this. Renders the children, then a sticky
 * bar with Back plus copies of the form's save buttons. Nested wrappers
 * (e.g. a page shell around a create form) show only one bar.
 */
export default function StickyFormBar({ onBack, children }: Props) {
  const nested = useContext(StickyBarContext)
  const rootRef = useRef<HTMLDivElement>(null)
  const [buttons, setButtons] = useState<MirroredButton[]>([])
  const [ownVisible, setOwnVisible] = useState(false)

  useEffect(() => {
    if (nested) return
    const root = rootRef.current
    if (!root) return
    let frame = 0
    const scan = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = findActionButtons(root).map((el) => ({ el, label: labelOf(el), disabled: el.disabled }))
        setButtons((prev) =>
          prev.length === next.length &&
          prev.every((p, i) => p.el === next[i].el && p.label === next[i].label && p.disabled === next[i].disabled)
            ? prev
            : next,
        )
      })
    }
    scan()
    const observer = new MutationObserver(scan)
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'class', 'style', 'hidden'] })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [nested])

  // Watch the form's own buttons: while any is on screen (above the bar, hence
  // the bottom margin), the bar does not repeat them.
  useEffect(() => {
    if (nested || !buttons.length || typeof IntersectionObserver === 'undefined') {
      setOwnVisible(false)
      return
    }
    const seen = new Map<Element, boolean>()
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target, e.isIntersecting))
        setOwnVisible(Array.from(seen.values()).some(Boolean))
      },
      { rootMargin: '0px 0px -90px 0px' },
    )
    buttons.forEach((b) => io.observe(b.el))
    return () => io.disconnect()
  }, [nested, buttons])

  if (nested) return <>{children}</>

  return (
    <StickyBarContext.Provider value={true}>
      <div ref={rootRef}>{children}</div>
      <div
        data-sticky-form-bar
        className="sticky bottom-0 z-20 mt-4 -mx-1 sm:mx-0 rounded-xl border border-cream-300 bg-white/95 backdrop-blur shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 print:hidden"
      >
        <button type="button" onClick={onBack} className="btn-secondary inline-flex items-center gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!ownVisible && buttons.map((b, i) => (
            <button
              key={i}
              type="button"
              disabled={b.disabled}
              onClick={() => b.el.click()}
              className={i === buttons.length - 1 ? 'btn-primary' : 'btn-secondary'}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </StickyBarContext.Provider>
  )
}
