'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { isSuperAdmin } from '@/lib/constants/modules'
import { getUserEmail } from '@/lib/warehouseAccess'

/**
 * Form shortcuts are for SUPER ADMINS ONLY — qc_users.is_super_admin, read
 * through isSuperAdmin() in lib/constants/modules.ts (granted in Settings).
 *
 * Everyone else fills documentation and training forms entry by entry, as it
 * happens:
 *  - Dates / times: every date and time input on a form page is locked, and an
 *    empty one is recorded as the current date and time
 *    (DateLockScope, Time12Picker → useFormDatesLocked).
 *  - Recreate / Duplicate / Re-check: copying a past entry into a new one. The
 *    buttons are hidden, and a create link carrying ?duplicateFrom= / ?from=
 *    is refused (RecreateGuard).
 *  - Fill buttons: copying one value across a row, column, day or grid
 *    (ShortcutGate, RowFillButton → useFormShortcutsBlocked).
 *
 * One exception: SECTION_SHORTCUT_GRANTS lets named accounts use the
 * shortcuts of one section only (the printing team's label Recreate). A grant
 * never unlocks dates, and never reaches any other section.
 *
 * Super admins keep full access on every form (the user's decision,
 * 2026-12-14): they change dates and times, edit, and use Recreate and Fill,
 * on Metal Detector, X-ray, Product Weight Check and the CCP forms too.
 *
 * The backend enforces the date rule on edits: PUT /api/docs/... (and the
 * Metal Detector and X-ray edit endpoints) drop date/time changes unless the
 * account is a super admin (routers/documentations._can_edit_dates).
 */

/** 'pending' until the browser has read who is signed in. */
export type FormShortcutAccess = 'pending' | 'allowed' | 'denied'

/** A part of the app whose shortcuts can be granted on their own. */
export type ShortcutSection = 'printing-labels'

/**
 * Non-super-admin accounts allowed the shortcuts of particular sections — and
 * nothing more: no date changes, no shortcuts anywhere else.
 */
export const SECTION_SHORTCUT_GRANTS: Record<string, readonly ShortcutSection[]> = {
  // Printing team: Recreate on the Batch Coding Register (printing labels).
  'printing@candorfoods.in': ['printing-labels'],
  'printinga185@candorfoods.in': ['printing-labels'],
}

/**
 * True when the signed-in account may use form shortcuts — a super admin
 * always; anyone else only inside a `section` granted to them.
 */
export function canUseFormShortcuts(section?: ShortcutSection): boolean {
  const email = getUserEmail()
  if (isSuperAdmin(email)) return true
  if (!section || !email) return false
  return SECTION_SHORTCUT_GRANTS[email.trim().toLowerCase()]?.includes(section) ?? false
}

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
 * Query parameters that open a form pre-filled from a saved entry:
 * `duplicateFrom` (the doc forms' Recreate / Duplicate) and `from` (IPQC Re-check).
 */
export const RECREATE_PARAMS = ['duplicateFrom', 'from'] as const

/**
 * Whether this account may use form shortcuts (in `section`, if given). Read
 * after mount — the email lives in localStorage, so reading it during render
 * would differ between the server and the browser — and again on every
 * navigation, because the root layout outlives sign-in and sign-out.
 */
export function useFormShortcutAccess(section?: ShortcutSection): FormShortcutAccess {
  const pathname = usePathname()
  const [access, setAccess] = useState<FormShortcutAccess>('pending')
  useEffect(() => {
    setAccess(canUseFormShortcuts(section) ? 'allowed' : 'denied')
  }, [pathname, section])
  return access
}

/**
 * True unless the account is confirmed allowed (a super admin, or granted
 * `section`): hide Recreate / Duplicate / Re-check and Fill controls. Hidden
 * while 'pending', so they never flash up for an account without them.
 */
export function useFormShortcutsBlocked(section?: ShortcutSection): boolean {
  return useFormShortcutAccess(section) !== 'allowed'
}

/**
 * True on a form page for an account confirmed NOT to be a super admin
 * (section grants do not count: they never unlock dates). A super admin's
 * dates are never locked.
 * Never while 'pending': locking stamps "now" into empty inputs, which cannot
 * be undone for a super admin once it has happened.
 */
export function useFormDatesLocked(): boolean {
  const access = useFormShortcutAccess()
  const pathname = usePathname()
  return access === 'denied' && isDocFormPage(pathname)
}

/**
 * True unless the signed-in account is confirmed a super admin, on any page
 * (locked while 'pending'). For pages that stamp "now" themselves and lock
 * their own date/time fields — Metal Detector's entry page and its records
 * list edit pop-up, the X-ray fill form — where nothing irreversible happens
 * while locked.
 */
export function useDatesLockedForUser(): boolean {
  return useFormShortcutAccess() !== 'allowed'
}

/**
 * EDITING a saved Documentation record is for SUPER ADMINS ONLY (the user's
 * decision, 2026-12-14), except on these forms (route slugs under
 * /documentations), which every QC user may still edit. Training and MRM pages
 * are not affected.
 *
 * Hidden from everyone else: the Edit buttons on list and view pages. An Edit
 * page opened by link is refused (DocEditGuard, root layout). The backend
 * enforces the same rule: PUT /api/docs/... answers 403
 * (routers/documentations._guard_edit), except for a record the account
 * created itself in the last few hours from a create form (Save Draft, then
 * Submit), which never goes through an Edit page.
 */
export const DOC_EDIT_FOR_ALL: readonly string[] = [
  'metaldetector',
  'xray',
  'productweightcheck',
  'ccp-puffer',
  'ccp-roasting-bar',
]

/** True when the signed-in account may edit saved records of this Documentation form. */
export function canEditDocument(slug: string): boolean {
  return DOC_EDIT_FOR_ALL.includes(slug) || isSuperAdmin(getUserEmail())
}

/** /documentations/<slug>/<id>/edit, or /documentations/<slug>/edit (IPQC). */
const DOC_EDIT_PAGE = /^\/documentations\/([^/]+)\/(?:[^/]+\/)?edit\/?$/

/** The form's slug when `pathname` is a Documentation Edit page, else null. */
export function docEditPageSlug(pathname: string | null | undefined): string | null {
  return (pathname && DOC_EDIT_PAGE.exec(pathname)?.[1]) || null
}

/**
 * Whether this account may edit saved records of the Documentation form `slug`.
 * `null` means a page outside Documentation (Training, MRM): always allowed.
 * Read after mount, like useFormShortcutAccess.
 */
export function useDocEditAccess(slug: string | null): FormShortcutAccess {
  const pathname = usePathname()
  const [access, setAccess] = useState<FormShortcutAccess>(slug === null ? 'allowed' : 'pending')
  useEffect(() => {
    setAccess(slug === null || canEditDocument(slug) ? 'allowed' : 'denied')
  }, [pathname, slug])
  return access
}

/** True unless the account is confirmed allowed: hide Edit buttons (never flashed while 'pending'). */
export function useDocEditBlocked(slug: string | null): boolean {
  return useDocEditAccess(slug) !== 'allowed'
}
