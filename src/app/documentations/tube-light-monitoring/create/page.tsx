'use client'
import DashboardLayout from '@/components/layout/DashboardLayout'
import DocBackButton from '@/components/documentations/DocBackButton'
import DocCreateForm from '@/components/documentations/DocCreateForm'
import DocWarehouseGate from '@/components/documentations/DocWarehouseGate'
import { TubeLightMonitoringForm } from '@/components/forms/TubeLightMonitoringForm'
import { DOC_FORMS } from '@/config/doc-forms'

const config = DOC_FORMS['tube-light-monitoring']

export default function Page() {
  return (
    <DocWarehouseGate warehouses={config.warehouses} label={config.label}>
      <DashboardLayout>
        <DocBackButton />
        <DocCreateForm formType="tube-light-monitoring" FormComponent={TubeLightMonitoringForm} />
      </DashboardLayout>
    </DocWarehouseGate>
  )
}
