'use client'

import { useEffect } from 'react'

/**
 * Top-of-form notice on a draft's Continue page, plus a short-lived
 * "Draft saved" toast. Used by the pages that save records themselves;
 * DocEditWrapper renders the same for the shared Edit page.
 */
export function DraftBanner() {
  return (
    <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-ink-600">
      <span className="font-semibold">Draft — not submitted yet.</span> Fill in the rest, then use{' '}
      <strong>Save Draft</strong> to keep it open, or <strong>Submit Record</strong> to submit it as final. Once
      final, only an admin can change it.
    </div>
  )
}

export function DraftToast({ note, onDone }: { note: string; onDone: () => void }) {
  useEffect(() => {
    if (!note) return
    const t = setTimeout(onDone, 5000)
    return () => clearTimeout(t)
  }, [note, onDone])
  if (!note) return null
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-success-200 bg-success-50 px-4 py-2.5 text-sm font-medium text-success-700 shadow-lg animate-fade-in"
    >
      {note}
    </div>
  )
}
