'use client'

import {
  A185_FLOOR_EQUIPMENT,
  A185_OVERALL_EQUIPMENT,
  A185_OVERALL_KEY,
  MONTH_LABELS,
  W202_FLOOR_EQUIPMENT,
  isOverallFloor,
} from '@/config/equipmentCleaningFloors'
import { Dash, Field, Sign, SubHeading, TONE_CLS, TextBlock, isBlank, toneOf, type Row } from './viewKit'

/*
 * Equipment Cleaning & Sanitation — `grid` holds, per floor, an equipment ×
 * day matrix of Before / After production marks (✓ / ✕), per-day sign-offs
 * and per-floor notes:
 *
 *   grid.cellsByFloor[floor][equipment][day] = { B, A }
 *   grid.daySigsByFloor[floor][day]          = { checkedBy, verifiedBy }
 *   grid.notesByFloor[floor]                 = { observations, correctiveAction }
 *   grid.selectedDates                       = [1, 2, …]
 *   grid.overall (A185 "Ideal machine")      = { year, cells[eq][month], sigs[month] }
 *
 * Older records stored one flat grid (grid.cells / grid.daySigs); it is split
 * across floors by equipment, the same way the print page does.
 */

type BA = { B?: string; A?: string }
type Sig = { checkedBy?: string; verifiedBy?: string }

interface FloorData {
  floor: string
  equipment: string[]
  cells: Record<string, Record<string, BA>>
  sigs: Record<string, Sig>
  notes?: { observations?: string; correctiveAction?: string }
}

const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {})

const cellOf = (cells: FloorData['cells'], eq: string, day: number): BA => obj(cells[eq])[String(day)] ?? {}

function daysInMonth(month: unknown): number {
  const m = /^(\d{4})-(\d{2})/.exec(String(month ?? ''))
  return m ? new Date(Number(m[1]), Number(m[2]), 0).getDate() : 31
}

function hasAnyMark(cells: FloorData['cells']): boolean {
  return Object.values(cells).some((days) => Object.values(obj(days)).some((c: any) => !isBlank(c?.B) || !isBlank(c?.A)))
}

function buildFloors(record: Row): FloorData[] {
  const isA185 = record?.warehouse === 'A185'
  const floorEq: Record<string, string[]> = isA185 ? A185_FLOOR_EQUIPMENT : W202_FLOOR_EQUIPMENT
  const known = Object.keys(floorEq).filter((f) => f !== 'Other / All')
  const grid = obj(record?.grid)
  const notesByFloor = obj(grid.notesByFloor)

  if (grid.cellsByFloor && typeof grid.cellsByFloor === 'object') {
    const byFloor = obj(grid.cellsByFloor)
    const sigsByFloor = obj(grid.daySigsByFloor)
    const extras = Object.keys(byFloor).filter(
      (f) => f.trim() && !known.includes(f) && !isOverallFloor(f) && hasAnyMark(obj(byFloor[f]))
    )
    return [...known, ...extras].map((floor) => {
      const cells = obj(byFloor[floor])
      const listed = floorEq[floor] ?? []
      const unlisted = Object.keys(cells).filter((eq) => !listed.includes(eq) && hasAnyMark({ [eq]: cells[eq] }))
      return {
        floor,
        equipment: [...listed, ...unlisted],
        cells,
        sigs: obj(sigsByFloor[floor]),
        notes: notesByFloor[floor],
      }
    })
  }

  // Legacy flat grid.
  const flat = obj(grid.cells)
  const flatSigs = obj(grid.daySigs)
  const floor = String(record?.area ?? '').trim()
  if (floorEq[floor]) {
    return [{ floor, equipment: floorEq[floor], cells: flat, sigs: flatSigs, notes: notesByFloor[floor] }]
  }
  return known.map((f) => ({
    floor: f,
    equipment: floorEq[f],
    cells: Object.fromEntries(floorEq[f].filter((eq) => flat[eq]).map((eq) => [eq, flat[eq]])),
    sigs: flatSigs,
    notes: notesByFloor[f],
  }))
}

