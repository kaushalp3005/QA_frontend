'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import PreventiveMaintenanceRecordView from '@/components/documentations/PreventiveMaintenanceRecordView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['preventive-maintenance']}
      fieldLabels={{ rows: 'Checklist' }}
      // `rows` is the whole sheet as the Maintenance app stores it (header +
      // items[]); the generic viewer would print it as raw JSON, so it gets the
      // checklist tables — including a draft Maintenance has only partly filled.
      renderJsonField={(key, value) =>
        key === 'rows' ? <PreventiveMaintenanceRecordView rows={value} /> : null
      }
    />
  )
}
