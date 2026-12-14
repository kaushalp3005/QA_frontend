'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import { GmpCapaView, GmpChecklistView } from '@/components/documentations/views/GmpGhpInspectionView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['gmp-ghp-inspection']}
      fieldLabels={{ checklist: 'Inspection checklist', capa: 'Corrective & preventive actions (CAPA)' }}
      renderJsonField={(key, _value, record) =>
        key === 'checklist' ? (
          <GmpChecklistView record={record} />
        ) : key === 'capa' ? (
          <GmpCapaView record={record} />
        ) : null
      }
    />
  )
}
