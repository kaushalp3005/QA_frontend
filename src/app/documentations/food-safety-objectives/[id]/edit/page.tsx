'use client'
import DocEditWrapper from '@/components/documentations/DocEditWrapper'
import { DOC_FORMS } from '@/config/doc-forms'
import FoodSafetyObjectivesForm from '@/components/documentations/food-safety-objectives/FoodSafetyObjectivesForm'

export default function Page() {
  return <DocEditWrapper config={DOC_FORMS['food-safety-objectives']} FormComponent={FoodSafetyObjectivesForm} />
}
