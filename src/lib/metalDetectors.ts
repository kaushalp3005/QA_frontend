// Single source of truth for the metal-detector machines (CCP-2).
// Used by both the entry form and the edit modal so the two never drift.

import { formatPlant } from '@/lib/warehouseAccess'

export interface MetalDetectorOption {
  identificationNo: string
  srNo: string
  location: string
  sensitivityFE: string
  sensitivityNFE: string
  sensitivitySS: string
  mode: string
  /** Plant the detector belongs to. Omitted = A185 (default warehouse). */
  warehouse?: string
}

export const METAL_DETECTOR_OPTIONS: MetalDetectorOption[] = [
  { identificationNo: 'CCP 1',  srNo: '(MineBeaIntec-42110011)',  location: 'PFS Machine(FG Storage)', sensitivityFE: 'Fe-1.5 mm', sensitivityNFE: 'NFe-2 mm',   sensitivitySS: 'SS-2.5 mm', mode: 'Online' },
  { identificationNo: 'CCP 1A', srNo: '(MineBeaIntec-38470963)',  location: 'FFS Machine',             sensitivityFE: 'Fe-1.5 mm', sensitivityNFE: 'NFe-2 mm',   sensitivitySS: 'SS-2.5 mm', mode: 'Online' },
  { identificationNo: 'CCP 1B', srNo: '(Technofour-ARM 1386/18)', location: 'PFS Machine 2',           sensitivityFE: 'Fe-1.5 mm', sensitivityNFE: 'NFe-2 mm',   sensitivitySS: 'SS-2.5 mm', mode: 'Online' },
  { identificationNo: 'CCP 1C', srNo: '(Technofour-ARM 1517/18)', location: 'Section Two',             sensitivityFE: 'Fe-1.0mm',  sensitivityNFE: 'NFe-1.5mm',  sensitivitySS: 'SS-2mm',    mode: 'Offline' },
  { identificationNo: 'CCP 1D', srNo: '(Das-2021081027-AMD)',     location: 'Section One',             sensitivityFE: 'Fe-1.0mm',  sensitivityNFE: 'NFe-1.2mm',  sensitivitySS: 'SS-1.7mm',  mode: 'Offline' },
  { identificationNo: 'CCP 1E', srNo: '(Das-2025082322)',         location: 'Packing area',            sensitivityFE: 'Fe-2.0 mm', sensitivityNFE: 'NFe-2.5 mm', sensitivitySS: 'SS-3 mm',   mode: 'Offline' },
  { identificationNo: 'CCP-1',  srNo: '(Technofour-ARM 831-17)',  location: 'Upper Basement',          sensitivityFE: 'Fe-2mm',    sensitivityNFE: 'NFe-2.5mm',  sensitivitySS: 'SS-3mm',    mode: 'Offline', warehouse: 'W202' },
  { identificationNo: 'CCP-1A', srNo: '(Das-20211121140)',        location: 'First floor',             sensitivityFE: 'Fe-1.0mm',  sensitivityNFE: 'NFe-1.2mm',  sensitivitySS: 'SS-1.7mm',  mode: 'Offline', warehouse: 'W202' },
  { identificationNo: 'CCP-1B', srNo: '(Technofour-ARM 769-17)',  location: 'FFS machine',             sensitivityFE: 'Fe-1.5mm',  sensitivityNFE: 'NFe-2mm',    sensitivitySS: 'SS-2.5mm',  mode: 'Online',  warehouse: 'W202' },
  { identificationNo: 'CCP-1C', srNo: '(Technofour-ARM 2134-20)', location: 'first floor mezzanine',   sensitivityFE: 'Fe-1.5mm',  sensitivityNFE: 'NFe-2mm',    sensitivitySS: 'SS-2.5mm',  mode: 'Offline', warehouse: 'W202' },
]

/**
 * The printed layout of each W202 detector's own record (CFPLA.C2.F.24 /
 * 24a / 24b / 24c), as in the Word formats saved 18-12-2026
 * (docs/new24*.docx). Rev 02 (17-12-2026) added the stop-system check:
 * "Conveyor Stop Mechanism Functional" or, on CCP-1B, "System Interlock
 * Functional" — Yes / No per entry (stop_system_functional).
 *
 * CCP-1A's file still carries Issue 02 / Rev 01 and "Prepared By: FST" while
 * already having the new column; it is printed as its file says.
 * Entries dated before NEW_LAYOUT_FROM print on the format in force at the
 * time (OLD_W202_LAYOUT), without the stop-system column.
 *
 * A185 has the same check from the same date, on its own CFPLB.C2.F.18
 * header. No A185 Word format with the column exists yet, so its label
 * follows the W202 files: Online detectors (on a packing machine) say
 * "System Interlock", Offline ones "Conveyor Stop Mechanism".
 */
