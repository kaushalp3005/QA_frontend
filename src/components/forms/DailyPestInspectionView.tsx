"use client";

import { AlertTriangle, CheckCircle2, User, UserCheck } from "lucide-react";
import {
  PEST_COUNT_LABEL,
  PEST_DASH,
  PEST_DASH_LABEL,
  PEST_NOTE_ROWS,
  PEST_SECTION_TITLE,
  PEST_STATUS_CODES,
  PEST_STATUS_LABELS,
  PEST_TYPES,
  PEST_TYPE_SECTION_TITLE,
  hasPestTypeGrid,
  isPestCount,
  isPestRecorded,
  pestAreasFor,
  pestCellLabel,
  pestDaysInMonth,
  pestDocMetaFor,
  pestMonthLabel,
  pestSignOffNames,
} from "@/config/dailyPestAreas";

/*
 * Read-only view of a Daily Pest Inspection record, for the record's view page:
 * a summary (completion, codes, sightings that need attention, who signed), then
 * both grids as coloured tables in the same layout as the form.
 */

type RawGrid = Record<string, any>;

const CELL_STYLE: Record<string, string> = {
  A: "bg-success-50 text-success-700",
  T: "bg-warning-50 text-warning-700",
  D: "bg-danger-50 text-danger-700",
  M: "bg-ink-50 text-ink-600",
  N: "bg-sky-50 text-sky-700",
  [PEST_DASH]: "bg-cream-100 text-ink-400",
};

const cellStyle = (value: string) => CELL_STYLE[isPestCount(value) ? "N" : value] ?? "";

/** T, D, M and counts are worth a look; A and "-" are the all-clear. */
const needsAttention = (value: string) => value === "T" || value === "D" || value === "M" || /^\d+$/.test(value);

const cellsOf = (grid: RawGrid): Record<string, Record<string, string>> =>
  grid?.cells && typeof grid.cells === "object" ? grid.cells : {};

interface Section {
  title: string;
  rowHeader: string;
  rows: string[];
  grid: RawGrid;
}

function summarise(sections: Section[], days: number[]) {
  const counts: Record<string, number> = {};
  let recorded = 0;
  let total = 0;
  let sighted = 0;
  const attention: { section: string; row: string; day: number; value: string }[] = [];
  for (const s of sections) {
    const cells = cellsOf(s.grid);
    for (const row of s.rows) {
      for (const day of days) {
        total += 1;
        const value = cells[row]?.[String(day)] || "";
        if (!isPestRecorded(value)) continue;
        recorded += 1;
        const key = /^\d+$/.test(value) ? "N" : value;
        counts[key] = (counts[key] || 0) + 1;
        if (/^\d+$/.test(value)) sighted += Number(value);
        if (needsAttention(value)) attention.push({ section: s.title, row, day, value });
      }
    }
  }
  return { counts, recorded, total, sighted, attention };
}

/** Days with at least one name in this sign-off row, either section. */
function signedDays(sections: Section[], key: "checked_by" | "verified_by", days: number[]): number {
  return days.filter((d) => sections.some((s) => String(s.grid?.[key]?.[String(d)] || "").trim())).length;
}

