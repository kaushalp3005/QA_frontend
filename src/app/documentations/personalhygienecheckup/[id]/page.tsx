'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import PersonalHygieneView from '@/components/documentations/views/PersonalHygieneView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['personalhygienecheckup']}
      fieldLabels={{ rows: 'Employee checks' }}
      // `rows` is an employee × 10-check matrix; the generic table ran it as 13
      // unlabelled snake_case columns.
      renderJsonField={(key, _value, record) => (key === 'rows' ? <PersonalHygieneView record={record} /> : null)}
    />
  )
}
