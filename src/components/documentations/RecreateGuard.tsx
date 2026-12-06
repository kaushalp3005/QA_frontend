'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Lock } from 'lucide-react'
import { isDocFormPage, RECREATE_PARAMS, useFormShortcutAccess } from '@/lib/useFormRestrictions'

/**
 * Refuses a Recreate / Duplicate / Re-check link (?duplicateFrom= / ?from= on a
 * form page) for anyone who is not a super admin.
 *
 * The buttons that build those links are already hidden from them; this covers
 * the link itself — a bookmark, a link someone shared, the browser history.
 * Mounted once in the root layout so every create page is covered, including
 * forms added later, without each page checking.
 *
 * The query string is read in an effect, not with useSearchParams: in the root
 * layout that hook would need a Suspense boundary around every page.
 */
export default function RecreateGuard({ children }: { children: ReactNode }) {
  const access = useFormShortcutAccess()
  const pathname = usePathname()
  const router = useRouter()
  const [recreateLink, setRecreateLink] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setRecreateLink(isDocFormPage(pathname) && RECREATE_PARAMS.some((p) => params.has(p)))
  }, [pathname])

  if (access !== 'denied' || !recreateLink) return <>{children}</>

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream-100 p-4">
      <div className="surface-card max-w-md w-full p-6 text-center animate-fade-in">
        <span className="mx-auto mb-3 flex w-12 h-12 items-center justify-center rounded-2xl bg-cream-200 text-ink-500">
          <Lock className="w-6 h-6" />
        </span>
        <h1 className="text-lg font-bold text-ink-600">Recreate is for super admins only</h1>
        <p className="mt-2 text-sm text-ink-500">
          This link copies a saved entry into a new one. Fill a new entry instead — its date and time are
          recorded automatically.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
          {/* A full load of the bare form, so the page never sees the copy link. */}
          <button type="button" onClick={() => window.location.replace(pathname)} className="btn-primary">
            Start a new entry
          </button>
          <button type="button" onClick={() => router.back()} className="btn-outline">
            Go back
          </button>
        </div>
      </div>
    </div>
  )
}
