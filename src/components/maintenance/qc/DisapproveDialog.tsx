'use client'

import { useEffect, useState } from 'react'
import { Button, Field, Modal, Textarea } from '@/components/maintenance/ui'
import { useT } from '@/lib/maintenance/i18n'

export const REASON_MIN = 4
export const REASON_MAX = 500

export const isValidReason = (r: string) => {
  const n = r.trim().length
  return n >= REASON_MIN && n <= REASON_MAX
}

/** Reason prompt for a QC disapproval (QcTicketDetailScreen.ConfirmDisapproveDialog
 *  and the QcChecklistSheet "Disapprove — reason" dialog). 4–500 chars, trimmed. */
export function DisapproveDialog({
  open,
  title,
  message,
  label,
  placeholder,
  confirmLabel = 'Disapprove',
  submitting,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message?: string
  label: string
  placeholder?: string
  confirmLabel?: string
  submitting?: boolean
  onConfirm: (reason: string) => void
  onClose: () => void
}) {
  const t = useT()
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) setReason('')
  }, [open])

  const len = reason.trim().length
  const valid = isValidReason(reason)
  const showError = reason.length > 0 && !valid

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={t(title)}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => onConfirm(reason)} disabled={!valid} loading={submitting}>
            {t(confirmLabel)}
          </Button>
        </>
      }
    >
      {message && <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-300">{t(message)}</p>}
      <Field
        label={t(label)}
        required
        error={
          showError
            ? t('{len} / {max} — reason must be {min}–{max} characters.', { len, min: REASON_MIN, max: REASON_MAX })
            : null
        }
        hint={`${len} / ${REASON_MAX}`}
      >
        <Textarea
          rows={4}
          value={reason}
          maxLength={REASON_MAX}
          placeholder={placeholder ? t(placeholder) : undefined}
          onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
          autoFocus
        />
      </Field>
    </Modal>
  )
}
