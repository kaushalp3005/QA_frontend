'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import FlyCatcherView from '@/components/documentations/views/FlyCatcherView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['fly-catcher']

export default function Page() {
  return (
    <DocViewPage
      config={config}
      fieldLabels={{ rows: 'Fly catchers' }}
      renderJsonField={(key, _value, record) =>
        key === 'rows' ? <FlyCatcherView record={record} /> : null
      }
    />
  )
}
