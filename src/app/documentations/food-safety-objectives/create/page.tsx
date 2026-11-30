'use client'
import { Target } from 'lucide-react'
import DocFormShell from '@/components/documentations/DocFormShell'
import DocCreateForm from '@/components/documentations/DocCreateForm'
import FoodSafetyObjectivesForm from '@/components/documentations/food-safety-objectives/FoodSafetyObjectivesForm'

export default function Page() {
  return (
    <DocFormShell
      title="Food Safety Objectives"
      docNo="CFPLA.C1.F.11"
      subtitle="Safety, Authenticity, Legality and Quality Objectives — one record per year"
      icon={Target}
      backHref="/documentations/food-safety-objectives"
    >
      <DocCreateForm formType="food-safety-objectives" FormComponent={FoodSafetyObjectivesForm} />
    </DocFormShell>
  )
}
