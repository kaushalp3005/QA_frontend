'use client'

import { Badge, DataTable, Empty, Sig, Stat, Val, asArray, fmtTime, isBlank, scopeOf, text, toneOf, type Column } from './viewParts'

type Row = Record<string, any>

const num = (v: unknown): number | null => {
  const s = text(v).replace(/[^\d.\-]/g, '')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/** Every non-blank value of `key` across the rows is the same one. */
const sameAll = (rows: Row[], key: string): string | null => {
  const vals = Array.from(new Set(rows.map((r) => text(r?.[key])).filter(Boolean)))
  return vals.length === 1 ? vals[0] : vals.length === 0 ? '' : null
}

/**
 * Product Weight & Sealing Check `rows`: a summary of the samples (count, net
 * and gross ranges, sealing / deviation issues, any net weight under the
 * declared weight less the permissible error), then the samples themselves.
 * When one person checked and one verified every sample — the usual case — the
 * two signatures are shown once instead of on every row.
 */
export default function ProductWeightCheckView({ record }: { record: Row }) {
  const warehouse = scopeOf(record)
  const rows = asArray(record?.rows).filter((r) =>
    ['time', 'net_weight', 'observed_gross_weight', 'packing_material_weight', 'sealing_check', 'deviations_noted'].some((k) => !isBlank(r?.[k])),
  )
  if (rows.length === 0) return <Empty>No samples recorded.</Empty>

  const declared = num(record?.declared_net_weight_gms)
  const permissible = num(record?.permissible_error_gms) ?? 0
  const minNet = declared != null ? declared - permissible : null
  const underweight = (r: Row) => {
    const n = num(r?.net_weight)
    return minNet != null && n != null && n < minNet
  }

  const nets = rows.map((r) => num(r.net_weight)).filter((n): n is number => n != null)
  const grosses = rows.map((r) => num(r.observed_gross_weight)).filter((n): n is number => n != null)
  const range = (xs: number[]) =>
    xs.length === 0 ? '—' : Math.min(...xs) === Math.max(...xs) ? fmtNum(xs[0]) : `${fmtNum(Math.min(...xs))}–${fmtNum(Math.max(...xs))}`
  const sealIssues = rows.filter((r) => toneIsBad(r.sealing_check)).length
  const devIssues = rows.filter((r) => devIsBad(r.deviations_noted)).length
  const under = rows.filter(underweight).length

  const checkedOnce = sameAll(rows, 'checked_by')
  const verifiedOnce = sameAll(rows, 'verified_by')

  const columns: Column<Row>[] = [
    { key: 'sr', label: '#', value: (_r, i) => i + 1, render: (_r, i) => <span className="text-gray-500">{i + 1}</span>, hideInCard: true },
    { key: 'time', label: 'Time', render: (r) => <Val v={fmtTime(r.time)} />, hideInCard: true },
    { key: 'packing_material_weight', label: 'Pack. mat. (g)', align: 'right' },
    {
      key: 'net_weight',
      label: 'Net wt (g)',
      align: 'right',
      render: (r) => <Val v={r.net_weight} className={underweight(r) ? 'font-semibold text-red-700' : 'font-semibold'} />,
    },
    { key: 'observed_gross_weight', label: 'Gross wt (g)', align: 'right' },
    {
      key: 'deviations_noted',
      label: 'Deviation',
      align: 'center',
      // "No" here reads as "no deviation", so only "Not OK" is red.
      render: (r) => <Badge value={r.deviations_noted} tone={devIsBad(r.deviations_noted) ? 'bad' : toneOf(r.deviations_noted) === 'bad' ? 'plain' : undefined} />,
    },
    { key: 'sealing_check', label: 'Sealing', align: 'center', render: (r) => <Badge value={r.sealing_check} /> },
    { key: 'n2_percent', label: 'N₂ %', align: 'center', hideIfEmpty: true },
    ...(checkedOnce === null
      ? [{ key: 'checked_by', label: 'Checked by', align: 'center', render: (r: Row) => <Sig name={r.checked_by} warehouse={warehouse} /> } as Column<Row>]
      : []),
    ...(verifiedOnce === null
      ? [{ key: 'verified_by', label: 'Verified by', align: 'center', render: (r: Row) => <Sig name={r.verified_by} warehouse={warehouse} /> } as Column<Row>]
      : []),
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Samples" value={rows.length} />
        <Stat
          label="Declared net (g)"
          value={declared != null ? `${fmtNum(declared)}${permissible ? ` ± ${fmtNum(permissible)}` : ''}` : '—'}
        />
        <Stat label="Net wt (g)" value={range(nets)} />
        <Stat label="Gross wt (g)" value={range(grosses)} />
        <Stat label="Below declared − error" value={under} tone={under ? 'bad' : 'ok'} />
        <Stat label="Sealing / deviation issues" value={`${sealIssues} / ${devIssues}`} tone={sealIssues || devIssues ? 'bad' : 'ok'} />
      </div>

      {(checkedOnce || verifiedOnce) && (
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {checkedOnce !== null && (
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Checked by (all samples)</p>
              <Sig name={checkedOnce} warehouse={warehouse} size="md" />
            </div>
          )}
          {verifiedOnce !== null && (
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Verified by (all samples)</p>
              <Sig name={verifiedOnce} warehouse={warehouse} size="md" />
            </div>
          )}
        </div>
      )}

      <DataTable
        rows={rows}
        columns={columns}
        stickyFirst
        cards
        cardTitle={(r, i) => (
          <span>
            Sample {i + 1}
            {text(r.time) && <span className="ml-2 font-normal text-gray-500">{fmtTime(r.time)}</span>}
          </span>
        )}
        rowTone={(r) => (underweight(r) || toneIsBad(r.sealing_check) || devIsBad(r.deviations_noted) ? 'bad' : undefined)}
      />
    </div>
  )
}

/** Sealing check: "No" / "Not OK" is a failed seal. */
function toneIsBad(v: unknown) {
  const s = text(v).toLowerCase()
  return s === 'no' || s === 'not ok' || s === 'notok' || s === 'nok'
}

/** Deviations noted: only "Not OK" is a deviation ("No" means none noted). */
function devIsBad(v: unknown) {
  const s = text(v).toLowerCase()
  return s === 'not ok' || s === 'notok' || s === 'nok'
}
