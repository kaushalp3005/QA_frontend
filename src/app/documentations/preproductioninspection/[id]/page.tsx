'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import PreProductionInspectionView from '@/components/documentations/views/PreProductionInspectionView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['preproductioninspection']}
      fieldLabels={{ sections: 'Areas inspected' }}
      // `sections` is area → checkpoints (+ per-area sign-offs); the generic
      // table could only print each area's items as JSON.
      renderJsonField={(key, _value, record) =>
        key === 'sections' ? <PreProductionInspectionView record={record} /> : null
      }
    />
  )
}
