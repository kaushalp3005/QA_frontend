/**
 * Jaipur's controlled-document numbers.
 *
 * Jaipur uses W202's forms and print layouts (lib/warehouseAccess.ts, JAIPUR).
 * The letter after "CFPL" names the plant (A = W202, B = A185), and Jaipur's
 * letter is C. So Jaipur's number is W202's with that A changed to C and the
 * rest kept as it is:
 *
 *   CFPLA.C4.F.47   -> CFPLC.C4.F.47       CFPLA.C1.P.04a -> CFPLC.C1.P.04a
 *   CFPL.A.C3.F.03a -> CFPL.C.C3.F.03a     (RCA/CAPA and Fishbone prints)
 *
 * Numbers with no plant letter (Lab Reports' CFPL.C5.F05) are the same at
 * every plant and stay as they are. The rule is the user's (2026-12-28).
 *
 * The W202 numbers are written into roughly a hundred pages and layouts, so
 * rather than change each one, JaipurDocNumbers (components/) rewrites every
 * W202 number on screen while Jaipur is selected and the page belongs to a
 * section Jaipur has its own copy of (JAIPUR_SECTIONS). Printing and PDF
 * downloads capture the page as shown, so they carry Jaipur's numbers too.
 * A185's numbers (CFPLB...) are never touched: Jaipur never shows A185 formats.
 */

import { JAIPUR, lockedWarehouse } from '@/lib/warehouseAccess'

/** Request header naming the plant; read by the backend's qc/core/plant.py. */
export const PLANT_HEADER = 'X-QC-Plant'

/**
 * The app sections Jaipur has its own data for. Everything else (MRM, Printing
 * Label, specifications...) is shared by all plants and keeps W202's numbers.
 * The SOP library is not listed: each plant has its own, picked by a switch on
 * the SOP page itself (lib/api/sop.ts, SOP_WAREHOUSES), and its document
 * numbers are shown as they were entered.
 */
export const JAIPUR_SECTIONS = [
  '/complaints',
  '/rca-capa',
  '/fishbone',
  '/documentations',
  '/lab-reports',
  '/vendor-coa',
  '/training',
] as const

/** W202's plant letter in a document number: CFPLA.… or CFPL.A.… */
const W202_PLANT_LETTER = /\b(CFPL\.?)A(?=\.[A-Za-z0-9])/g

/** `text` with every W202 document number in it changed to Jaipur's. Applying
 * it twice changes nothing, since CFPLC… no longer matches. */
export function jaipurDocNumbers(text: string): string {
  return text.replace(W202_PLANT_LETTER, '$1C')
}

export function isJaipurSection(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  return JAIPUR_SECTIONS.some((s) => pathname === s || pathname.startsWith(`${s}/`))
}

/**
 * True while Jaipur is the selected warehouse — the same answer as
 * getStoredWarehouse() (components/ui/WarehouseSelector.tsx), kept free of
 * React so the fetch interceptor can ask before any page has rendered. An
 * account pinned to one plant is always that plant, whatever localStorage says.
 */
export function jaipurSelected(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const locked = lockedWarehouse()
    if (locked) return locked === JAIPUR
    return localStorage.getItem('currentWarehouse') === JAIPUR
  } catch {
    return false
  }
}
