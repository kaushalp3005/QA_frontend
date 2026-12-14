'use client'

import { Fragment } from 'react'
import { Dash, Empty, Sig, Stat, asArray, isBlank, pick, scopeOf, text } from './viewParts'

type Row = Record<string, any>

/**
 * The ten checks, grouped as on the paper format. `keys` lists the field name
 * first, then older names some records were saved under.
 */
const GROUPS: { title: string; cols: { keys: string[]; short: string; label: string }[] }[] = [
  {
    title: 'Injury / infectious diseases',
    cols: [
      { keys: ['respiratory'], short: 'Resp. / fever / GI', label: 'Respiratory, Fever/Gastrointestinal' },
      { keys: ['skin_disease', 'skin'], short: 'Skin', label: 'Skin Disease / Burned Skin' },
      { keys: ['wounds'], short: 'Wounds', label: 'Wounds / cuts' },
      { keys: ['ear_nose_throat', 'ent'], short: 'ENT', label: 'Ear, nose and throat infection' },
    ],
  },
  {
    title: 'Personal cleanliness',
    cols: [
      { keys: ['gowning'], short: 'Gowning', label: 'Gowning: Apron, Gloves, Footwear, Mask' },
      { keys: ['hand_hygiene'], short: 'Hand hyg.', label: 'Hand Hygiene' },
      { keys: ['nails'], short: 'Nails', label: 'Nails Trimmed / No Nail paint' },
      { keys: ['clean_shaven'], short: 'Shaven', label: 'Clean Shaven / Trim hairs (Male)' },
    ],
  },
  {
    title: 'Personal belongings',
    cols: [
      { keys: ['hair_pins', 'no_pins'], short: 'Jewellery', label: 'Hair/Nose & Ear Pins, Rings, Bangles, Anklets, bindi, accessories, Mehandi' },
      { keys: ['tobacco', 'no_tobacco'], short: 'Tobacco', label: 'Cigarettes, Tobacco, Pan Masala & Chewing Gums' },
    ],
  },
]

const CHECKS = GROUPS.flatMap((g) => g.cols)

/*
 * The marks are shown as recorded, without a pass/fail colour: the plants read
 * them differently — W202 ticks every column that is in order, while A185 puts
 * ✕ under the disease and belongings columns to mean "none". Colouring ✕ red
 * would flag every A185 employee.
 */
function Mark({ v }: { v: unknown }) {
  const s = text(v)
  if (!s) return <span className="text-gray-300">·</span>
  if (s === '✓' || s === '✔') return <span className="font-bold text-green-700">✓</span>
  if (s === '✕' || s === '✗' || s === '✘' || s.toLowerCase() === 'x') return <span className="font-bold text-gray-500">✕</span>
  return <span className="text-gray-700">{s}</span>
}

export default function PersonalHygieneView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const rows = asArray(record?.rows).filter((r) => !isBlank(r?.name) || CHECKS.some((c) => !isBlank(pick(r, ...c.keys))))
  if (rows.length === 0) return <Empty>No employees recorded.</Empty>

  const showSign = rows.some((r) => !isBlank(r.employee_sign))
  const actions = rows.filter((r) => !isBlank(r.corrective_action))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Employees" value={rows.length} />
        <Stat label="Corrective actions" value={actions.length} tone={actions.length ? 'warn' : 'plain'} />
      </div>

      {actions.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-inset ring-amber-600/20">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Corrective actions</p>
          <ul className="mt-1.5 space-y-1 text-sm text-amber-900">
            {actions.map((r, i) => (
              <li key={i}>
                <span className="font-medium">{text(r.name) || 'Unnamed'}:</span> {text(r.corrective_action)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full border-separate border-spacing-0 text-xs">
          <thead className="bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500">
            <tr>
              <th rowSpan={2} className="sticky left-0 z-20 min-w-[130px] border-b border-r border-gray-200 bg-gray-50 px-2 py-2 text-left font-semibold">
                Employee
              </th>
              {GROUPS.map((g) => (
                <th key={g.title} colSpan={g.cols.length} className="border-b border-l border-gray-200 px-2 py-1.5 text-center font-semibold">
                  {g.title}
                </th>
              ))}
              {showSign && (
                <th rowSpan={2} className="border-b border-l border-gray-200 px-2 py-2 text-center font-semibold">
                  Sign
                </th>
              )}
            </tr>
            <tr>
              {GROUPS.map((g) => (
                <Fragment key={g.title}>
                  {g.cols.map((c, ci) => (
                    <th
                      key={c.short}
                      title={c.label}
                      className={`min-w-[52px] border-b border-gray-200 px-1 py-1.5 text-center font-medium normal-case tracking-normal ${ci === 0 ? 'border-l' : ''}`}
                    >
                      {c.short}
                    </th>
                  ))}
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={isBlank(r.corrective_action) ? '' : 'bg-amber-50/60'}>
                <td className="sticky left-0 z-10 border-b border-r border-gray-200 bg-white px-2 py-1.5 font-medium text-gray-800">
                  <span className="mr-1 text-[10px] text-gray-400">{i + 1}.</span>
                  {text(r.name) || <Dash />}
                </td>
                {GROUPS.map((g) => (
                  <Fragment key={g.title}>
                    {g.cols.map((c, ci) => (
                      <td key={c.short} className={`border-b border-gray-100 px-1 py-1.5 text-center ${ci === 0 ? 'border-l border-l-gray-200' : ''}`}>
                        <Mark v={pick(r, ...c.keys)} />
                      </td>
                    ))}
                  </Fragment>
                ))}
                {showSign && (
                  <td className="border-b border-l border-gray-200 px-2 py-1 text-center">
                    <Sig name={r.employee_sign} warehouse={warehouse} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="text-[11px] text-gray-500">
        <summary className="cursor-pointer select-none">
          Marks are shown as recorded on the sheet (✓ / ✕, · = not marked). Column key
        </summary>
        <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
          {CHECKS.map((c) => (
            <div key={c.short} className="flex gap-1.5">
              <dt className="shrink-0 font-semibold text-gray-700">{c.short}:</dt>
              <dd>{c.label}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  )
}