export interface MdDocLayout {
  docNo: string
  issueNo: string
  revisionDate: string
  revisionNo: string
  preparedBy: string
  /** Header of the Yes/No column; absent = the detector's format has no such check. */
  stopCheckLabel?: string
}

const REV_02 = { issueNo: '03', revisionDate: '17/12/2026', revisionNo: '02', preparedBy: 'Production Representative' }
const CONVEYOR_STOP = 'Conveyor Stop Mechanism Functional'
const SYSTEM_INTERLOCK = 'System Interlock Functional'

/** A185's metal detector record, without the stop-system column. */
const A185_LAYOUT: MdDocLayout = { docNo: 'CFPLB.C2.F.18', issueNo: '02', revisionDate: '01/10/2025', revisionNo: '01', preparedBy: 'FST' }
const A185_INTERLOCK: MdDocLayout = { ...A185_LAYOUT, stopCheckLabel: SYSTEM_INTERLOCK }
const A185_CONVEYOR: MdDocLayout = { ...A185_LAYOUT, stopCheckLabel: CONVEYOR_STOP }

export const MD_DOC_LAYOUTS: Record<string, MdDocLayout> = {
  'CCP-1': { docNo: 'CFPLA.C2.F.24', ...REV_02, stopCheckLabel: CONVEYOR_STOP },
  'CCP-1A': { docNo: 'CFPLA.C2.F.24a', issueNo: '02', revisionDate: '01/10/2025', revisionNo: '01', preparedBy: 'FST', stopCheckLabel: CONVEYOR_STOP },
  'CCP-1B': { docNo: 'CFPLA.C2.F.24b', ...REV_02, stopCheckLabel: SYSTEM_INTERLOCK },
  'CCP-1C': { docNo: 'CFPLA.C2.F.24c', ...REV_02, stopCheckLabel: CONVEYOR_STOP },
  // A185 (identification numbers written with a space)
  'CCP 1': A185_INTERLOCK,
  'CCP 1A': A185_INTERLOCK,
  'CCP 1B': A185_INTERLOCK,
  'CCP 1C': A185_CONVEYOR,
  'CCP 1D': A185_CONVEYOR,
  'CCP 1E': A185_CONVEYOR,
}

/** First entry date (YYYY-MM-DD) printed with the new formats: the W202 files' revision date. */
export const NEW_LAYOUT_FROM = '2026-12-17'

/** Every W202 detector's record before NEW_LAYOUT_FROM. */
const OLD_W202_LAYOUT: MdDocLayout = { docNo: 'CFPLA.C2.F.24', issueNo: '02', revisionDate: '01/10/2025', revisionNo: '01', preparedBy: 'FST' }

/**
 * The printed layout for a detector's identification number, as in force on
 * the entry's date (YYYY-MM-DD). Without a date, the current layout.
 */
export function mdDocLayout(identificationNo: string | null | undefined, entryDate?: string | null): MdDocLayout {
  const id = String(identificationNo ?? '').trim()
  const layout = MD_DOC_LAYOUTS[id]
  if (!layout) return A185_LAYOUT
  if (!entryDate || entryDate.slice(0, 10) >= NEW_LAYOUT_FROM) return layout
  return id.startsWith('CCP-') ? OLD_W202_LAYOUT : A185_LAYOUT
}

/** The stop-system check's label for this detector, or undefined when its format has none. */
export const stopCheckLabel = (identificationNo: string | null | undefined) => mdDocLayout(identificationNo).stopCheckLabel

/** Detectors available in the given warehouse (W202 → its own; anything else → A185 default). */
export function detectorsForWarehouse(warehouse: string): MetalDetectorOption[] {
  return METAL_DETECTOR_OPTIONS.filter(opt =>
    formatPlant(warehouse) === 'W202' ? opt.warehouse === 'W202' : !opt.warehouse
  )
}

/** Look up a detector by its identification number within a warehouse. */
export function findDetector(identificationNo: string, warehouse: string): MetalDetectorOption | undefined {
  return detectorsForWarehouse(warehouse).find(o => o.identificationNo === identificationNo)
}
