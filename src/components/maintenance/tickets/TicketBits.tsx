'use client'

import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import clsx from 'clsx'
import { Badge, type Tone } from '@/components/maintenance/ui'
import { TICKET_STATUS_LABEL, assetWithArea, ticketStatus, type TicketStatus, type WaTicket } from '@/lib/maintenance/api/tickets'
import { useT, type TFunc } from '@/lib/maintenance/i18n'

/** ticketAge() / fmtRelative() text ("just now" / "45s ago" / "12m ago" / "2h ago" / "3d ago") in the current language. */
export function translateAge(age: string, t: TFunc): string {
  if (age === 'just now') return t('just now')
  const m = /^(\d+)([smhd]) ago$/.exec(age)
  if (!m) return age
  const n = m[1]
  if (m[2] === 's') return t('{n}s ago', { n })
  if (m[2] === 'm') return t('{n}m ago', { n })
  if (m[2] === 'h') return t('{n}h ago', { n })
  return t('{n}d ago', { n })
}

/** assetWithArea() with its "Unspecified asset" fallback translated (asset / area are data). */
export function assetLabel(x: Pick<WaTicket, 'asset' | 'area'>, t: TFunc): string {
  const s = assetWithArea(x)
  return s === 'Unspecified asset' ? t(s) : s
}

const TONE: Record<TicketStatus, Tone> = {
  OPEN: 'red',
  ACKNOWLEDGED: 'amber',
  RESOLVED: 'green',
}

export function TicketStatusBadge({ status }: { status: string | null | undefined }) {
  const s = ticketStatus(status)
  return <Badge tone={TONE[s]}>{TICKET_STATUS_LABEL[s]}</Badge>
}

/** Ticket photo. The S3 URLs expire after 45 days, so a history ticket can 404 —
 *  a failed or missing photo falls back to an icon rather than an empty gap. */
export function TicketPhoto({
  url,
  variant,
}: {
  url: string | null | undefined
  /** thumb = 56px list thumbnail, hero = full-width detail photo */
  variant: 'thumb' | 'hero'
}) {
  const t = useT()
  const [failed, setFailed] = useState(false)
  const box =
    variant === 'thumb'
      ? 'h-14 w-14 shrink-0 rounded-lg'
      : 'h-60 w-full rounded-xl sm:h-80'

  if (!url || failed)
    return (
      <div
        className={clsx(
          box,
          'flex flex-col items-center justify-center gap-1 bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500',
        )}
      >
        <ImageOff className="h-5 w-5" />
        {variant === 'hero' && <span className="text-xs">{t('No photo')}</span>}
      </div>
    )

  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={t('Ticket photo')}
      onError={() => setFailed(true)}
      className={clsx(box, 'bg-zinc-100 object-cover dark:bg-zinc-800', variant === 'hero' && 'object-contain')}
    />
  )
  return variant === 'hero' ? (
    <a href={url} target="_blank" rel="noreferrer" title={t('Open full photo')} className="block">
      {img}
    </a>
  ) : (
    img
  )
}
