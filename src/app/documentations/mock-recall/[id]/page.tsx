'use client'
import DocViewPage from '@/components/documentations/DocViewPage'
import DocumentsReviewView from '@/components/documentations/views/DocumentsReviewView'
import { DOC_FORMS } from '@/config/doc-forms'

export default function Page() {
  return (
    <DocViewPage
      config={DOC_FORMS['mock-recall']}
      fieldLabels={{
        notifications: 'Notifications',
        material_integration: 'Material integration',
        team_members: 'Recall team',
        documents_review: 'Documents review checklist',
      }}
      // documents_review carries Yes/No answers plus photo / PDF evidence URLs,
      // which the generic table could only print as JSON.
      renderJsonField={(key, value) => (key === 'documents_review' ? <DocumentsReviewView value={value} /> : null)}
    />
  )
}
