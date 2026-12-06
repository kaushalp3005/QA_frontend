'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Camera, CopyPlus, FileClock, ImagePlus, Loader2, Plus, Save, Sparkles, Trash2, X } from 'lucide-react'
import { todayLocalISO } from '@/lib/date-utils'
import { cn } from '@/lib/styles'
import { getStoredWarehouse } from '@/components/ui/WarehouseSelector'
import RecreateSidebar, { type RecreateItem } from '@/components/printing/RecreateSidebar'
import {
  APPROVED_BY_OPTIONS,
  APPROVED_BY_OPTIONS_A185,
  APPROVED_BY_OTHER,
  approvedByOptions,
  printedByOptions,
  emptyParameters,
  labelUrls,
  MAX_LABEL_PHOTOS,
  normalizeParameters,
  printingLabelsApi,
  readLabelDetails,
  uploadLabelImage,
  deleteLabelImage,
  validateLabelImage,
  type EntryStatus,
  type ParameterRow,
  type PrintingLabelRecord,
} from '@/lib/api/printingLabels'
import { useFormShortcutsBlocked } from '@/lib/useFormRestrictions'

// Both plants' lists: a stored approver is "known" — and so reopens on the
// pick-list rather than as "Other" — whichever register it came from.
const KNOWN_APPROVERS: readonly string[] = [...APPROVED_BY_OPTIONS, ...APPROVED_BY_OPTIONS_A185]

/** One register entry being composed. The date lives on the parent: a batch of
 *  entries is written against a single date, the way one page of the paper book
 *  works. */
interface EntryBlock {
  key: number
  /** Set once the block exists in the database — after a partial submit, or
   *  always when editing. Subsequent saves UPDATE this id instead of creating
   *  another row, which is what stops "Submit Partially" twice from filing the
   *  same entry twice. */
  savedId: number | null
  parameters: ParameterRow[]
  /** Label-sample photos, in the order they were added (max MAX_LABEL_PHOTOS). */
  labelUrls: string[]
  /** The photos belong to another entry — this block was recreated from it and
   *  points at the same S3 objects. Dropping one here must therefore leave the
   *  file alone, or the entry it came from goes blank. Cleared as soon as this
   *  block uploads a photo of its own. */
  labelBorrowed: boolean
  /** Where this block was copied from, ready to display — `#128` for a filed
   *  entry, `Entry 2` for another block on this page. Null when it is original. */
  copiedFrom: string | null
  printedBy: string
  printedOn: string
  /** Select value — either a known approver, APPROVED_BY_OTHER, or ''. */
  approvedBy: string
  /** Free-text name, only meaningful while approvedBy === APPROVED_BY_OTHER. */
  approvedByOther: string
}

/** @param clone copy `record`'s content into a brand-new entry rather than
 *  reopening it — "Recreate". The id is dropped so saving files a new row, and
 *  the label photo is marked borrowed. */
function newBlock(key: number, record?: PrintingLabelRecord, clone = false): EntryBlock {
  // "Approved By" is a pick-list with an escape hatch. An existing entry whose
  // approver is not on the list (an older record, or a name typed before the
  // list existed) reopens as "Other" with the name intact rather than losing it.
  const stored = record?.approved_by ?? ''
  const known = Boolean(stored) && KNOWN_APPROVERS.includes(stored)
  return {
    key,
    savedId: clone ? null : record?.id ?? null,
    parameters: record ? normalizeParameters(record.parameters) : emptyParameters(),
    labelUrls: labelUrls(record?.actual_label_url),
    labelBorrowed: clone && labelUrls(record?.actual_label_url).length > 0,
    copiedFrom: clone && record ? `#${record.id}` : null,
    printedBy: record?.printed_by ?? '',
    printedOn: record?.printed_on ?? '',
    approvedBy: stored ? (known ? stored : APPROVED_BY_OTHER) : '',
    approvedByOther: stored && !known ? stored : '',
  }
}

function resolveApprover(b: EntryBlock): string {
  return b.approvedBy === APPROVED_BY_OTHER ? b.approvedByOther.trim() : b.approvedBy.trim()
}

/** Copy a block into a new, unsaved one. The label photos are not re-uploaded —
 *  both blocks point at the same objects, which is why the copy is marked
 *  borrowed and every delete path checks before removing a file. */
function cloneBlock(key: number, source: EntryBlock, from: string): EntryBlock {
  return {
    ...source,
    key,
    savedId: null,
    parameters: source.parameters.map((r) => ({ ...r })),
    labelUrls: [...source.labelUrls],
    labelBorrowed: source.labelUrls.length > 0,
    copiedFrom: from,
  }
}

