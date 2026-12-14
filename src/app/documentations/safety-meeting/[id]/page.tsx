'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import SafetyMeetingView, { SAFETY_MEETING_PANEL_FIELDS } from '@/components/documentations/views/SafetyMeetingView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['safety-meeting']}
      fieldLabels={{ attendees: 'Attendees', topics: 'Topics discussed' }}
      // Topics are long, multi-line minutes; a centred table cell flattened them.
      renderJsonField={(key, _value, record) =>
        SAFETY_MEETING_PANEL_FIELDS.includes(key) ? <SafetyMeetingView field={key} record={record} /> : null
      }
    />
  )
}
