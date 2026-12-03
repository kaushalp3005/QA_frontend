import { redirect } from 'next/navigation'

/** /sop opens the first sub-section. */
export default function SopIndexPage() {
  redirect('/sop/sop')
}