function GridTable({ section, days }: { section: Section; days: number[] }) {
  const cells = cellsOf(section.grid);
  return (
    <div className="overflow-hidden rounded-xl border border-cream-300">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-cream-300 bg-cream-100 px-3 py-2 text-xs font-bold text-ink-600">
        <span>{section.title}</span>
        <span className="text-[10px] font-normal text-ink-400 sm:hidden">Scroll sideways for all days →</span>
      </div>
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-[11px]">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-30 min-w-[150px] border-b border-r border-cream-300 bg-cream-50 px-3 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-ink-400 sm:min-w-[200px]">
                {section.rowHeader}
              </th>
              {days.map((d) => (
                <th key={d} className="min-w-[30px] border-b border-cream-300 bg-cream-50 px-0.5 py-1.5 text-center text-[10px] font-semibold text-ink-400">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row) => {
              const done = days.filter((d) => isPestRecorded(cells[row]?.[String(d)])).length;
              return (
                <tr key={row} className="group">
                  <td className="sticky left-0 z-10 max-w-[150px] border-b border-r border-cream-200 bg-white px-3 py-1 font-medium text-ink-600 group-hover:bg-cream-50 sm:max-w-[260px]">
                    <span className="block truncate" title={row}>
                      {row}
                    </span>
                    <span className="text-[10px] text-ink-400">
                      {done}/{days.length}
                    </span>
                  </td>
                  {days.map((d) => {
                    const value = cells[row]?.[String(d)] || "";
                    const shown = isPestRecorded(value) ? value : "";
                    return (
                      <td
                        key={d}
                        title={shown ? `${row} — ${d} — ${pestCellLabel(shown)}` : `${row} — ${d} — not filled`}
                        className={`border-b border-l border-cream-100 px-0.5 py-1 text-center font-bold ${
                          shown ? cellStyle(shown) : "text-ink-200"
                        }`}
                      >
                        {shown || "·"}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {PEST_NOTE_ROWS.map(({ key, label }) => {
              const notes: Record<string, string> = section.grid?.[key] || {};
              return (
                <tr key={key}>
                  <td className="sticky left-0 z-10 whitespace-nowrap border-b border-r border-cream-200 bg-cream-50 px-3 py-1 font-semibold text-ink-500">
                    {label}
                  </td>
                  {days.map((d) => {
                    const text = String(notes[String(d)] || "").trim();
                    return (
                      <td
                        key={d}
                        title={text ? `${label}, day ${d}: ${text}` : undefined}
                        className="max-w-[30px] truncate border-b border-l border-cream-100 bg-cream-50/60 px-0.5 py-1 text-center text-[10px] text-ink-500"
                      >
                        {text}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DailyPestInspectionView({ record }: { record: Record<string, any> }) {
  const warehouse = record?.warehouse || "";
  const meta = pestDocMetaFor(warehouse);
  const grid: RawGrid = record?.grid && typeof record.grid === "object" ? record.grid : {};
  const days = Array.from({ length: pestDaysInMonth(record?.month) }, (_, i) => i + 1);

  const sections: Section[] = [
    { title: PEST_SECTION_TITLE, rowHeader: "Area / Date", rows: pestAreasFor(warehouse), grid },
    ...(hasPestTypeGrid(warehouse)
      ? [{ title: PEST_TYPE_SECTION_TITLE, rowHeader: "Type of Pest / Date", rows: PEST_TYPES, grid: grid.pest_types || {} }]
      : []),
  ];

  const { counts, recorded, total, sighted, attention } = summarise(sections, days);
  const pct = total ? Math.round((recorded / total) * 100) : 0;
  const checkedBy = pestSignOffNames(record, "checked_by");
  const verifiedBy = pestSignOffNames(record, "verified_by");

  const chips: [string, string, number][] = [
    ...PEST_STATUS_CODES.map((c): [string, string, number] => [c, PEST_STATUS_LABELS[c], counts[c] || 0]),
    ["N", PEST_COUNT_LABEL, counts.N || 0],
    [PEST_DASH, PEST_DASH_LABEL, counts[PEST_DASH] || 0],
  ];

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-cream-300 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Month</p>
          <p className="mt-1 text-lg font-bold text-ink-700">{pestMonthLabel(record?.month) || "—"}</p>
          <p className="text-[11px] text-ink-400">
            {warehouse || "—"} · Doc No {meta.docNo}
          </p>
          <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-ink-500">
            <span>
              {recorded} of {total} cells filled
            </span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-cream-300 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Entries</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chips.map(([code, label, n]) => (
              <span
                key={code}
                className={`inline-flex items-center gap-1 rounded-full border border-cream-200 px-2 py-0.5 text-[11px] font-semibold ${CELL_STYLE[code]}`}
              >
                {code === "N" ? PEST_COUNT_LABEL : code} <span className="font-normal">{code === "N" ? "" : label}</span> {n}
              </span>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-ink-500">
            Pests counted (No.s): <span className="font-bold text-ink-700">{sighted}</span>
          </p>
        </div>

        <div className="rounded-xl border border-cream-300 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Sign-off</p>
          <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-600">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
            <span>
              <span className="text-[11px] text-ink-400">Checked by · {signedDays(sections, "checked_by", days)}/{days.length} days</span>
              <br />
              {checkedBy.length ? checkedBy.join(", ") : "—"}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-600">
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
            <span>
              <span className="text-[11px] text-ink-400">Verified by · {signedDays(sections, "verified_by", days)}/{days.length} days</span>
              <br />
              {verifiedBy.length ? verifiedBy.join(", ") : "—"}
            </span>
          </p>
        </div>
      </div>

      {/* Needs attention */}
      {attention.length ? (
        <div className="rounded-xl border border-warning-200 bg-warning-50 p-4">
          <p className="flex items-center gap-1.5 text-sm font-bold text-warning-700">
            <AlertTriangle className="h-4 w-4" /> {attention.length} {attention.length === 1 ? "entry needs" : "entries need"} attention
          </p>
          <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs text-ink-600 sm:grid-cols-2 lg:grid-cols-3">
            {attention.slice(0, 30).map((a, i) => (
              <li key={i}>
                <span className="font-semibold">Day {a.day}</span> · {a.row} ·{" "}
                <span className={`rounded px-1 font-bold ${cellStyle(a.value)}`}>{pestCellLabel(a.value)}</span>
              </li>
            ))}
          </ul>
          {attention.length > 30 && <p className="mt-1 text-[11px] text-ink-400">…and {attention.length - 30} more, see the grids below.</p>}
        </div>
      ) : (
        recorded > 0 && (
          <p className="flex items-center gap-1.5 rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm font-semibold text-success-700">
            <CheckCircle2 className="h-4 w-4" /> No trap, damaged, missing or sighting entries this month.
          </p>
        )
      )}

      {sections.map((s) => (
        <GridTable key={s.title} section={s} days={days} />
      ))}
    </div>
  );
}
