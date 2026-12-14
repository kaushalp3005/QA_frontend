'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import NewEquipmentClearanceView from '@/components/documentations/views/NewEquipmentClearanceView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['new-equipment-clearance']}
      fieldLabels={{ checklist: 'Clearance checklist' }}
      renderJsonField={(key, value) => (key === 'checklist' ? <NewEquipmentClearanceView value={value} /> : null)}
    />
  )
}
