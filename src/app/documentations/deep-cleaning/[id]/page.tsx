'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import DeepCleaningView from '@/components/documentations/views/DeepCleaningView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['deep-cleaning']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Cleaning schedule' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <DeepCleaningView record={record} /> : null
      }
    />
  )
}
