'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import DocWarehouseGate from '@/components/documentations/DocWarehouseGate'
import TubeLightRecordView from '@/components/documentations/TubeLightRecordView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['tube-light-monitoring']

export default function Page() {
  return (
    <DocWarehouseGate warehouses={config.warehouses} label={config.label}>
      <DocViewPage
        config={config}
        // The rows panel already shows the per-week (or per-month) dates, sign-offs and notes.
        hiddenFields={['week_dates', 'week_signoffs', 'month_dates', 'month_signoffs', 'observations', 'corrective_action']}
        renderJsonField={(key, _value, record) =>
          key === 'rows' ? <TubeLightRecordView record={record} /> : null
        }
      />
    </DocWarehouseGate>
  )
}
