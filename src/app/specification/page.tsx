import { redirect } from 'next/navigation'

/** /specification opens the first sub-section. */
export default function SpecificationIndexPage() {
  redirect('/specification/fg')
}
