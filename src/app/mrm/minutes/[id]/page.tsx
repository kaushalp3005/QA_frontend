'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import MRMMinutesSheet from '@/components/forms/MRMMinutesSheet'
import { DOC_FORMS } from '@/config/doc-forms'

// These fields all appear inside the minutes sheet (laid out like the issued
// docx), so they are left off the plain field list above it.
const HIDDEN = [
  'meeting_date', 'sent_to', 'sent_by', 'outputs', 'accepted_by', 'accepted_date',
] as const

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['mrm-minutes']}
      hiddenFields={HIDDEN}
      fieldLabels={{ minutes_items: 'MRM Minutes' }}
      renderJsonField={(key, _value, record) =>
        key === 'minutes_items' ? (
          <div className="overflow-x-auto rounded-lg border border-cream-200 bg-white p-4 text-black sm:p-6">
            <div className="min-w-[960px]">
              <MRMMinutesSheet record={record} />
            </div>
          </div>
        ) : null
      }
    />
  )
}
