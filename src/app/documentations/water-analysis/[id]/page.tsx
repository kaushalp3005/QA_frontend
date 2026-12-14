'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import WaterAnalysisView from '@/components/documentations/views/WaterAnalysisView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['water-analysis']}
      fieldLabels={{ rows: 'Water samples' }}
      renderJsonField={(key, _value, record) => (key === 'rows' ? <WaterAnalysisView record={record} /> : null)}
    />
  )
}
