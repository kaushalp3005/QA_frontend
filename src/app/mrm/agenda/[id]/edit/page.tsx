'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import { MRMAgendaForm } from '@/components/forms/MRMAgendaForm'

export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['mrm-agenda']} FormComponent={MRMAgendaForm} />
}
