'use client'

import { Badge, Empty, Fields, Sig, SubHeading, Val, asArray, fmtDate, isBlank, scopeOf, text } from './viewParts'

type Row = Record<string, any>

/** Same tool and parameter order as the form and the printed sheet. */
const TOOLS = ['SIEVES', 'SCOOPS', 'Scissors/Knife', 'SS BOWLS', 'SS GLASS', 'HAND MAGNET', 'Gloves']
const PARAMS: { key: string; label: string; status?: boolean }[] = [
  { key: 'Quantity Issued', label: 'Qty issued' },
  { key: 'Condition at issuance', label: 'Condition at issue', status: true },
  { key: 'Quantity Received', label: 'Qty received' },
  { key: 'Condition when Received', label: 'Condition at receipt', status: true },
  { key: 'Cleaning up Starting of production + after each product Change', label: 'Cleaning (start + each change)', status: true },
]

/**
 * Production Tool Issuance `tool_matrix`: per date, a tools × parameters table
 * (quantities as numbers, conditions / cleaning as badges) with the day's
 * remark and sign-offs. The generic renderer printed `data` as JSON.
 */
export default function ProductionToolIssuanceView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const blocks = asArray(record?.tool_matrix)
  if (blocks.length === 0) return <Empty>No tool issuance recorded.</Empty>

  return (
    <div className="space-y-6">
      {blocks.map((b, bi) => {
        const data: Record<string, Record<string, string>> = b?.data && typeof b.data === 'object' ? b.data : {}
        // Tools on the format first, then any others the record carries.
        const extraTools = Array.from(new Set(Object.values(data).flatMap((m) => Object.keys(m ?? {})))).filter(
          (t) => !TOOLS.includes(t),
        )
        const tools = [...TOOLS, ...extraTools].filter((t) => PARAMS.some((p) => !isBlank(data[p.key]?.[t])))
        return (
          <section key={bi} className="space-y-3">
            {blocks.length > 1 || !isBlank(b?.date) ? (
              <SubHeading>{fmtDate(b?.date) || `Entry ${bi + 1}`}</SubHeading>
            ) : null}
            {tools.length === 0 ? (
              <Empty>No tools recorded.</Empty>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="sticky left-0 z-10 border-b border-r border-gray-200 bg-gray-50 px-2 py-2 text-left font-semibold">Tool</th>
                      {PARAMS.map((p) => (
                        <th key={p.key} title={p.key} className="border-b border-gray-200 px-2 py-2 text-center font-semibold">
                          {p.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {tools.map((t) => (
                      <tr key={t}>
                        <td className="sticky left-0 z-10 whitespace-nowrap border-r border-gray-200 bg-white px-2 py-1.5 font-medium text-gray-800">
                          {t}
                        </td>
                        {PARAMS.map((p) => (
                          <td key={p.key} className="px-2 py-1.5 text-center">
                            {p.status ? <Badge value={data[p.key]?.[t]} /> : <Val v={data[p.key]?.[t]} />}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Fields
              items={[
                { label: 'Remark', value: text(b?.remark) },
                { label: 'Checked by', value: b?.checked_by, render: <Sig name={b?.checked_by} warehouse={warehouse} /> },
                { label: 'Verified by', value: b?.verified_by, render: <Sig name={b?.verified_by} warehouse={warehouse} /> },
              ]}
            />
          </section>
        )
      })}
    </div>
  )
}
