'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import LuxMonitoringView from '@/components/documentations/views/LuxMonitoringView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['lux-monitoring']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Lux readings' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <LuxMonitoringView record={record} /> : null
      }
    />
  )
}
