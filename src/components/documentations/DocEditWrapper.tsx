'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import DashboardLayout from '@/components/layout/DashboardLayout'
import StickyFormBar from './StickyFormBar'
import DraftSaveButton from './DraftSaveButton'
import { docsApi } from '@/lib/api/documentations'
import type { DocFormConfig } from '@/config/doc-forms'
import { confirmFinalSubmit, draftSavedNote, isDraftRecord, supportsDrafts, takeDraftIntent } from '@/lib/docDrafts'
import { canEditDocument } from '@/lib/useFormRestrictions'

interface Props {
  config: DocFormConfig
  FormComponent: React.ComponentType<{
    initialData?: Record<string, any>
    onSubmit?: (data: Record<string, any>) => Promise<void>
    isEdit?: boolean
  }>
  /** Where to land after a successful update. Defaults to the record's view page. */
  redirectAfterUpdate?: string
}

export default function DocEditWrapper({ config, FormComponent, redirectAfterUpdate }: Props) {
  const router = useRouter()
  const base = config.basePath ?? '/documentations'
  const params = useParams()
  const id = Number(params.id)
  const [initialData, setInitialData] = useState<Record<string, any> | null>(null)
  const [loading, setLoading] = useState(true)
  const [prevId, setPrevId] = useState<number | null>(null)
  const [nextId, setNextId] = useState<number | null>(null)
  // Continue: a draft record (any QC user of the plant may finish it).
  const draftMode = supportsDrafts(config) && isDraftRecord(initialData)
  const [draftNote, setDraftNote] = useState('')
  // Bumped after Save Draft: the form is shown again from the saved record, so
  // forms that keep their button "Saving…" after a save start fresh.
  const [formKey, setFormKey] = useState(0)
  useEffect(() => {
    if (!draftNote) return
    const t = setTimeout(() => setDraftNote(''), 5000)
    return () => clearTimeout(t)
  }, [draftNote])
  const formRef = useRef<HTMLDivElement>(null)
  // The form has its own Save Draft button and sets `status` itself.
  const nativeDraft = useRef(false)
  const onNative = useCallback((native: boolean) => { nativeDraft.current = native }, [])
  // Prev / next open other records' Edit pages: only for accounts that may edit them.
  const [canEditOthers, setCanEditOthers] = useState(false)
  useEffect(() => { setCanEditOthers(!!config.basePath || canEditDocument(config.routeSlug)) }, [config])

  useEffect(() => {
    if (!id) return
    setLoading(true)
    docsApi.get(config.formType, id)
      .then((res) => {
        setInitialData(res.data)
        setPrevId(res.data._prev_id ?? null)
        setNextId(res.data._next_id ?? null)
      })
      .catch((e) => console.error('Failed to load record:', e))
      .finally(() => setLoading(false))
  }, [id])

  const handleSubmit = async (data: Record<string, any>) => {
    if (!draftMode) {
      await docsApi.update(config.formType, id, data)
      router.push(redirectAfterUpdate ?? `${base}/${config.routeSlug}/${id}`)
      return
    }
    // Read the Save Draft intent first, synchronously, before anything awaits.
    const intent = takeDraftIntent()
    const asDraft = nativeDraft.current ? isDraftRecord(data) : intent
    // Cancelled: throw, so the form shows it and re-enables its button (forms
    // reset their "Saving…" state only on an error). Nothing was saved.
    if (!asDraft && !confirmFinalSubmit()) {
      throw new Error('Not submitted — the record is still a draft.')
    }
    await docsApi.update(config.formType, id, { ...data, status: asDraft ? 'draft' : 'submitted' })
    if (asDraft) {
      const fresh = await docsApi.get(config.formType, id)
      setInitialData(fresh.data)
      setFormKey((k) => k + 1)
      setDraftNote(draftSavedNote())
      return
    }
    router.push(redirectAfterUpdate ?? `${base}/${config.routeSlug}/${id}`)
  }

  if (loading) {
    return <DashboardLayout><div className="text-center py-10 text-gray-500">Loading...</div></DashboardLayout>
  }

  if (!initialData) {
    return <DashboardLayout><div className="text-center py-10 text-red-500">Record not found.</div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        {/* Top bar: back arrow + title + nav arrows */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`${base}/${config.routeSlug}/${id}`)}
              className="flex items-center justify-center w-9 h-9 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors"
              title="Back to record"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">{draftMode ? 'Continue' : 'Edit'} — {config.label}</h1>
              <p className="text-sm text-gray-500">{draftMode ? 'Draft' : 'Record'} #{id}</p>
            </div>
          </div>

          <div className={`flex items-center gap-2 ${canEditOthers ? '' : 'hidden'}`}>
            <button
              onClick={() => prevId && router.push(`${base}/${config.routeSlug}/${prevId}/edit`)}
              disabled={!prevId}
              className="flex items-center justify-center w-9 h-9 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Edit previous record"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={() => nextId && router.push(`${base}/${config.routeSlug}/${nextId}/edit`)}
              disabled={!nextId}
              className="flex items-center justify-center w-9 h-9 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Edit next record"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {draftMode && (
          <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-ink-600">
            <p>
              <span className="font-semibold">Draft — not submitted yet.</span> Fill in the rest, then use{' '}
              <strong>Save Draft</strong> to keep it open, or the form&apos;s submit button to submit it as final.
              Once final, only an admin can change it.
            </p>
          </div>
        )}
        {draftNote && (
          <div
            role="status"
            className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-success-200 bg-success-50 px-4 py-2.5 text-sm font-medium text-success-700 shadow-lg animate-fade-in"
          >
            {draftNote}
          </div>
        )}

        <StickyFormBar onBack={() => router.push(`${base}/${config.routeSlug}/${id}`)}>
          <div ref={formRef}>
            <FormComponent key={formKey} initialData={initialData} onSubmit={handleSubmit} isEdit={true} />
          </div>
          {draftMode && <DraftSaveButton rootRef={formRef} onNative={onNative} />}
        </StickyFormBar>
      </div>
    </DashboardLayout>
  )
}
