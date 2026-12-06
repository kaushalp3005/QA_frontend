'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import DocWarehouseGate from '@/components/documentations/DocWarehouseGate'
import { TubeLightMonitoringForm } from '@/components/forms/TubeLightMonitoringForm'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['tube-light-monitoring']

export default function Page() {
  return (
    <DocWarehouseGate warehouses={config.warehouses} label={config.label}>
      <DocEditWrapper config={config} FormComponent={TubeLightMonitoringForm} />
    </DocWarehouseGate>
  )
}
