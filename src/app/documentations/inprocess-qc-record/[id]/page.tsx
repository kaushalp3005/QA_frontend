'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import InprocessQcRecordView from '@/components/documentations/views/InprocessQcRecordView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['inprocess-qc-record']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Checks' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <InprocessQcRecordView record={record} /> : null
      }
    />
  )
}
