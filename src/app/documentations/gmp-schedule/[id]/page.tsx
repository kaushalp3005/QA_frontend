'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import GmpScheduleView from '@/components/documentations/views/GmpScheduleView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['gmp-schedule']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Schedule' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <GmpScheduleView record={record} /> : null
      }
    />
  )
}