function blockDetail(b: EntryBlock, parameter: string): string {
  return (b.parameters.find((r) => r.parameter === parameter)?.details ?? '').trim()
}

/** Bring a block into view after it is added — a copy appended below the fold
 *  reads as "nothing happened". */
function scrollToBlock(key: number) {
  setTimeout(() => {
    document
      .getElementById(`entry-block-${key}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, 60)
}

interface LabelFormProps {
  /** Existing record when editing; omitted when creating. */
  record?: PrintingLabelRecord
}

/** Create/edit form for the Batch Coding Register. Several entries can be filled
 *  against one date in a single pass, on either page: on the edit page the
 *  opened record is updated in place and any block added beside it becomes a new
 *  record. Each block mirrors the paper form. */
export default function LabelForm({ record }: LabelFormProps) {
  const router = useRouter()
  // Recreate: super admins, and the printing team (SECTION_SHORTCUT_GRANTS).
  const shortcutsBlocked = useFormShortcutsBlocked('printing-labels')
  const isEdit = Boolean(record)

  const [entryDate, setEntryDate] = useState(record?.entry_date ?? '')
  const [blocks, setBlocks] = useState<EntryBlock[]>(() => [newBlock(0, record)])
  // Monotonic source of React keys. Using the array index would remount every
  // block after a removed one and lose their in-flight state.
  const nextKey = useRef(1)
  const [busyBlocks, setBusyBlocks] = useState<Set<number>>(new Set())

  const [savingMode, setSavingMode] = useState<null | 'draft' | 'final'>(null)
  const [partialSavedAt, setPartialSavedAt] = useState<number | null>(null)
  const [error, setError] = useState('')

  /** Ids written by the last submit — drives the "filed" banner. */
  const [filedIds, setFiledIds] = useState<number[]>([])

  // Default a new entry to today. Set after mount rather than in the useState
  // initializer: this component is prerendered on the server, and computing the
  // date there would use the server's timezone and mismatch on hydration.
  useEffect(() => {
    if (!record) setEntryDate((current) => current || todayLocalISO())
  }, [record])

  // Which plant new entries will be stamped with. Read after mount (localStorage
  // is not available during SSR) and kept in step with the header's switcher.
  const [warehouse, setWarehouse] = useState('')
  useEffect(() => {
    setWarehouse(getStoredWarehouse())
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.warehouse) setWarehouse(detail.warehouse)
    }
    window.addEventListener('warehouseChanged', handler)
    return () => window.removeEventListener('warehouseChanged', handler)
  }, [])

  function updateBlock(key: number, patch: Partial<EntryBlock>) {
    setBlocks((bs) => bs.map((b) => (b.key === key ? { ...b, ...patch } : b)))
  }

  function addBlock() {
    setBlocks((bs) => [...bs, newBlock(nextKey.current++)])
  }

  function removeBlock(key: number) {
    setBlocks((bs) => {
      const gone = bs.find((b) => b.key === key)
      const rest = bs.filter((b) => b.key !== key)
      // Drop the block's uploaded images too, or they are orphaned in S3
      // forever. Not when they are borrowed (a filed entry owns them) and not
      // while a copy still points at the same object — checked per photo, since
      // a block can hold several and only some may be shared.
      if (gone && !gone.labelBorrowed) {
        for (const url of gone.labelUrls) {
          if (rest.some((b) => b.labelUrls.includes(url))) continue
          deleteLabelImage(url).catch(() => {})
        }
      }
      return rest
    })
  }

  /** The sidebar's "Recreate" — copy one of the entries already in the form
   *  into a new one at the bottom. Same photo and details; edit what differs. */
  function recreateBlock(key: number) {
    const index = blocks.findIndex((b) => b.key === key)
    const source = blocks[index]
    if (!source) return
    const newKey = nextKey.current++
    setBlocks((bs) => [...bs, cloneBlock(newKey, source, labelOfBlock(source, index))])
    setError('')
    scrollToBlock(newKey)
  }

  function setBlockBusy(key: number, busy: boolean) {
    setBusyBlocks((s) => {
      const next = new Set(s)
      if (busy) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function payloadFor(b: EntryBlock, status: EntryStatus) {
    return {
      entry_date: entryDate,
      parameters: b.parameters,
      actual_label_url: b.labelUrls,
      printed_by: b.printedBy || null,
      printed_on: b.printedOn || null,
      approved_by: resolveApprover(b) || null,
      status,
    }
  }

  /** Persist every block. Blocks already in the database are updated, the rest
   *  created — so partial-submitting twice edits the same rows instead of
   *  filing duplicates. Returns the ids, or null if it stopped on an error. */
  async function persistAll(status: EntryStatus): Promise<number[] | null> {
    const ids: number[] = []
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      try {
        if (b.savedId) {
          await printingLabelsApi.update(b.savedId, payloadFor(b, status))
          ids.push(b.savedId)
        } else {
          const res = await printingLabelsApi.create(payloadFor(b, status))
          ids.push(res.data.id)
          // Remember it immediately: if a later block fails, this one must not
          // be created a second time on the next attempt.
          const key = b.key
          const newId = res.data.id
          setBlocks((bs) => bs.map((x) => (x.key === key ? { ...x, savedId: newId } : x)))
        }
      } catch (err: any) {
        setError(
          ids.length
            ? `Saved ${ids.length} of ${blocks.length} entries — the rest were not saved: ${
                err.message || 'unknown error'
              }`
            : err.message || 'Failed to save entry',
        )
        return null
      }
    }
    return ids
  }

  function validate(): boolean {
    if (!entryDate) {
      setError('Date is required')
      return false
    }
    const missing = blocks.findIndex(
      (b) => b.approvedBy === APPROVED_BY_OTHER && !b.approvedByOther.trim(),
    )
    if (missing !== -1) {
      setError(
        blocks.length > 1
          ? `Entry ${missing + 1}: enter the approver’s name, or pick one from the list`
          : 'Enter the approver’s name, or pick one from the list',
      )
      return false
    }
    return true
  }

  /** "Submit Partially" — writes progress and stays put so filling can continue. */
  async function handlePartial() {
    // Only the date is enforced; a draft is allowed to be incomplete, that is
    // the entire point of it.
    if (!entryDate) {
      setError('Date is required')
      return
    }
    setSavingMode('draft')
    setError('')
    const ids = await persistAll('draft')
    setSavingMode(null)
    if (ids) setPartialSavedAt(Date.now())
  }

  /** The rows just written, as records — synthesised from what was submitted so
   *  the sidebar and the reloaded form need no extra round-trip. */
  function snapshotFiled(ids: number[]): PrintingLabelRecord[] {
    return blocks.map((b, i) => ({
      id: ids[i],
      entry_date: entryDate,
      parameters: b.parameters,
      actual_label_url: b.labelUrls,
      printed_by: b.printedBy || null,
      printed_on: b.printedOn || null,
      approved_by: resolveApprover(b) || null,
      status: 'submitted' as EntryStatus,
      warehouse: warehouse || null,
      created_by: null,
      created_at: new Date().toISOString(),
    }))
  }

  /** Drop the copies and begin a fresh entry. */
  function startBlank() {
    // Deliberately not removeBlock(): these blocks point at photos that now
    // belong to filed entries, and clearing them would take those with it.
    setBlocks([newBlock(nextKey.current++)])
    setFiledIds([])
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setSavingMode('final')
    setError('')
    const ids = await persistAll('submitted')
    if (!ids) {
      setSavingMode(null)
      return
    }

    if (isEdit) {
      router.push(ids.length === 1 ? `/printing-label/${ids[0]}` : '/printing-label')
      return
    }

    // Creating: stay on the form. What was just filed reloads as fresh copies —
    // same photo, same details, no id — so the next near-identical entry is one
    // edit away instead of a full re-fill.
    const filed = snapshotFiled(ids)
    setFiledIds(ids)
    setPartialSavedAt(null)
    setBlocks(filed.map((r) => newBlock(nextKey.current++, r, true)))
    setSavingMode(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const anyUploading = busyBlocks.size > 0
  const saving = savingMode !== null
  const draftIds = blocks.map((b) => b.savedId).filter(Boolean) as number[]
  // Blocks that will become new rows — everything except the record being edited.
  const newCount = blocks.filter((b) => b.savedId !== record?.id).length

  /** Label for a block. On the edit page the opened record is called out by id
   *  so it is obvious which one is being changed rather than added. */
  function headingFor(block: EntryBlock, index: number): string {
    if (isEdit && block.savedId === record?.id) return `Editing entry #${record?.id}`
    if (block.copiedFrom) return `Entry ${index + 1} · copied from ${block.copiedFrom}`
    return `Entry ${index + 1}`
  }

  /** How a block is referred to elsewhere — by row id once it exists in the
   *  database, by position until then. */
  function labelOfBlock(block: EntryBlock, index: number): string {
    return block.savedId ? `#${block.savedId}` : `Entry ${index + 1}`
  }

  /** The sidebar's view of the form: one row per entry, live as it is typed. */
  const recreateItems: RecreateItem[] = blocks.map((b, i) => {
    const product = blockDetail(b, 'Product Name')
    const customer = blockDetail(b, 'Customer Name')
    const batch = blockDetail(b, 'Batch No')
    return {
      key: b.key,
      label:
        isEdit && b.savedId === record?.id ? `Editing #${b.savedId}` : `Entry ${i + 1}`,
      title: product || customer || (b.savedId ? `Entry #${b.savedId}` : 'Not filled in yet'),
      subtitle: [batch && `Batch ${batch}`, b.copiedFrom && `from ${b.copiedFrom}`]
        .filter(Boolean)
        .join(' · '),
      // The sidebar shows one thumbnail per entry — the first photo stands in
      // for the set, the same way the register list does.
      imageUrl: b.labelUrls[0] ?? null,
    }
  })

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <form onSubmit={handleSubmit} className="min-w-0 flex-1 space-y-5 lg:max-w-4xl">
      {error && (
        <div className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm font-medium text-danger-700">
          {error}
        </div>
      )}

      {filedIds.length > 0 && (
        <div className="rounded-xl border border-success-200 bg-success-50 p-3 text-sm font-medium text-success-800">
          Filed{' '}
          <span className="font-bold">{filedIds.map((id) => `#${id}`).join(', ')}</span>. The
          entr{filedIds.length > 1 ? 'ies' : 'y'} below {filedIds.length > 1 ? 'are' : 'is'} a
          fresh copy — change what differs and submit again to file another, or{' '}
          <button type="button" onClick={startBlank} className="font-bold underline">
            start blank
          </button>
          .{' '}
          <Link href={`/printing-label/${filedIds[0]}`} className="font-bold underline">
            View {filedIds.length > 1 ? 'the first' : 'it'}
          </Link>
        </div>
      )}

      {/* Date — shared by every block in this batch */}
      <div className="surface-card p-5">
        <label htmlFor="entry_date" className="label-base">
          Date
        </label>
        <input
          id="entry_date"
          type="date"
          value={entryDate}
          onChange={(e) => setEntryDate(e.target.value)}
          className="input-base max-w-xs"
          required
        />
        <p className="mt-1.5 text-[11px] font-medium text-ink-300">
          {isEdit ? (
            <>
              Date fields can only be changed by a QA administrator — an edit saved by anyone
              else leaves them untouched.
              {record?.warehouse ? ` This entry belongs to ${record.warehouse}.` : ''}
            </>
          ) : (
            <>
              Every entry below is recorded against this date
              {warehouse ? (
                <>
                  {' at '}
                  <span className="font-bold text-ink-500">{warehouse}</span>
                </>
              ) : null}
              .{' '}
              {draftIds.length > 0
                ? 'The plant was fixed when these entries were first saved — switching it now will not move them.'
                : 'Switch plant in the header before saving if that is wrong.'}
            </>
          )}
        </p>
      </div>

      {blocks.map((block, i) => (
        <EntryBlockFields
          key={block.key}
          block={block}
          heading={headingFor(block, i)}
          // A lone block on the edit page needs no heading — there is nothing to
          // tell it apart from. Adding a second one makes labels necessary.
          showHeading={!isEdit || blocks.length > 1}
          // The record being edited cannot be removed here: this form edits it,
          // it does not delete it. Blocks added alongside can go.
          canRemove={blocks.length > 1 && block.savedId !== record?.id}
          // Another block on this page points at the same photo — removing it
          // here must not delete the file out from under it. Asked per photo,
          // because a block holds several and they can be shared individually.
          isLabelShared={(url) =>
            blocks.some((b) => b.key !== block.key && b.labelUrls.includes(url))
          }
          // Sign-off pick-lists differ per plant. An entry being edited keeps
          // its own plant's list even if the header has since been switched.
          warehouse={record?.warehouse || warehouse}
          onChange={(patch) => updateBlock(block.key, patch)}
          onRemove={() => removeBlock(block.key)}
          onBusyChange={(busy) => setBlockBusy(block.key, busy)}
        />
      ))}

      <button type="button" onClick={addBlock} className="btn-base btn-outline">
        <Plus className="h-4 w-4" />
        Add another entry
      </button>
      {isEdit && blocks.length > 1 && (
        <p className="text-[11px] font-medium text-ink-300">
          Added entries are saved as new records against the same date — the entry you opened
          is updated in place.
        </p>
      )}

      {partialSavedAt !== null && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm font-medium text-blue-800">
          Draft{draftIds.length > 1 ? 's' : ''}{' '}
          <span className="font-bold">
            {draftIds.map((id) => `#${id}`).join(', ')}
          </span>{' '}
          saved. Keep filling and use <strong>Submit Partially</strong> again, or{' '}
          <strong>{isEdit ? 'Save changes' : 'Submit'}</strong> to file{' '}
          {draftIds.length > 1 ? 'them' : 'it'}. Drafts stay out of the printed register.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving || anyUploading} className="btn-base btn-primary">
          {savingMode === 'final' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {savingMode === 'final'
            ? 'Submitting…'
            : isEdit
              ? newCount > 0
                ? `Save changes + ${newCount} new`
                : 'Save changes'
              : `Submit ${blocks.length > 1 ? `${blocks.length} entries` : 'entry'}`}
        </button>
        <button
          type="button"
          onClick={handlePartial}
          disabled={saving || anyUploading}
          className="btn-base btn-outline"
        >
          {savingMode === 'draft' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileClock className="h-4 w-4" />
          )}
          {savingMode === 'draft' ? 'Saving…' : 'Submit Partially'}
        </button>
        <Link
          href={isEdit && record ? `/printing-label/${record.id}` : '/printing-label'}
          className="btn-base btn-ghost"
        >
          {filedIds.length > 0 ? 'Done' : 'Cancel'}
        </Link>
      </div>
      </form>

      {/* Available on both pages. On the edit page a copy is appended beside the
          opened entry and saved as a new row — the same thing "Add another
          entry" already does there, just pre-filled. */}
      {!shortcutsBlocked && (
        <RecreateSidebar
          items={recreateItems}
          onRecreate={recreateBlock}
          onJump={scrollToBlock}
        />
      )}
    </div>
  )
}

// ── One entry block ──────────────────────────────────────────────────────────

interface EntryBlockFieldsProps {
  block: EntryBlock
  /** Rendered label — the parent decides, so the edit page can name the record
   *  it opened rather than just numbering it. */
  heading: string
  showHeading: boolean
  canRemove: boolean
  /** True when another block on the same page also points at this photo, so
   *  removing it here must leave the S3 object alone. */
  isLabelShared: (url: string) => boolean
  /** Plant this entry belongs to — decides the sign-off pick-lists. */
  warehouse: string
  onChange: (patch: Partial<EntryBlock>) => void
  onRemove: () => void
  onBusyChange: (busy: boolean) => void
}

function EntryBlockFields({
  block,
  heading,
  showHeading,
  canRemove,
  isLabelShared,
  warehouse,
  onChange,
  onRemove,
  onBusyChange,
}: EntryBlockFieldsProps) {
  // Two inputs rather than one: the `capture` attribute is what makes a phone
  // open the camera straight away, and it cannot be toggled per click — the
  // browser reads it when the picker opens. Desktop ignores `capture` and shows
  // the normal file dialog, so both buttons stay useful there.
  const galleryInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // Reading details off the photos. `fromPhoto` marks the parameters that were
  // filled that way until the operator touches them, so each gets checked.
  const [reading, setReading] = useState(false)
  const [readNote, setReadNote] = useState<{ kind: 'ok' | 'err'; text: string; warnings: string[] } | null>(null)
  const [fromPhoto, setFromPhoto] = useState<Set<string>>(() => new Set())

  const { parameters, labelUrls: photos } = block
  const atPhotoLimit = photos.length >= MAX_LABEL_PHOTOS
  const checkedCount = parameters.filter((r) => r.checked).length
  const allChecked = checkedCount === parameters.length
  // Unique per block so several blocks on one page do not share input ids.
  const uid = `b${block.key}`

  const approvers = approvedByOptions(warehouse)
  const printers = printedByOptions(warehouse)

  // The latest parameters, for code that resumes after an await: anything the
  // operator typed while the photos were being read must not be overwritten.
  const latestParams = useRef(parameters)
  latestParams.current = parameters

  const unmark = (parameter: string) =>
    setFromPhoto((s) => {
      if (!s.has(parameter)) return s
      const next = new Set(s)
      next.delete(parameter)
      return next
    })

  function setDetail(i: number, details: string) {
    unmark(parameters[i].parameter)
    onChange({ parameters: parameters.map((r, n) => (n === i ? { ...r, details } : r)) })
  }

  /**
   * Read the printed details off the label photos and fill the empty ones.
   * A detail already typed is never replaced — if the photo reads differently,
   * that is reported instead. The four production values (WO, machine, PM
   * quantities) are not on a label and are left alone.
   */
  async function readFromPhotos() {
    setReading(true)
    setReadNote(null)
    onBusyChange(true)
    try {
      const { fields, warnings } = await readLabelDetails(photos)
      const filled: string[] = []
      const differs: string[] = []
      const next = latestParams.current.map((r) => {
        const value = fields[r.parameter]
        if (!value) return r
        if (r.details.trim()) {
          if (r.details.trim() !== value) differs.push(r.parameter)
          return r
        }
        filled.push(r.parameter)
        return { ...r, details: value, checked: true }
      })
      if (filled.length) onChange({ parameters: next })
      setFromPhoto(new Set(filled))

      const read = Object.keys(fields).length
      const notes: string[] = []
      if (!read) notes.push('Nothing could be read from the photos. Try a sharp, well-lit photo of each side of the label.')
      else if (filled.length) notes.push(`Filled ${filled.length} detail${filled.length > 1 ? 's' : ''} from the photos — check each one against the label before submitting.`)
      else notes.push('No empty details to fill — everything the photos show was already entered.')
      if (differs.length) notes.push(`Kept what was typed for ${differs.join(', ')}; the photo reads differently, so compare them.`)
      setReadNote({ kind: read ? 'ok' : 'err', text: notes.join(' '), warnings })
    } catch (err: any) {
      setReadNote({ kind: 'err', text: err.message || 'Could not read the label photos.', warnings: [] })
    } finally {
      setReading(false)
      onBusyChange(false)
    }
  }

  function toggleParam(i: number) {
    unmark(parameters[i].parameter)
    // `details` is kept on untick so re-ticking restores what was typed.
    onChange({
      parameters: parameters.map((r, n) => (n === i ? { ...r, checked: !r.checked } : r)),
    })
  }

  function toggleAll() {
    const next = !allChecked
    onChange({ parameters: parameters.map((r) => ({ ...r, checked: next })) })
  }

  /**
   * Add photos to the entry. Multi-select is allowed, so several files can
   * arrive at once; they upload in order and are appended, never replacing what
   * is already there — removing a photo is now its own explicit action.
   */
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    // Reset the input that fired, so re-picking the same file still triggers
    // onChange (and so a camera retake of the same shot is not swallowed).
    e.target.value = ''
    if (!picked.length) return

    const room = MAX_LABEL_PHOTOS - photos.length
    if (room <= 0) {
      setUploadError(`Up to ${MAX_LABEL_PHOTOS} photos per entry — remove one to add another`)
      return
    }
    // Take what fits and say so, rather than silently dropping the rest.
    const files = picked.slice(0, room)
    const overflow = picked.length - files.length

    const invalid = files.map(validateLabelImage).find(Boolean)
    if (invalid) {
      setUploadError(invalid)
      return
    }

    setUploadError('')
    setUploading(true)
    onBusyChange(true)
    try {
      const uploaded: string[] = []
      for (const file of files) {
        uploaded.push(await uploadLabelImage(file))
      }
      // `photos` is this render's copy — safe here because uploads are awaited
      // while the block is marked busy, which blocks a second concurrent add.
      onChange({ labelUrls: [...photos, ...uploaded], labelBorrowed: false })
      if (overflow) {
        setUploadError(
          `Added ${files.length} — ${overflow} skipped, an entry holds at most ${MAX_LABEL_PHOTOS} photos`,
        )
      }
    } catch (err: any) {
      setUploadError(err.message || 'Failed to upload label sample')
    } finally {
      setUploading(false)
      onBusyChange(false)
    }
  }

  function removeImage(url: string) {
    const remaining = photos.filter((u) => u !== url)
    // Borrowed applies to the whole copied set, so it only lifts once the last
    // borrowed photo is gone — otherwise the survivors would look like ours and
    // a later delete would take them from the entry they came from.
    onChange({
      labelUrls: remaining,
      labelBorrowed: block.labelBorrowed && remaining.length > 0,
    })
    // Best-effort: an orphaned object is less harmful than blocking the edit.
    // A borrowed or shared photo is left alone — the entry it was copied from,
    // or the copy beside it, still needs the file.
    if (!block.labelBorrowed && !isLabelShared(url)) {
      deleteLabelImage(url).catch(() => {})
    }
  }

  return (
    <div
      id={`entry-block-${block.key}`}
      className={cn(
        'scroll-mt-6 space-y-5',
        showHeading && 'rounded-2xl border border-cream-300 bg-cream-100/50 p-3 sm:p-4',
      )}
    >
      {showHeading && (
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-500">
            {heading}
          </h2>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold text-danger-600 transition-colors hover:bg-danger-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm font-medium text-danger-700">
          {uploadError}
        </div>
      )}

      {/* Actual label sample */}
      <div className="surface-card p-5">
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <p className="label-base mb-0">Actual Label Sample</p>
          {photos.length > 0 && (
            <span className="text-[11px] font-semibold text-ink-400">
              {photos.length} of {MAX_LABEL_PHOTOS} photos
            </span>
          )}
        </div>

        {photos.length > 0 && block.labelBorrowed && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-cream-100 px-2 py-1 text-[11px] font-semibold text-ink-400">
            <CopyPlus className="h-3.5 w-3.5" />
            Same photos as {block.copiedFrom ?? 'the entry this was copied from'} — retake them
            if this label differs.
          </p>
        )}

        {photos.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-3">
            {photos.map((url, i) => (
              <div key={url} className="relative">
                {/* Plain <img>: the S3 host is not in next.config images.domains. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Label sample ${i + 1}`}
                  className="max-h-56 rounded-xl border border-cream-300 shadow-soft"
                />
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-ink-600/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeImage(url)}
                  className="absolute -right-2 -top-2 rounded-full bg-white p-1.5 text-danger-600 shadow-card ring-1 ring-cream-300 hover:bg-danger-50"
                  aria-label={`Remove label sample ${i + 1}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {photos.length > 0 && (
          <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50/60 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={readFromPhotos}
                disabled={reading || uploading}
                className="btn-base btn-primary"
              >
                {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {reading ? 'Reading the label…' : 'Read details from photos'}
              </button>
              <span className="text-[11px] font-medium text-ink-400">
                Fills empty details below from what is printed on the label. You still check every value.
              </span>
            </div>
            {readNote && (
              <div
                role="status"
                className={cn(
                  'mt-2 text-xs font-medium',
                  readNote.kind === 'ok' ? 'text-success-700' : 'text-danger-700',
                )}
              >
                <p>{readNote.text}</p>
                {readNote.warnings.map((w) => (
                  <p key={w} className="mt-1 text-warning-700">{w}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {uploading ? (
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Uploading…
          </p>
        ) : atPhotoLimit ? (
          <p className="text-xs font-semibold text-ink-400">
            {MAX_LABEL_PHOTOS} photos added — remove one to add another.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => cameraInput.current?.click()}
              className="btn-base btn-outline"
            >
              <Camera className="h-4 w-4" />
              {photos.length ? 'Take another' : 'Take photo'}
            </button>
            <button
              type="button"
              onClick={() => galleryInput.current?.click()}
              className="btn-base btn-outline"
            >
              <ImagePlus className="h-4 w-4" />
              {photos.length ? 'Add from gallery' : 'Choose from gallery'}
            </button>
          </div>
        )}

        {/* Gallery picker. `multiple` so a set of label shots can be attached in
            one go; anything beyond the remaining room is reported, not dropped
            silently. The camera input stays single — a capture is one shot. */}
        <input
          ref={galleryInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFile}
          className="hidden"
        />
        {/* Camera. `capture="environment"` asks for the rear lens; phones open
            the camera app directly, desktops fall back to the file dialog.
            accept stays broad so the camera app is actually offered — the type
            is still validated before upload. */}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFile}
          className="hidden"
        />
        <p className="mt-2 text-[11px] font-medium text-ink-300">
          JPG, PNG or WebP · max 10MB each · up to {MAX_LABEL_PHOTOS} photos
        </p>
      </div>

      {/* Parameter / Details block */}
      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-cream-300 px-5 py-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-ink-500">
            Parameter &amp; Details Verified
            <span className="ml-2 rounded-full bg-cream-200 px-2 py-0.5 text-[11px] font-bold text-ink-500">
              {checkedCount}/{parameters.length}
            </span>
          </h3>
          <button
            type="button"
            onClick={toggleAll}
            className="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold text-brand-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
          >
            {allChecked ? 'Deselect all' : 'Select all'}
          </button>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {parameters.map((row, i) => (
            <label
              key={row.parameter}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-all duration-150',
                row.checked
                  ? 'border-brand-500 bg-brand-50 shadow-soft'
                  : 'border-cream-300 bg-white hover:border-brand-200',
              )}
            >
              <input
                type="checkbox"
                checked={row.checked}
                onChange={() => toggleParam(i)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand-500"
              />
              <div className="min-w-0 flex-1">
                <span className="text-sm font-semibold leading-snug text-ink-600">
                  {row.parameter}
                </span>
                {fromPhoto.has(row.parameter) && (
                  <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-warning-50 px-1.5 py-0.5 align-middle text-[10px] font-bold text-warning-700 ring-1 ring-warning-200">
                    <Sparkles className="h-3 w-3" />
                    From photo — check
                  </span>
                )}
                {row.checked && (
                  <input
                    type="text"
                    value={row.details}
                    onChange={(e) => setDetail(i, e.target.value)}
                    placeholder="Details"
                    aria-label={row.parameter}
                    // Stops the wrapping <label> from re-toggling the checkbox
                    // when the operator clicks into the field.
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                      'mt-1.5 w-full rounded-md border bg-white px-2.5 py-1.5 text-xs text-ink-600 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                      fromPhoto.has(row.parameter) ? 'border-warning-300' : 'border-cream-300',
                    )}
                  />
                )}
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Sign-off */}
      <div className="surface-card grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${uid}-printed_by`} className="label-base">
            Printed By
          </label>
          {printers.length > 0 ? (
            <select
              id={`${uid}-printed_by`}
              value={block.printedBy}
              onChange={(e) => onChange({ printedBy: e.target.value })}
              className="input-base"
            >
              <option value="">Select name</option>
              {printers.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              {/* A name saved before this list existed stays selectable rather
                  than silently blanking when the entry is reopened. */}
              {block.printedBy && !printers.includes(block.printedBy) && (
                <option value={block.printedBy}>{block.printedBy}</option>
              )}
            </select>
          ) : (
            <input
              id={`${uid}-printed_by`}
              type="text"
              value={block.printedBy}
              onChange={(e) => onChange({ printedBy: e.target.value })}
              className="input-base"
              placeholder="Name"
            />
          )}
        </div>
        <div>
          <label htmlFor={`${uid}-printed_on`} className="label-base">
            Printed On
          </label>
          <input
            id={`${uid}-printed_on`}
            type="date"
            value={block.printedOn}
            onChange={(e) => onChange({ printedOn: e.target.value })}
            className="input-base"
          />
        </div>
        <div>
          <label htmlFor={`${uid}-approved_by`} className="label-base">
            Approved By
          </label>
          <select
            id={`${uid}-approved_by`}
            value={block.approvedBy}
            onChange={(e) => onChange({ approvedBy: e.target.value })}
            className="input-base"
          >
            <option value="">Select approver</option>
            {approvers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {/* An approver from the other plant's list (or an older entry) is
                kept selectable so reopening never drops the recorded name. */}
            {block.approvedBy &&
              block.approvedBy !== APPROVED_BY_OTHER &&
              !approvers.includes(block.approvedBy) && (
                <option value={block.approvedBy}>{block.approvedBy}</option>
              )}
            <option value={APPROVED_BY_OTHER}>{APPROVED_BY_OTHER}</option>
          </select>
          {block.approvedBy === APPROVED_BY_OTHER && (
            <input
              type="text"
              value={block.approvedByOther}
              onChange={(e) => onChange({ approvedByOther: e.target.value })}
              className="input-base mt-2"
              placeholder="Approver’s name"
              aria-label="Other approver name"
              autoFocus
            />
          )}
        </div>
      </div>
    </div>
  )
}

/** Delete control, shared by the view page. Kept here so the register's
 *  destructive action lives beside the form that creates it. */
export function DeleteEntryButton({ id }: { id: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function handleDelete() {
    if (!confirm('Delete this register entry? This cannot be undone.')) return
    setBusy(true)
    try {
      await printingLabelsApi.remove(id)
      router.push('/printing-label')
    } catch (err: any) {
      alert(err.message || 'Failed to delete entry')
      setBusy(false)
    }
  }

  return (
    <button onClick={handleDelete} disabled={busy} className="btn-base btn-outline action-btn-red">
      <Trash2 className="h-4 w-4" />
      Delete
    </button>
  )
}
