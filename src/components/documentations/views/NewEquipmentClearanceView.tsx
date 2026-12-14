'use client'

import { Badge, Empty, SubHeading, asArray, isBlank, text } from './viewParts'

interface CheckRow {
  section?: string
  item?: string
  yes?: boolean
  no?: boolean
  action_required?: string
}

const answerOf = (r: CheckRow): 'Yes' | 'No' | '' => (r.yes ? 'Yes' : r.no ? 'No' : '')

/**
 * New Equipment Clearance `checklist`: grouped by section, each item with a
 * Yes/No badge and its action required. The generic table showed the two
 * booleans as separate "true"/"false" columns.
 */
export default function NewEquipmentClearanceView({ value }: { value: unknown }) {
  const rows = asArray<CheckRow>(value)
  if (rows.length === 0) return <Empty>No checklist recorded.</Empty>

  const sections: { name: string; items: CheckRow[] }[] = []
  for (const r of rows) {
    const name = text(r.section) || 'Checklist'
    let s = sections.find((x) => x.name === name)
    if (!s) sections.push((s = { name, items: [] }))
    s.items.push(r)
  }

  return (
    <div className="space-y-5">
      {sections.map((s) => {
        const yes = s.items.filter((r) => answerOf(r) === 'Yes').length
        const no = s.items.filter((r) => answerOf(r) === 'No').length
        return (
          <section key={s.name} className="space-y-2">
            <SubHeading aside={`Yes ${yes} · No ${no} · of ${s.items.length}`}>{s.name}</SubHeading>
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {s.items.map((r, i) => (
                <li key={i} className="px-3 py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-sm text-gray-800">{text(r.item) || '—'}</p>
                    <div className="shrink-0">
                      <Badge value={answerOf(r)} />
                    </div>
                  </div>
                  {!isBlank(r.action_required) && (
                    <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                      <span className="font-semibold">Action required:</span> {text(r.action_required)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
