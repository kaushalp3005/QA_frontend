'use client'
import { HeartHandshake } from 'lucide-react'
import DocFormShell from '@/components/documentations/DocFormShell'
import DocCreateForm from '@/components/documentations/DocCreateForm'
import FsceForm from '@/components/documentations/food-safety-culture/FsceForm'

export default function Page() {
  return (
    <DocFormShell
      title="Food Safety Culture Evaluation"
      docNo="CFPLA.C1.P.04a"
      subtitle="Food Safety Culture Development Plan — objectives evaluation, one record per year"
      icon={HeartHandshake}
      backHref="/documentations/food-safety-culture-evaluation"
    >
      <DocCreateForm formType="food-safety-culture-evaluation" FormComponent={FsceForm} />
    </DocFormShell>
  )
}
