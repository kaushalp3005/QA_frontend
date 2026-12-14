'use client'

import DocumentsReviewView from './DocumentsReviewView'
import { DataTable, asArray, fmtDate, type Column } from './viewParts'

type Row = Record<string, any>

const INGREDIENT_COLS: Column<Row>[] = [
  { key: 'ingredient', label: 'Ingredient', className: 'min-w-[140px] font-medium' },
  { key: 'lot_no', label: 'Lot No' },
  { key: 'supplier', label: 'Supplier', className: 'min-w-[120px]' },
  { key: 'po_no', label: 'PO No.' },
  { key: 'received_qty', label: 'Received', align: 'right' },
  { key: 'issued_qty', label: 'Issued', align: 'right' },
  { key: 'date_of_issuance', label: 'Date of Issuance', render: (r) => fmtDate(r.date_of_issuance) || '—' },
]

const PACKING_COLS: Column<Row>[] = [
  { key: 'material', label: 'Material', className: 'min-w-[140px] font-medium' },
  { key: 'lot_no', label: 'Lot No' },
  { key: 'supplier', label: 'Supplier', className: 'min-w-[120px]' },
  { key: 'po_no', label: 'PO No.' },
  { key: 'issuance_date', label: 'Issuance Date', render: (r) => fmtDate(r.issuance_date) || '—' },
  { key: 'quality_approval_date', label: 'QA Date', render: (r) => fmtDate(r.quality_approval_date) || '—' },
  { key: 'inward_qty', label: 'Inward Qty', align: 'right' },
  { key: 'used_qty', label: 'Used Qty', align: 'right' },
]

/**
 * Panels for the Traceability Report's jsonb fields: the ingredient and
 * packing-material trace tables (7–8 columns, stacked cards on phones) and the
 * documents review checklist. Returns null for any other key.
 */
export default function TraceabilityView({ field, value }: { field: string; value: unknown }) {
  if (field === 'ingredients') return <DataTable rows={asArray(value)} columns={INGREDIENT_COLS} cards stickyFirst />
  if (field === 'packing_materials') return <DataTable rows={asArray(value)} columns={PACKING_COLS} cards stickyFirst />
  if (field === 'documents_review') return <DocumentsReviewView value={value} />
  return null
}

export const TRACEABILITY_PANEL_FIELDS = ['ingredients', 'packing_materials', 'documents_review']
