'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import FgChemicalAnalysisView from '@/components/documentations/views/FgChemicalAnalysisView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['fg-chemical-analysis']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ entries: 'Samples analysed' }}
      renderJsonField={(key, _value, record) =>
        key === 'entries' ? <FgChemicalAnalysisView record={record} /> : null
      }
    />
  )
}
