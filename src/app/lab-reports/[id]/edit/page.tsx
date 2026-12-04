'use client'

// Edit a saved COA. The create form does the work: it reads the record id from
// this route's [id] param and switches to edit mode (loads the COA, saves with PUT).
import COAForm from '../../create/page'

export default function LabReportEditPage() {
  return <COAForm />
}
