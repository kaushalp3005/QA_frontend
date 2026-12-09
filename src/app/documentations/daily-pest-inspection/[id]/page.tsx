'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import DailyPestInspectionView from '@/components/forms/DailyPestInspectionView'
import { DOC_FORMS } from '@/config/doc-forms'

// Month and the sign-off names are shown in the summary panel, worked out from
// the daily rows, so the raw columns are left off the field list.
const HIDDEN = ['month', 'checked_by', 'verified_by'] as const

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['daily-pest-inspection']}
      hiddenFields={HIDDEN}
      fieldLabels={{ grid: 'Inspection record' }}
      renderJsonField={(key, _value, record) => (key === 'grid' ? <DailyPestInspectionView record={record} /> : null)}
    />
  )
}
