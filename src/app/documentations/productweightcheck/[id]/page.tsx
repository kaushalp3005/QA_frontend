'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import ProductWeightCheckView from '@/components/documentations/views/ProductWeightCheckView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['productweightcheck']}
      fieldLabels={{ rows: 'Weight & sealing samples' }}
      // Dozens of samples × 9 columns, with the same two signatories on every
      // row — summarised and laid out by ProductWeightCheckView.
      renderJsonField={(key, _value, record) => (key === 'rows' ? <ProductWeightCheckView record={record} /> : null)}
    />
  )
}
