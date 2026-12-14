'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import EquipmentCleaningView from '@/components/documentations/views/EquipmentCleaningView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['equipmentcleaningsanitation']}
      // The grid panel shows each floor's observations / corrective action next
      // to its own grid (and these combined columns when a record has no
      // per-floor notes), so they aren't repeated in the header block.
      hiddenFields={['observations', 'corrective_action']}
      fieldLabels={{ grid: 'Cleaning grid by floor' }}
      renderJsonField={(key, _value, record) =>
        key === 'grid' ? <EquipmentCleaningView record={record} /> : null
      }
    />
  )
}
