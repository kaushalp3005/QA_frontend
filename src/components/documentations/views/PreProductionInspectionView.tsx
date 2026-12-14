'use client'

import { Badge, Empty, Sig, SubHeading, asArray, fmtTime, isBlank, pick, scopeOf, text } from './viewParts'

type Row = Record<string, any>

/**
 * Pre-Production Inspection `sections`: one block per area with its line
 * status, inspection / verification times and sign-offs, then each checkpoint
 * with an OK / NOT OK badge and any corrective action. Older records saved some
 * keys in snake_case, which are read too.
 */
export default function PreProductionInspectionView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const sections = asArray(record?.sections)
  if (sections.length === 0) return <Empty>No areas inspected.</Empty>

  return (
    <div className="space-y-6">
      {sections.map((s, si) => {
        const items = asArray(s?.items)
        const ok = items.filter((it) => text(it?.status).toUpperCase() === 'OK').length
        const notOk = items.filter((it) => text(it?.status).toUpperCase() === 'NOT OK').length
        const blank = items.length - ok - notOk
        const lineStatus = pick(s, 'lineStatus', 'line_status')
        return (
          <section key={si} className="space-y-3">
            <SubHeading
              aside={
                <span>
                  <span className="text-green-700">{ok} OK</span>
                  {notOk > 0 && <span className="text-red-700"> · {notOk} not OK</span>}
                  {blank > 0 && <span> · {blank} blank</span>}
                </span>
              }
            >
              {text(s?.area) || `Area ${si + 1}`}
            </SubHeading>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-sm sm:grid-cols-5">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Line status</p>
                <div className="mt-0.5">
                  <Badge value={lineStatus} />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Inspected at</p>
                <p className="mt-0.5 text-gray-900">{fmtTime(s?.timeOfInspection) || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Verified at</p>
                <p className="mt-0.5 text-gray-900">{fmtTime(pick(s, 'timeOfVerification', 'verification_time')) || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Checked by</p>
                <div className="mt-0.5">
                  <Sig name={pick(s, 'checkedBy', 'checked_by')} warehouse={warehouse} />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Verified by</p>
                <div className="mt-0.5">
                  <Sig name={pick(s, 'verifiedBy', 'verified_by')} warehouse={warehouse} />
                </div>
              </div>
            </div>

            {items.length === 0 ? (
              <Empty>No checkpoints.</Empty>
            ) : (
              <ol className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                {items.map((it, i) => {
                  const action = pick(it, 'correctiveAction', 'corrective_action')
                  const bad = text(it?.status).toUpperCase() === 'NOT OK'
                  return (
                    <li key={i} className={`flex gap-3 px-3 py-2.5 ${bad ? 'bg-red-50/50' : ''}`}>
                      <span className="mt-0.5 w-5 shrink-0 text-right text-xs text-gray-400">{text(it?.sr) || i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium text-gray-900">{text(it?.particular) || '—'}</p>
                          <div className="shrink-0">
                            <Badge value={it?.status} />
                          </div>
                        </div>
                        {!isBlank(it?.checkpoint) && <p className="mt-0.5 text-xs leading-snug text-gray-500">{text(it.checkpoint)}</p>}
                        {!isBlank(action) && (
                          <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                            <span className="font-semibold">Corrective action:</span> {text(action)}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        )
      })}
    </div>
  )
}
