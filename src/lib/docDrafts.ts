import { DOC_FORMS, type DocFormConfig } from '@/config/doc-forms'
import { DOC_EDIT_FOR_ALL } from '@/lib/useFormRestrictions'

/**
 * Draft / Continue for Documentation checklists (the user's decision, 2026-12-14).
 *
 * A checklist can be saved part-filled as a DRAFT (records' `status` column =
 * 'draft'). Any QC user of the plant may Continue a draft — keep saving it as a
 * draft, or final-submit it. A final-submitted record ('submitted', or an old
 * record from before the column) is locked: only a super admin edits it.
 *
 * The backend enforces the same rule (routers/documentations._guard_edit).
 *
 * Not here: Product Weight Check, CCP Puffer / Roasting Bar (everyone may edit
 * them anyway), Metal Detector and X-ray (own pages), Training / MRM, and
 * Preventive Maintenance, whose draft is the Maintenance team's own flow.
 */

/** Forms left out of Draft / Continue on top of the everyone-may-edit ones. */
const NO_DRAFT_FORMS = new Set<string>(['preventive-maintenance'])

/**
 * Forms that already save drafts themselves (their own Submit Partially / Save
 * Draft button, updating the same record), so the create page must leave their
 * saving alone. Their status still drives Continue.
 */
export const NATIVE_DRAFT_FORMS = new Set<string>([
  'glass-brittle-check',
  'temperature-humidity',
  'traceability',
  'tube-light-monitoring',
  'new-product-verification',
])

/** True when this Documentation form has Draft / Continue. */
export function supportsDrafts(config: DocFormConfig | undefined | null): boolean {
  if (!config || config.basePath) return false
  return !DOC_EDIT_FOR_ALL.includes(config.routeSlug) && !NO_DRAFT_FORMS.has(config.formType)
}

/** A record saved part-filled, not yet final-submitted. */
export function isDraftRecord(record: Record<string, any> | null | undefined): boolean {
  return String(record?.status ?? '').trim().toLowerCase() === 'draft'
}

/** The Documentation form config for a route slug under /documentations. */
export function docConfigBySlug(slug: string | null | undefined): DocFormConfig | undefined {
  if (!slug) return undefined
  return Object.values(DOC_FORMS).find((c) => !c.basePath && c.routeSlug === slug)
}

/** The form config for a docsApi form type. */
export function docConfigByFormType(formType: string): DocFormConfig | undefined {
  return DOC_FORMS[formType] ?? Object.values(DOC_FORMS).find((c) => c.formType === formType)
}

/*
 * "Save Draft" works through each form's own submit button, so every form's
 * own checks and payload stay as they are: the Save Draft button marks the
 * intent, then clicks the form's button; the page's save handler reads the
 * intent when the form hands it the payload.
 *
 * The intent expires after a few seconds. If the form refuses to save (a
 * required field is empty) and the user then clicks the form's own button
 * within that time, it saves as a draft — the safe way round: a draft can
 * still be continued, a final record cannot.
 */
const INTENT_MS = 8000
let draftIntentAt = 0

export function markDraftIntent(): void {
  draftIntentAt = Date.now()
}

/** Reads and clears the intent: true when Save Draft was clicked just now. */
export function takeDraftIntent(): boolean {
  const on = draftIntentAt > 0 && Date.now() - draftIntentAt < INTENT_MS
  draftIntentAt = 0
  return on
}

/** Asked before a draft is submitted as final (it is then locked for everyone but admins). */
export function confirmFinalSubmit(): boolean {
  return window.confirm('Submit this record as final?\n\nAfter this it is locked — only an admin can change it.')
}

/** Shown after Save Draft. */
export function draftSavedNote(): string {
  const at = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  return `Draft saved at ${at}. Anyone in the plant can Continue it from the list.`
}
