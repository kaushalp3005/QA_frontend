'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Lock } from 'lucide-react'
import { docEditPageSlug, useDocEditAccess } from '@/lib/useFormRestrictions'
import { docsApi } from '@/lib/api/documentations'
import { docConfigBySlug, isDraftRecord, supportsDrafts } from '@/lib/docDrafts'

/** /documentations/<slug>/<id>/edit → the record id. */
const EDIT_ID = /^\/documentations\/[^/]+\/(\d+)\/edit\/?$/

/**
 * For an account that may not edit the form: whether this Edit page is a
 * DRAFT's Continue page, which any QC user of the plant may use
 * (lib/docDrafts). 'pending' while the record's status is read.
 */
function useDraftContinue(slug: string | null, pathname: string, denied: boolean): 'pending' | 'yes' | 'no' {
  const [state, setState] = useState<'pending' | 'yes' | 'no'>('pending')
  useEffect(() => {
    const config = docConfigBySlug(slug)
    const id = Number(EDIT_ID.exec(pathname)?.[1])
    if (!denied || !supportsDrafts(config) || !id) { setState('no'); return }
    let live = true
    setState('pending')
    docsApi.get(config!.formType, id)
      .then((res) => { if (live) setState(isDraftRecord(res.data) ? 'yes' : 'no') })
      .catch(() => { if (live) setState('no') })
    return () => { live = false }
  }, [slug, pathname, denied])
  return state
}

/**
 * Refuses a Documentation Edit page (/documentations/<form>/<id>/edit) to an
 * account that may not edit that form's records: only super admins may, except
 * on the forms in DOC_EDIT_FOR_ALL (useFormRestrictions.ts).
 *
 * The Edit buttons are already hidden from them; this covers the link itself
 * (a bookmark, the browser history, a link someone shared). Mounted once in the
 * root layout, so every Edit page is covered, including forms added later.
 * The page is not shown at all until the account is known, so the form never
 * appears for a moment to someone who may not use it.
 */
export default function DocEditGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const slug = docEditPageSlug(pathname)
  const access = useDocEditAccess(slug)
  const draft = useDraftContinue(slug, pathname, access === 'denied')

  if (access === 'allowed') return <>{children}</>
  if (access === 'pending') return null
  if (draft === 'yes') return <>{children}</>
  if (draft === 'pending') return null

  // The record's own page: the same path without "/edit" (IPQC keeps its ?id=).
  const viewHref = slug === 'ipqc' ? null : pathname.replace(/\/edit\/?$/, '')

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream-100 p-4">
      <div className="surface-card max-w-md w-full p-6 text-center animate-fade-in">
        <span className="mx-auto mb-3 flex w-12 h-12 items-center justify-center rounded-2xl bg-cream-200 text-ink-500">
          <Lock className="w-6 h-6" />
        </span>
        <h1 className="text-lg font-bold text-ink-600">Editing is for admins only</h1>
        <p className="mt-2 text-sm text-ink-500">
          Submitted records of this document can only be changed by an admin. Ask an admin if something needs
          correcting. (A record saved as a draft can be continued by anyone in the plant until it is submitted.)
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
          {viewHref && (
            <button type="button" onClick={() => router.replace(viewHref)} className="btn-primary">
              View the record
            </button>
          )}
          <button type="button" onClick={() => router.back()} className="btn-outline">
            Go back
          </button>
        </div>
      </div>
    </div>
  )
}
