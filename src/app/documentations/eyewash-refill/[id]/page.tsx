'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import EyewashRefillView from '@/components/documentations/views/EyewashRefillView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['eyewash-refill']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ quarters: 'Refilling log' }}
      // `quarters` holds a day → ✓/✕ grid per month.
      renderJsonField={(key, _value, record) =>
        key === 'quarters' ? <EyewashRefillView record={record} /> : null
      }
    />
  )
}
