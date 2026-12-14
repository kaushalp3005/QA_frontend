'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import ChemicalPreparationView from '@/components/documentations/views/ChemicalPreparationView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['chemical-preparation']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Chemicals prepared' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <ChemicalPreparationView record={record} /> : null
      }
    />
  )
}
