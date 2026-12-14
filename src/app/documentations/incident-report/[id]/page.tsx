'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import IncidentReportView from '@/components/documentations/views/IncidentReportView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['incident-report']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Incidents' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <IncidentReportView record={record} /> : null
      }
    />
  )
}
