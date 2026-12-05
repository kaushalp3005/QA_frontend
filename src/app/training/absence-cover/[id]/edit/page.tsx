'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import { AbsenceCoverForm } from '@/components/forms/AbsenceCoverForm'

export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['absence-cover']} FormComponent={AbsenceCoverForm} />
}
