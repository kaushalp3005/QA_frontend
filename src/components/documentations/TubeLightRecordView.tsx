"use client";
import { Fragment } from "react";
import {
  TL_CROSS,
  TL_TICK,
  tlDates,
  tlFmtDate,
  tlGroup,
  tlPeriodTitle,
  tlPeriods,
  tlRows,
  tlSignoffAt,
  tlSignoffs,
  type TlPeriod,
} from "@/lib/tube-light";

/**
 * Read-only grid of a saved Tube light Monitoring Record (CFPLA.C4.F.69):
 * location → line → the month's weeks (twelve months on an old yearly record),
 * then the per-week sign-off and notes.
 */
export default function TubeLightRecordView({ record }: { record: Record<string, any> }) {
  const periods = tlPeriods(record);
  const groups = tlGroup(tlRows(record));
  const dates = tlDates(record);
  const signoffs = tlSignoffs(record);
  const crosses = groups.reduce(
    (n, g) => n + g.rows.reduce((k, r) => k + periods.filter((p) => r.marks[p.key] === TL_CROSS).length, 0),
    0,
  );

  const th = "px-2 py-1.5 text-[11px] font-semibold text-ink-500 border border-cream-300 bg-cream-100";
  const td = "px-2 py-1 text-xs border border-cream-300";

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-500">
        <b>{tlPeriodTitle(record)}</b> · {groups.reduce((n, g) => n + g.rows.length, 0)} lines ·{" "}
        <span className={crosses ? "text-danger-600 font-semibold" : ""}>
          {crosses} not working ({TL_CROSS})
        </span>
        {record.status === "draft" && <span className="ml-2 font-semibold text-warning-700">Draft</span>}
      </p>
      <div className="overflow-x-auto">
        <table className="border-collapse w-full">
          <thead>
            <tr>
              <th className={`${th} text-left`}>Location</th>
              <th className={`${th} text-left`}>Description</th>
              <th className={`${th} text-left`}>Number</th>
              {periods.map((p) => (
                <th key={p.key} className={`${th} text-center`}>
                  {p.label}
                  {p.range && <div className="text-[10px] font-normal text-ink-400">{p.range}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.location}>
                {g.rows.map((r, i) => (
                  <tr key={r.id}>
                    {i === 0 && (
                      <td rowSpan={g.rows.length} className={`${td} font-semibold text-ink-600 align-top`}>
                        {g.location}
                      </td>
                    )}
                    <td className={td}>{r.description}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.numbers}</td>
                    {periods.map((p) => (
                      <td
                        key={p.key}
                        className={`${td} text-center font-bold ${
                          r.marks[p.key] === TL_TICK
                            ? "text-success-700"
                            : r.marks[p.key] === TL_CROSS
                              ? "text-danger-600 bg-danger-50"
                              : ""
                        }`}
                      >
                        {r.marks[p.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            {(
              [
                ["Date", (p: TlPeriod) => tlFmtDate(dates[p.key])],
                ["Checked By", (p: TlPeriod) => tlSignoffAt(signoffs, p.key).checkedBy],
                ["Verified By", (p: TlPeriod) => tlSignoffAt(signoffs, p.key).verifiedBy],
              ] as const
            ).map(([label, value]) => (
              <tr key={label}>
                <td colSpan={3} className={`${td} font-semibold text-ink-600 bg-cream-50`}>{label}</td>
                {periods.map((p) => (
                  <td key={p.key} className={`${td} text-center text-[10px]`}>{value(p)}</td>
                ))}
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs font-semibold text-ink-500">Observations / Remarks</p>
          <p className="whitespace-pre-wrap text-ink-700">{record.observations || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-ink-500">Corrective / Preventive Actions</p>
          <p className="whitespace-pre-wrap text-ink-700">{record.corrective_action || "—"}</p>
        </div>
      </div>
    </div>
  );
}
