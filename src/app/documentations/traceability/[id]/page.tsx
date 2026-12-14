'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import TraceabilityView, { TRACEABILITY_PANEL_FIELDS } from '@/components/documentations/views/TraceabilityView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['traceability']}
      fieldLabels={{
        ingredients: 'Ingredients / raw materials',
        packing_materials: 'Packing materials',
        documents_review: 'Documents review checklist',
      }}
      renderJsonField={(key, value) =>
        TRACEABILITY_PANEL_FIELDS.includes(key) ? <TraceabilityView field={key} value={value} /> : null
      }
    />
  )
}
