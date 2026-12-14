'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import ReworkRecyclingView from '@/components/documentations/views/ReworkRecyclingView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['rework-recycling']}
      fieldLabels={{ rows: 'Rework entries' }}
      renderJsonField={(key, _value, record) => (key === 'rows' ? <ReworkRecyclingView record={record} /> : null)}
    />
  )
}
