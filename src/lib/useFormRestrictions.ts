'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { isFormShortcutsBlocked } from '@/lib/warehouseAccess'

/**
 * Pages where a documentation record is filled in: …/create, …/new, …/entry
 * and …/[id]/edit under /documentations or /training. List, view and print
 * pages are excluded, so their date filters keep working for everyone.
 */
const FORM_PAGE = /^\/(documentations|training)\/.+\/(create|new|entry|edit)\/?$/

export function isDocFormPage(pathname: string | null | undefined): boolean {
  return !!pathname && FORM_PAGE.test(pathname)
}

/**
 * True for accounts in NO_FORM_SHORTCUTS_EMAILS: hide Recreate / Duplicate and
 * Fill buttons. Read after mount — the email lives in localStorage, so reading
 * it during render would differ between the server and the browser.
 */
export function useFormShortcutsBlocked(): boolean {
  const [blocked, setBlocked] = useState(false)
  useEffect(() => setBlocked(isFormShortcutsBlocked()), [])
  return blocked
}

/** True when this account's dates are locked AND the current page is a form. */
export function useFormDatesLocked(): boolean {
  const blocked = useFormShortcutsBlocked()
  const pathname = usePathname()
  return blocked && isDocFormPage(pathname)
}
