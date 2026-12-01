'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import FsceForm from '@/components/documentations/food-safety-culture/FsceForm'

export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['food-safety-culture-evaluation']} FormComponent={FsceForm} />
}
