'use client'
import PerfListPage from '@/components/documentations/food-safety-objectives/PerfListPage'
import { FSCE_SCHEME } from '@/components/documentations/food-safety-culture/fsce'
import { DOC_FORMS } from '@/config/doc-forms'

/** Food Safety Culture Evaluation: Records and Performance tabs, as on Food Safety Objectives. */
export default function Page() {
  return <PerfListPage config={DOC_FORMS['food-safety-culture-evaluation']} scheme={FSCE_SCHEME} />
}
