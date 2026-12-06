"use client";
import { Fragment } from "react";
import { TL_CROSS, TL_MONTHS, TL_TICK, tlFmtDate, tlGroup, tlMonthDates, tlRows, tlSignoffs } from "@/lib/tube-light";

/**
 * Read-only grid of a saved Tube light Monitoring Record (CFPLA.C4.F.69):
 * location → line → twelve months, then the per-month sign-off and notes.
 */
export default function TubeLightRecordView({ record }: { record: Record<string, any> }) {
  const groups = tlGroup(tlRows(record));
  const dates = tlMonthDates(record);
  const signoffs = tlSignoffs(record);
  const crosses = groups.reduce(
    (n, g) => n + g.rows.reduce((k, r) => k + TL_MONTHS.filter((m) => r.months[m] === TL_CROSS).length, 0),
    0,
  );

  const th = "px-2 py-1.5 text-[11px] font-semibold text-ink-500 border border-cream-300 bg-cream-100";
  const td = "px-2 py-1 text-xs border border-cream-300";

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-500">
        Year <b>{record.year ?? "—"}</b> · {groups.reduce((n, g) => n + g.rows.length, 0)} lines ·{" "}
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
              {TL_MONTHS.map((m) => (
                <th key={m} className={`${th} text-center`}>{m}</th>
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
                    {TL_MONTHS.map((m) => (
                      <td
                        key={m}
                        className={`${td} text-center font-bold ${
                          r.months[m] === TL_TICK ? "text-success-700" : r.months[m] === TL_CROSS ? "text-danger-600 bg-danger-50" : ""
                        }`}
                      >
                        {r.months[m]}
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
                ["Date", (m: (typeof TL_MONTHS)[number]) => tlFmtDate(dates[m])],
                ["Checked By", (m: (typeof TL_MONTHS)[number]) => signoffs[m].checkedBy],
                ["Verified By", (m: (typeof TL_MONTHS)[number]) => signoffs[m].verifiedBy],
              ] as const
            ).map(([label, value]) => (
              <tr key={label}>
                <td colSpan={3} className={`${td} font-semibold text-ink-600 bg-cream-50`}>{label}</td>
                {TL_MONTHS.map((m) => (
                  <td key={m} className={`${td} text-center text-[10px]`}>{value(m)}</td>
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
