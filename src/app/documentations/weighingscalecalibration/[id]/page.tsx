'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import WeighingScaleCalibrationView from '@/components/documentations/views/WeighingScaleCalibrationView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['weighingscalecalibration']}
      fieldLabels={{ rows: 'Scales calibrated' }}
      renderJsonField={(key, value) => (key === 'rows' ? <WeighingScaleCalibrationView value={value} /> : null)}
    />
  )
}
