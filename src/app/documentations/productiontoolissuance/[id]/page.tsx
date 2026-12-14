'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import ProductionToolIssuanceView from '@/components/documentations/views/ProductionToolIssuanceView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['productiontoolissuance']}
      fieldLabels={{ tool_matrix: 'Tools issued & received' }}
      renderJsonField={(key, _value, record) =>
        key === 'tool_matrix' ? <ProductionToolIssuanceView record={record} /> : null
      }
    />
  )
}
