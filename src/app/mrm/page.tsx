'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { MRM_PAGES } from '@/config/mrm-nav'

/** The MRM section has no hub of its own yet — open its first form. */
export default function MRMIndexPage() {
  const router = useRouter()
  useEffect(() => { router.replace(MRM_PAGES[0].href) }, [router])
  return null
}
