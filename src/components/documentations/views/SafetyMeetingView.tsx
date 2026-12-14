'use client'

import { Badge, Empty, Sig, asArray, isBlank, scopeOf, text } from './viewParts'

type Row = Record<string, any>

/** Attendees: name and designation with their signature, two columns from sm up. */
function Attendees({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const rows = asArray(record?.attendees).filter((a) => !isBlank(a?.name) || !isBlank(a?.designation))
  if (rows.length === 0) return <Empty>No attendees recorded.</Empty>
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500">
        {rows.length} attendee{rows.length === 1 ? '' : 's'}
      </p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map((a, i) => (
          <li key={i} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-900">{text(a.name) || '—'}</p>
              <p className="truncate text-xs text-gray-500">{text(a.designation) || '—'}</p>
            </div>
            <div className="shrink-0 text-xs">
              {isBlank(a.signature) ? <span className="text-gray-300">unsigned</span> : <Sig name={a.signature} warehouse={warehouse} />}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Agenda topics: one card each, keeping the minutes' line breaks. */
function Topics({ record }: { record: Row }) {
  const rows = asArray(record?.topics).filter((t) => !isBlank(t?.topic) || !isBlank(t?.discussion))
  if (rows.length === 0) return <Empty>No topics recorded.</Empty>
  return (
    <ol className="space-y-3">
      {rows.map((t, i) => (
        <li key={i} className="rounded-lg border border-gray-200 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 flex-1 whitespace-pre-line text-sm font-semibold text-gray-900">
              <span className="mr-1.5 font-normal text-gray-400">{i + 1}.</span>
              {text(t.topic) || '—'}
            </p>
            {!isBlank(t.type) && <Badge tone="plain">{text(t.type)}</Badge>}
          </div>
          <div className="mt-2 whitespace-pre-line text-sm text-gray-700">
            {isBlank(t.discussion) ? <span className="text-gray-400">No discussion noted.</span> : text(t.discussion)}
          </div>
          {!isBlank(t.responsible) && (
            <p className="mt-2 text-xs text-gray-500">
              <span className="font-semibold uppercase tracking-wide">Responsible:</span> {text(t.responsible)}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}

/** Safety meeting panels by field; null for any other key. */
export default function SafetyMeetingView({ field, record }: { field: string; record: Row }) {
  if (field === 'attendees') return <Attendees record={record} />
  if (field === 'topics') return <Topics record={record} />
  return null
}

export const SAFETY_MEETING_PANEL_FIELDS = ['attendees', 'topics']
