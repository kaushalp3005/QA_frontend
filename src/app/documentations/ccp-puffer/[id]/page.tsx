'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import DocWarehouseGate from '@/components/documentations/DocWarehouseGate'
import CcpPufferView from '@/components/documentations/views/CcpPufferView'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['ccp-puffer']

export default function Page() {
  return (
    <DocWarehouseGate warehouses={config.warehouses} label={config.label}>
      <DocViewPage
        config={config}
        fieldLabels={{ readings: 'Monitoring readings' }}
        // `readings` rows come back with their keys alphabetised; the panel puts
        // them in form order and flags temperatures outside the set limit.
        renderJsonField={(key, _value, record) =>
          key === 'readings' ? <CcpPufferView record={record} /> : null
        }
      />
    </DocWarehouseGate>
  )
}
