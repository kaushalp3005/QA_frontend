'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import LineClearanceView from '@/components/documentations/views/LineClearanceView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['lineclearancerecord']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Changeovers' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <LineClearanceView record={record} /> : null
      }
    />
  )
}
