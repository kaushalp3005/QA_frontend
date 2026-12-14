'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import CcpRoastingBarView from '@/components/documentations/views/CcpRoastingBarView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['ccp-roasting-bar']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Roasting batches' }}
      // Each batch carries a nested start/middle/end monitoring list.
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <CcpRoastingBarView record={record} /> : null
      }
    />
  )
}
