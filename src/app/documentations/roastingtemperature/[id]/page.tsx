'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import RoastingTemperatureView from '@/components/documentations/views/RoastingTemperatureView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['roastingtemperature']}
      fieldLabels={{ entries: 'Roasting batches' }}
      renderJsonField={(key, _value, record) => (key === 'entries' ? <RoastingTemperatureView record={record} /> : null)}
    />
  )
}
