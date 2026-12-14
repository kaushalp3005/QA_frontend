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
  const markTone = (v: string) =>
    v === TL_TICK
      ? "border-success-200 bg-success-50 text-success-700"
      : v === TL_CROSS
        ? "border-danger-200 bg-danger-50 text-danger-600"
        : "border-cream-300 bg-white text-ink-300";
  const lineCount = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
        <b className="mr-1">{tlPeriodTitle(record)}</b>
        <span className="rounded-full border border-cream-300 bg-white px-2 py-0.5 font-semibold">{lineCount} lines</span>
        <span
          className={`rounded-full px-2 py-0.5 font-semibold ${
            crosses ? "bg-danger-100 text-danger-700" : "bg-success-100 text-success-700"
          }`}
        >
          {crosses} not working ({TL_CROSS})
        </span>
        {record.status === "draft" && (
          <span className="rounded-full bg-warning-100 px-2 py-0.5 font-semibold text-warning-800">Draft</span>
        )}
      </div>

      {lineCount === 0 && <p className="text-sm text-ink-400">No tube lights recorded.</p>}

      {/* Phones: one card per line, each week (or month) as a small box. */}
      {lineCount > 0 && (
        <div className="space-y-4 sm:hidden">
          {groups.map((g) => (
            <div key={g.location} className="space-y-2">
              <h4 className="text-sm font-semibold text-ink-600 break-words">{g.location || "—"}</h4>
              {g.rows.map((r) => (
                <div key={r.id} className="rounded-lg border border-cream-300 bg-white p-3 space-y-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-600 break-words">{r.description || "—"}</p>
                    {r.numbers && <p className="text-xs text-ink-400 break-words">No. {r.numbers}</p>}
                  </div>
                  <div className={`grid gap-1 ${periods.length > 6 ? "grid-cols-6" : "grid-cols-5"}`}>
                    {periods.map((p) => (
                      <div key={p.key} className={`rounded border px-1 py-0.5 text-center ${markTone(r.marks[p.key])}`}>
                        <div className="text-[9px] font-semibold uppercase text-ink-400 truncate">{p.label.replace(/^Week\s*/i, "W")}</div>
                        <div className="text-xs font-bold leading-tight">{r.marks[p.key] || "·"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="rounded-lg border border-cream-300 bg-cream-50 p-3">
            <h4 className="mb-1 text-xs font-semibold uppercase text-ink-500">Checks &amp; sign-off</h4>
            <ul className="divide-y divide-cream-200 text-xs">
              {periods.map((p) => {
                const so = tlSignoffAt(signoffs, p.key);
                const date = tlFmtDate(dates[p.key]);
                if (!date && !so.checkedBy && !so.verifiedBy) return null;
                return (
                  <li key={p.key} className="py-1.5">
                    <span className="font-semibold text-ink-600">{p.label}</span>
                    <span className="text-ink-500 break-words">
                      {" · "}
                      {date || "—"}
                      {so.checkedBy && <> · Checked: {so.checkedBy}</>}
                      {so.verifiedBy && <> · Verified: {so.verifiedBy}</>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <div className={`overflow-x-auto ${lineCount > 0 ? "hidden sm:block" : "hidden"}`}>
        <table className="border-collapse w-full min-w-[640px]">
          <thead>
            <tr>
              <th className={`${th} text-left`}>Location</th>
              <th className={`${th} text-left`}>Description</th>
              <th className={`${th} text-left`}>Number</th>
              {periods.map((p) => (
                <th key={p.key} className={`${th} text-center whitespace-nowrap`}>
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
