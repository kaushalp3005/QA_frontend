'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import WasteDisposalView from '@/components/documentations/views/WasteDisposalView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['waste-disposal']}
      // Per-day sign-offs (when a record has them) are drawn as rows of the grid.
      hiddenFields={['checked_by_days', 'verified_by_days']}
      fieldLabels={{ grid: 'Daily disposal' }}
      renderJsonField={(key, _value, record) => (key === 'grid' ? <WasteDisposalView record={record} /> : null)}
    />
  )
}
