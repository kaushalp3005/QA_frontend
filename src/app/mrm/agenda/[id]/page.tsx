'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import MRMAgendaSheet from '@/components/forms/MRMAgendaSheet'
import { DOC_FORMS } from '@/config/doc-forms'

// These fields all appear inside the agenda sheet (laid out like the issued
// docx), so they are left off the plain field list above it.
const HIDDEN = [
  'meeting_date', 'time_from', 'time_to', 'location', 'chaired_by',
  'note_taker', 'must_attend', 'sent_to', 'sent_by',
] as const

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['mrm-agenda']}
      hiddenFields={HIDDEN}
      fieldLabels={{ agenda_items: 'MRM Agenda' }}
      renderJsonField={(key, _value, record) =>
        key === 'agenda_items' ? (
          <div className="overflow-x-auto rounded-lg border border-cream-200 bg-white p-4 text-black sm:p-6">
            <div className="min-w-[720px]">
              <MRMAgendaSheet record={record} />
            </div>
          </div>
        ) : null
      }
    />
  )
}
