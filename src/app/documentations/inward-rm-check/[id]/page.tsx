'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import InwardRmCheckView from '@/components/documentations/views/InwardRmCheckView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['inward-rm-check']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ entries: 'Materials received' }}
      // Each entry carries a nested sensory-evaluation list.
      renderJsonField={(key, _value, record) =>
        key === 'entries' ? <InwardRmCheckView record={record} /> : null
      }
    />
  )
}
