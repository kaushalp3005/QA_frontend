'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import FirstAidBoxView from '@/components/documentations/views/FirstAidBoxView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['first-aid-box']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Items issued' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <FirstAidBoxView record={record} /> : null
      }
    />
  )
}
