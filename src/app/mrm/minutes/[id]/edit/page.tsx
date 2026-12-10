'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import { MRMMinutesForm } from '@/components/forms/MRMMinutesForm'

export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['mrm-minutes']} FormComponent={MRMMinutesForm} />
}
