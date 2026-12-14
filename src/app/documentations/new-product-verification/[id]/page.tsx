'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import NewProductVerificationView, { NPV_PANEL_SHOWN_FIELDS } from '@/components/documentations/views/NewProductVerificationView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['new-product-verification']}
      // One panel lays out every trial (ingredients, chemical analysis, sensory
      // panel) and pilot run. It is hosted on `sensory_rows` — the one jsonb
      // column every record has (older records have no `trials` list) — and the
      // flat Trial 1 / Pilot 1 mirror columns it already shows are hidden.
      hiddenFields={NPV_PANEL_SHOWN_FIELDS}
      fieldLabels={{ sensory_rows: 'Trials & pilot run' }}
      renderJsonField={(key, _value, record) =>
        key === 'sensory_rows' ? <NewProductVerificationView record={record} /> : null
      }
    />
  )
}