/** Distinct signatories in a day → sign-off map, with how many days each signed. */
function signers(sigs: Record<string, Sig>, key: keyof Sig, days: number[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const d of days) {
    const name = String(sigs[String(d)]?.[key] ?? '').trim()
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return Array.from(counts.entries())
}

function Mark({ v }: { v?: string }) {
  if (isBlank(v)) return <span className="inline-block w-3.5 text-center text-ink-200">·</span>
  const t = toneOf(v)
  return (
    <span
      className={`inline-flex h-4 w-3.5 items-center justify-center rounded-sm text-[10px] font-bold ${
        t === 'good' ? 'text-success-700' : t === 'bad' ? 'bg-danger-50 text-danger-700' : 'text-ink-500'
      }`}
    >
      {String(v)}
    </span>
  )
}

function SignOff({ label, list, total, warehouse }: { label: string; list: [string, number][]; total: number; warehouse: unknown }) {
  return (
    <Field label={label}>
      {list.length ? (
        <span className="flex flex-wrap items-end gap-x-3 gap-y-1">
          {list.map(([name, n]) => (
            <span key={name} className="inline-flex items-end gap-1">
              <Sign name={name} warehouse={warehouse} />
              <span className="text-[10px] text-ink-400">
                {n}/{total} days
              </span>
            </span>
          ))}
        </span>
      ) : (
        <Dash />
      )}
    </Field>
  )
}

function FloorPanel({ data, days, warehouse }: { data: FloorData; days: number[]; warehouse: unknown }) {
  let filled = 0
  let bad = 0
  for (const eq of data.equipment) {
    for (const d of days) {
      const c = cellOf(data.cells, eq, d)
      for (const v of [c.B, c.A]) {
        if (isBlank(v)) continue
        filled += 1
        if (toneOf(v) === 'bad') bad += 1
      }
    }
  }
  const total = data.equipment.length * days.length * 2
  const empty = filled === 0
  const checked = signers(data.sigs, 'checkedBy', days)
  const verified = signers(data.sigs, 'verifiedBy', days)
  const obs = data.notes?.observations
  const ca = data.notes?.correctiveAction

  return (
    <details open={!empty} className="group rounded-lg border border-cream-300 bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="text-sm font-semibold text-ink-700">
          <span className="mr-1 inline-block text-ink-400 transition-transform group-open:rotate-90">›</span>
          {data.floor}
          <span className="ml-2 text-[11px] font-normal text-ink-400">{data.equipment.length} equipment</span>
        </span>
        <span className="flex flex-wrap gap-1.5 text-[11px]">
          {empty ? (
            <span className={`rounded-full px-2 py-0.5 ring-1 ring-inset ${TONE_CLS.na}`}>No entries</span>
          ) : (
            <>
              <span className={`rounded-full px-2 py-0.5 ring-1 ring-inset ${TONE_CLS.neutral}`}>
                {filled}/{total} marks
              </span>
              <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset ${bad ? TONE_CLS.bad : TONE_CLS.good}`}>
                {bad ? `${bad} ✕` : 'No ✕'}
              </span>
            </>
          )}
        </span>
      </summary>

      {!empty && (
        <div className="border-t border-cream-200 px-3 pb-3 pt-2">
          <p className="mb-1.5 text-[11px] text-ink-400">Each day shows B · A (before · after production). Scroll sideways for more days.</p>
          <div className="max-h-[70vh] overflow-auto rounded-md border border-cream-200">
            <table className="border-separate border-spacing-0 text-[11px]">
              <thead className="sticky top-0 z-20">
                <tr>
                  <th className="sticky left-0 z-30 min-w-[130px] border-b border-r border-cream-300 bg-cream-50 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-ink-500 sm:min-w-[180px]">
                    Equipment
                  </th>
                  {days.map((d) => (
                    <th key={d} className="min-w-[34px] border-b border-cream-300 bg-cream-50 px-0.5 py-1.5 text-center text-[10px] font-semibold text-ink-500">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.equipment.map((eq, i) => (
                  <tr key={eq} className="group/row">
                    <td className="sticky left-0 z-10 border-b border-r border-cream-200 bg-white px-2 py-1 text-ink-700 group-hover/row:bg-cream-50">
                      <span className="mr-1 text-[10px] text-ink-400">{i + 1}.</span>
                      {eq}
                    </td>
                    {days.map((d) => {
                      const c = cellOf(data.cells, eq, d)
                      return (
                        <td
                          key={d}
                          title={`${eq} — day ${d}: before ${c.B || '—'}, after ${c.A || '—'}`}
                          className="whitespace-nowrap border-b border-l border-cream-100 px-0.5 py-1 text-center"
                        >
                          <Mark v={c.B} />
                          <Mark v={c.A} />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
            <SignOff label="Checked by" list={checked} total={days.length} warehouse={warehouse} />
            <SignOff label="Verified by" list={verified} total={days.length} warehouse={warehouse} />
            {!isBlank(obs) && (
              <Field label="Observations">
                <TextBlock value={obs} />
              </Field>
            )}
            {!isBlank(ca) && (
              <Field label="Corrective action">
                <TextBlock value={ca} />
              </Field>
            )}
          </dl>
        </div>
      )}
    </details>
  )
}

function OverallPanel({ record }: { record: Row }) {
  const overall = obj(obj(record?.grid).overall)
  const cells = obj(overall.cells)
  const sigs = obj(overall.sigs)
  const equipment = [...A185_OVERALL_EQUIPMENT, ...Object.keys(cells).filter((eq) => !A185_OVERALL_EQUIPMENT.includes(eq))]
  const months = MONTH_LABELS.map((label, i) => ({ label, m: i + 1 }))
  const notes = obj(obj(record?.grid).notesByFloor)[A185_OVERALL_KEY] ?? obj(obj(record?.grid).notesByFloor)['Overall']

  return (
    <section>
      <SubHeading right={overall.year ? `Year ${overall.year}` : undefined}>{A185_OVERALL_KEY} — monthly check</SubHeading>
      <div className="overflow-x-auto rounded-lg border border-cream-300">
        <table className="w-full border-separate border-spacing-0 text-[11px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 min-w-[150px] border-b border-r border-cream-300 bg-cream-50 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                Equipment
              </th>
              {months.map(({ label }) => (
                <th key={label} className="min-w-[38px] border-b border-cream-300 bg-cream-50 px-1 py-1.5 text-center text-[10px] font-semibold text-ink-500">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {equipment.map((eq) => (
              <tr key={eq}>
                <td className="sticky left-0 z-10 border-b border-r border-cream-200 bg-white px-2 py-1 text-ink-700">{eq}</td>
                {months.map(({ m, label }) => {
                  const v = obj(cells[eq])[String(m)]
                  return (
                    <td key={label} className="border-b border-l border-cream-100 px-1 py-1 text-center">
                      <Mark v={v} />
                    </td>
                  )
                })}
              </tr>
            ))}
            {(['checkedBy', 'verifiedBy'] as const).map((k) => (
              <tr key={k}>
                <td className="sticky left-0 z-10 border-b border-r border-cream-200 bg-cream-50 px-2 py-1 font-semibold text-ink-500">
                  {k === 'checkedBy' ? 'Checked by' : 'Verified by'}
                </td>
                {months.map(({ m, label }) => {
                  const name = String(obj(sigs[String(m)])[k] ?? '').trim()
                  return (
                    <td key={label} className="border-b border-l border-cream-100 bg-cream-50/60 px-0.5 py-1 text-center">
                      {name ? <Sign name={name} warehouse={record?.warehouse} /> : <span className="text-ink-200">·</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(!isBlank(notes?.observations) || !isBlank(notes?.correctiveAction)) && (
        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Field label="Observations">
            <TextBlock value={notes?.observations} />
          </Field>
          <Field label="Corrective action">
            <TextBlock value={notes?.correctiveAction} />
          </Field>
        </dl>
      )}
    </section>
  )
}

export default function EquipmentCleaningView({ record }: { record: Row }) {
  const grid = obj(record?.grid)
  const floors = buildFloors(record)
  const days: number[] =
    Array.isArray(grid.selectedDates) && grid.selectedDates.length
      ? grid.selectedDates.map(Number).filter((n: number) => !Number.isNaN(n))
      : Array.from({ length: daysInMonth(record?.month || grid.record_date) }, (_, i) => i + 1)
  const hasOverall = record?.warehouse === 'A185' && Object.keys(obj(obj(grid.overall).cells)).length > 0
  const anyFloorNotes = floors.some((f) => !isBlank(f.notes?.observations) || !isBlank(f.notes?.correctiveAction))

  return (
    <div className="space-y-3">
      {floors.map((f) => (
        <FloorPanel key={f.floor} data={f} days={days} warehouse={record?.warehouse} />
      ))}
      {hasOverall && <OverallPanel record={record} />}
      {/* Records without per-floor notes keep theirs in the plain columns. */}
      {!anyFloorNotes && (!isBlank(record?.observations) || !isBlank(record?.corrective_action)) && (
        <dl className="grid grid-cols-1 gap-2 rounded-lg border border-cream-300 bg-white p-3 sm:grid-cols-2">
          <Field label="Observations">
            <TextBlock value={record?.observations} />
          </Field>
          <Field label="Corrective action">
            <TextBlock value={record?.corrective_action} />
          </Field>
        </dl>
      )}
    </div>
  )
}
