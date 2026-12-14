'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Hammer } from 'lucide-react'
import { MT } from '@/lib/maintenance/nav'
import { useT } from '@/lib/maintenance/i18n'
import { Button, EmptyState, PageHeader } from '@/components/maintenance/ui'

function ComingSoon() {
  const t = useT()
  // The label is a nav item name (e.g. "Checklist Forms"), so it has a dictionary entry.
  const label = t(useSearchParams().get('label') || 'This section')
  return (
    <>
      <PageHeader title={label} back={MT.home} />
      <EmptyState
        icon={Hammer}
        title="Coming soon"
        message={t("{label} isn't built yet. It will appear here once it's ready.", { label })}
        action={<Button href={MT.home}>Back to home</Button>}
      />
    </>
  )
}

export default function ComingSoonPage() {
  return (
    <Suspense>
      <ComingSoon />
    </Suspense>
  )
}
