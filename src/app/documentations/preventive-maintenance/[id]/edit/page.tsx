'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import { PreventiveMaintenanceSheetForm } from '@/components/forms/PreventiveMaintenanceSheetForm'

// The record is the Maintenance app's sheet (doc_preventive_maintenance.rows), so
// edit it in that shape — a partly filled draft opens with everything filled so far.
export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['preventive-maintenance']} FormComponent={PreventiveMaintenanceSheetForm} />
}
