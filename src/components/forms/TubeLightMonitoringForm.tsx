"use client";
/**
 * Tube light Monitoring Record — CFPLA.C4.F.69, W202 only.
 *
 * One record per month, checked weekly: pick the month and year, and the grid
 * shows that month's weeks (lib/tube-light.ts tlWeeks). Every location's light
 * lines are rows, ticked week by week (✓ working, ✕ not working / damaged), with
 * a date and Checked By / Verified By per week for the whole sheet, then
 * Observations and Corrective / Preventive Actions.
 *
 * Records filed before the weekly change are a whole year ticked month by
 * month; they open here with their twelve month columns, unchanged.
 *
 * The month is filled a week at a time, so the record can be saved part-filled
 * with "Submit Partially" (status = "draft") and finished later. It is created
 * on the first save and updated on every save after, so repeated partial saves
 * never pile up duplicate records.
 */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TUBE_LIGHT_DOC } from "@/config/tubeLightAreas";
import {
  CHECKED_BY_OPTIONS,
  QC_VERIFIED_BY_OPTIONS,
  filterSignaturesByWarehouse,
  type SignatureOption,
  type WarehouseScope,
} from "@/lib/signatures";
import { useFormShortcutsBlocked } from "@/lib/useFormRestrictions";
import {
  TL_CROSS,
  TL_MONTH_NAMES,
  TL_MONTH_PERIODS,
  TL_TICK,
  tlDates,
  tlFields,
  tlGroup,
  tlIsYearly,
  tlMonthKey,
  tlMonthLabel,
  tlRows,
  tlSeedRows,
  tlSignoffAt,
  tlSignoffs,
  tlWeeks,
  type TlMarks,
  type TlPeriod,
  type TlRow,
  type TlSignoff,
} from "@/lib/tube-light";

const FORM_TYPE = "tube-light-monitoring";
const LIST_PATH = "/documentations/tube-light-monitoring";
/** The layout is W202's building; the form exists nowhere else. */
const WAREHOUSE: WarehouseScope = "W202";

interface Props {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

type SaveStatus = "draft" | "submitted";

const TICK_NEXT: Record<string, string> = { "": TL_TICK, [TL_TICK]: TL_CROSS, [TL_CROSS]: "" };

const cellInput =
  "w-full border border-cream-300 rounded px-1.5 py-1 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-brand-500";
const signoffInput =
  "w-full min-w-[108px] border border-cream-300 rounded px-1 py-1 text-[11px] bg-white focus:outline-none focus:ring-1 focus:ring-brand-500";
const thBase = "px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-400";

const nextId = (rows: { id: number }[]) => Math.max(0, ...rows.map((r) => r.id)) + 1;

/**
 * Signatory dropdown for W202. A saved name that is no longer in the list is
 * kept as an option, otherwise the <select> would show blank.
 */
function SignSelect({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SignatureOption[];
  label: string;
}) {
  const visible = filterSignaturesByWarehouse(options, WAREHOUSE).filter((o) => o.name !== "Other");
  const keepSaved = value !== "" && !visible.some((o) => o.name === value);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} title={value || label} className={signoffInput}>
      <option value="">—</option>
      {keepSaved && <option value={value}>{value}</option>}
      {visible.map((o) => (
        <option key={o.name} value={o.name}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

export function TubeLightMonitoringForm({ initialData, onSubmit, isEdit }: Props = {}) {
  const router = useRouter();
  // The per-week ✓ fill is for super admins only.
  const shortcutsBlocked = useFormShortcutsBlocked();

  // An old yearly record keeps its twelve month columns; everything else is weekly.
  const [yearly] = useState(() => tlIsYearly(initialData));
  const savedMonth = tlMonthKey(initialData?.month);
  const [year, setYear] = useState(() => savedMonth.slice(0, 4) || String(initialData?.year || new Date().getFullYear()));
  // "1" … "12"; blank on a new record until the user picks the month.
  const [month, setMonth] = useState(() => (savedMonth ? String(Number(savedMonth.slice(5))) : ""));
  const monthKey = /^\d{4}$/.test(year.trim()) && month ? `${year.trim()}-${month.padStart(2, "0")}` : "";
  const periods: TlPeriod[] = useMemo(() => (yearly ? TL_MONTH_PERIODS : tlWeeks(monthKey)), [yearly, monthKey]);
  const unit = yearly ? "month" : "week";

  const [rows, setRows] = useState<TlRow[]>(() => {
    const saved = tlRows(initialData, yearly);
    return saved.length > 0 ? saved : tlSeedRows();
  });
  const [dates, setDates] = useState<TlMarks>(() => tlDates(initialData, yearly));
  const [signoffs, setSignoffs] = useState<Record<string, TlSignoff>>(() => tlSignoffs(initialData, yearly));
  const [observations, setObservations] = useState<string>(() => initialData?.observations || "");
  const [correctiveAction, setCorrectiveAction] = useState<string>(() => initialData?.corrective_action || "");

  // A duplicate arrives as initialData with its id stripped, so it starts unbound.
  const [recordId, setRecordId] = useState<number | null>(typeof initialData?.id === "number" ? initialData.id : null);
  const [savedStatus, setSavedStatus] = useState<SaveStatus | null>(() =>
    typeof initialData?.id !== "number" ? null : initialData?.status === "draft" ? "draft" : "submitted",
  );
  const [saving, setSaving] = useState<false | SaveStatus>(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const locations = useMemo(() => tlGroup(rows), [rows]);
  const [active, setActive] = useState(() => locations[0]?.location ?? "");
  const current = locations.some((l) => l.location === active) ? active : locations[0]?.location ?? "";
  const locationRows = rows.filter((r) => r.location === current);

  const mark = (r: TlRow, key: string) => r.marks[key] ?? "";
  const update = (id: number, patch: Partial<TlRow>) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const cycle = (id: number, key: string) =>
    setRows((p) => p.map((r) => (r.id === id ? { ...r, marks: { ...r.marks, [key]: TICK_NEXT[mark(r, key)] ?? TL_TICK } } : r)));
  const remove = (id: number) => setRows((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : p));
  const addRow = () => setRows((p) => [...p, { id: nextId(p), location: current, description: "", numbers: "", marks: {} }]);
  const setSignoff = (key: string, patch: Partial<TlSignoff>) =>
    setSignoffs((p) => ({ ...p, [key]: { ...tlSignoffAt(p, key), ...patch } }));

  /**
   * Tick a week (a month on an old yearly record) for this location. Only blank
   * cells are filled, so a ✕ already recorded is never overwritten; when every
   * cell is already ✓ the same button clears them again.
   */
  const tickPeriod = (key: string) =>
    setRows((p) => {
      const scope = p.filter((r) => r.location === current);
      const allTicked = scope.length > 0 && scope.every((r) => mark(r, key) === TL_TICK);
      return p.map((r) => {
        if (r.location !== current) return r;
        if (allTicked) return { ...r, marks: { ...r.marks, [key]: "" } };
        return mark(r, key) === "" ? { ...r, marks: { ...r.marks, [key]: TL_TICK } } : r;
      });
    });

  const tabState = (list: TlRow[]) => {
    const any = list.some((r) => periods.some((p) => mark(r, p.key) !== ""));
    const cross = list.some((r) => periods.some((p) => mark(r, p.key) === TL_CROSS));
    return cross ? "cross" : any ? "partial" : "empty";
  };

  const save = async (status: SaveStatus) => {
    if (saving) return;
    setMessage(null);
    if (!/^\d{4}$/.test(year.trim())) {
      setMessage({ kind: "err", text: "Enter the year as four digits, e.g. 2026." });
      return;
    }
    if (!yearly && !monthKey) {
      setMessage({ kind: "err", text: "Select the month first." });
      return;
    }
    if (status === "submitted") {
      const open = periods.filter((p) => rows.some((r) => mark(r, p.key) === ""));
      if (
        open.length > 0 &&
        !window.confirm(
          `${open.length} of ${periods.length} ${unit}s still have unchecked lights (${open.map((p) => p.label).join(", ")}).\n\n` +
            `Submit the record as final anyway?\n\nChoose Cancel to go back, then use ` +
            `"${isEdit ? "Save Draft" : "Submit Partially"}" to keep it as a draft.`,
        )
      ) {
        return;
      }
    }

    // Only this month's weeks are saved (a 28-day February has no Week 5).
    const pick = <T,>(get: (key: string) => T) => Object.fromEntries(periods.map((p) => [p.key, get(p.key)]));
    const fields = tlFields(yearly);
    const body: Record<string, any> = {
      warehouse: WAREHOUSE,
      year: Number(year),
      ...(yearly ? {} : { month: monthKey }),
      rows: rows
        .filter((r) => r.description.trim() || r.numbers.trim() || periods.some((p) => mark(r, p.key)))
        .map((r) => ({
          location: r.location,
          description: r.description,
          numbers: r.numbers,
          [fields.marks]: pick((k) => mark(r, k)),
        })),
      [fields.dates]: pick((k) => dates[k] || ""),
      [fields.signoffs]: pick((k) => {
        const s = tlSignoffAt(signoffs, k);
        return { checked_by: s.checkedBy, verified_by: s.verifiedBy };
      }),
      observations: observations.trim() || null,
      corrective_action: correctiveAction.trim() || null,
      status,
    };

    setSaving(status);
    try {
      // A final save on the edit page goes through the wrapper, which updates and
      // returns to the record. Everything else saves in place.
      if (status === "submitted" && onSubmit) {
        await onSubmit(body);
        return;
      }
      const { docsApi } = await import("@/lib/api/documentations");
      let id = recordId;
      let saved: Record<string, any> | undefined;
      if (id == null) {
        const res = await docsApi.create(FORM_TYPE, body);
        saved = res.data;
        const newId = res.data?.id;
        if (typeof newId === "number") {
          id = newId;
          setRecordId(newId);
        }
      } else {
        saved = (await docsApi.update(FORM_TYPE, id, body))?.data;
      }
      // The API keeps only columns the table has: without the weekly columns
      // (migrations/add_tube_light_weekly.sql) the month and weeks are dropped.
      if (!yearly && saved && !tlMonthKey(saved.month)) {
        throw new Error(
          "The weekly ticks were not saved: the database is missing the weekly columns. " +
            "Run add_tube_light_weekly.sql, then save again.",
        );
      }
      setSavedStatus(status);
      if (status === "submitted") {
        setMessage({ kind: "ok", text: "Record submitted." });
        setTimeout(() => router.push(LIST_PATH), 800);
      } else {
        setMessage({ kind: "ok", text: id != null ? `Draft saved — record #${id}.` : "Draft saved." });
      }
    } catch (e) {
      setMessage({ kind: "err", text: e instanceof Error ? e.message : "Could not save the record." });
    } finally {
      setSaving(false);
    }
  };

  const finalLabel = isEdit && savedStatus === "submitted" ? "Update" : "Submit Record";

  return (
    <div className="max-w-[1400px] mx-auto space-y-5">
      {savedStatus === "draft" && (
        <div className="surface-card p-3 border-l-4 border-warning-500 bg-warning-50 text-xs text-warning-800 font-medium">
          Draft {recordId != null && <span className="font-bold">#{recordId}</span>} in progress. Keep using{" "}
          <strong>{isEdit ? "Save Draft" : "Submit Partially"}</strong> to save progress, or <strong>Submit Record</strong> to finalise.
        </div>
      )}

      <section className="surface-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-ink-600 leading-tight">{TUBE_LIGHT_DOC.title}</h1>
            <p className="text-xs text-ink-400 mt-0.5">
              <span className="font-semibold">{TUBE_LIGHT_DOC.docNo}</span>
              <span className="mx-2 text-cream-300">|</span>
              Issue {TUBE_LIGHT_DOC.issueNo} · {TUBE_LIGHT_DOC.issueDate} · Rev {TUBE_LIGHT_DOC.revNo} · {TUBE_LIGHT_DOC.revDate}
              <span className="mx-2 text-cream-300">|</span>
              W202 · Frequency: {yearly ? "Monthly" : "Weekly"}
            </p>
            {yearly && (
              <p className="text-[11px] text-ink-400 italic mt-1">
                Filed before the weekly check, as a whole year ticked month by month — kept that way.
              </p>
            )}
          </div>
          <div className="shrink-0 flex items-end gap-2">
            {!yearly && (
              <div>
                <label className="label-base">Month</label>
                <select value={month} onChange={(e) => setMonth(e.target.value)} className="input-base sm:w-40">
                  <option value="">Select month</option>
                  {TL_MONTH_NAMES.map((name, i) => (
                    <option key={name} value={String(i + 1)}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="label-base">Year</label>
              <input type="number" value={year} onChange={(e) => setYear(e.target.value)} className="input-base w-28" />
            </div>
          </div>
        </div>
      </section>

      {periods.length === 0 ? (
        <section className="surface-card p-8 text-center text-sm text-ink-400">
          Select the month and year to show its weeks.
        </section>
      ) : (
        <>
          {/* One tab per location */}
          <div className="surface-card p-2 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              {locations.map((l) => {
                const state = tabState(l.rows);
                return (
                  <button
                    key={l.location || "unnamed"}
                    type="button"
                    onClick={() => setActive(l.location)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                      current === l.location ? "bg-brand-500 text-white shadow-soft" : "text-ink-500 hover:bg-cream-200"
                    }`}
                  >
                    <span>{l.location || "Unnamed"}</span>
                    {state !== "empty" && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          current === l.location ? "bg-white" : state === "cross" ? "bg-danger-500" : "bg-success-500"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <section className="surface-card overflow-hidden">
            <header className="px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-sm font-bold text-ink-600">
                {current}
                {!yearly && <span className="ml-2 text-xs font-medium text-ink-400">{tlMonthLabel(monthKey)}</span>}
              </h2>
              <button type="button" onClick={addRow} className="btn-secondary !py-1.5 !px-3 text-xs whitespace-nowrap shrink-0">
                + Add Line
              </button>
            </header>

            <p className="text-[11px] text-ink-400 italic px-4 sm:px-5 pt-3">
              Tap a {unit} cell to cycle <span className="text-success-600 font-bold">{TL_TICK}</span> (working) →{" "}
              <span className="text-danger-600 font-bold">{TL_CROSS}</span> (not working / damaged) → empty.{" "}
              {!shortcutsBlocked && (
                <>
                  The <span className="font-semibold">{TL_TICK}</span> under a {unit} fills this location&apos;s empty cells.{" "}
                </>
              )}
              Note every {TL_CROSS} in Observations below. Date, Checked By and Verified By at the bottom are one sign-off per{" "}
              {unit} for the whole sheet.
            </p>
            {yearly && <p className="text-[11px] text-ink-400 italic px-4 sm:px-5 pt-1">← Scroll the table sideways to reach later months.</p>}

            <div className="overflow-x-auto mt-2">
              <table className="text-xs border-collapse w-full">
                <thead>
                  <tr className="bg-cream-100/70 border-y border-cream-300">
                    <th className={`${thBase} sticky left-0 z-10 bg-cream-100 min-w-[170px]`}>Description</th>
                    <th className={`${thBase} min-w-[150px]`}>Number</th>
                    {periods.map((p) => (
                      <th
                        key={p.key}
                        className={`px-1 py-2 text-center text-[11px] font-semibold text-ink-400 border-l border-cream-300 ${
                          yearly ? "min-w-[42px]" : "min-w-[120px]"
                        }`}
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span>{p.label}</span>
                          {p.range && <span className="text-[10px] font-normal text-ink-300">{p.range}</span>}
                          {!shortcutsBlocked && (
                            <button
                              type="button"
                              onClick={() => tickPeriod(p.key)}
                              className="text-[9px] font-bold leading-none bg-success-50 text-success-700 px-1.5 py-0.5 rounded hover:bg-success-100"
                              title={`Mark this location's unchecked lights ${TL_TICK} for ${p.label}`}
                            >
                              {TL_TICK}
                            </button>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="px-1 py-2 border-l border-cream-300 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-300">
                  {locationRows.map((r) => (
                    <tr key={r.id} className="hover:bg-cream-100/60">
                      <td className="sticky left-0 z-10 bg-white px-1 py-1 align-top">
                        <input
                          type="text"
                          value={r.description}
                          onChange={(e) => update(r.id, { description: e.target.value })}
                          className={cellInput}
                          placeholder="Description"
                        />
                      </td>
                      <td className="px-1 py-1 align-top">
                        <input
                          type="text"
                          value={r.numbers}
                          onChange={(e) => update(r.id, { numbers: e.target.value })}
                          className={cellInput}
                          placeholder="e.g. 14-23"
                        />
                      </td>
                      {periods.map((p) => {
                        const v = mark(r, p.key);
                        return (
                          <td
                            key={p.key}
                            onClick={() => cycle(r.id, p.key)}
                            title={`${r.description || "Line"} (${r.numbers}) — ${p.label}`}
                            className={`border-l border-cream-300 px-1 py-1 text-center cursor-pointer select-none font-bold ${
                              v === TL_TICK ? "bg-success-50 text-success-700" : v === TL_CROSS ? "bg-danger-50 text-danger-600" : ""
                            }`}
                          >
                            {v || <span className="text-ink-300 text-[9px]">—</span>}
                          </td>
                        );
                      })}
                      <td className="border-l border-cream-300 px-1 py-1 text-center align-top">
                        <button
                          type="button"
                          onClick={() => remove(r.id)}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-ink-400 hover:text-danger-600 hover:bg-danger-50"
                          title="Remove this line"
                        >
                          {TL_CROSS}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* Per-week sign-off for the whole sheet: every location tab shows the same values. */}
                <tfoot className="border-t-2 border-cream-300 divide-y divide-cream-300 bg-cream-100/50">
                  {(
                    [
                      [
                        "Date",
                        (p: TlPeriod) => (
                          <input
                            type="date"
                            value={dates[p.key] || ""}
                            min={p.from}
                            max={p.to}
                            onChange={(e) => setDates((prev) => ({ ...prev, [p.key]: e.target.value }))}
                            aria-label={`Date of check — ${p.label}`}
                            className={signoffInput}
                          />
                        ),
                      ],
                      [
                        "Checked By",
                        (p: TlPeriod) => (
                          <SignSelect
                            label={`Checked by — ${p.label}`}
                            value={tlSignoffAt(signoffs, p.key).checkedBy}
                            onChange={(v) => setSignoff(p.key, { checkedBy: v })}
                            options={CHECKED_BY_OPTIONS}
                          />
                        ),
                      ],
                      [
                        "Verified By",
                        (p: TlPeriod) => (
                          <SignSelect
                            label={`Verified by — ${p.label}`}
                            value={tlSignoffAt(signoffs, p.key).verifiedBy}
                            onChange={(v) => setSignoff(p.key, { verifiedBy: v })}
                            options={QC_VERIFIED_BY_OPTIONS}
                          />
                        ),
                      ],
                    ] as const
                  ).map(([label, cell]) => (
                    <tr key={label}>
                      <td className="sticky left-0 z-10 bg-cream-100 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500 whitespace-nowrap">
                        {label}
                      </td>
                      <td className="px-2 py-1.5 text-[11px] italic text-ink-400">All locations</td>
                      {periods.map((p) => (
                        <td key={p.key} className="border-l border-cream-300 px-1 py-1">
                          {cell(p)}
                        </td>
                      ))}
                      <td className="border-l border-cream-300" />
                    </tr>
                  ))}
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="surface-card p-4 sm:p-5">
        <h2 className="text-sm font-bold text-ink-600 mb-3">Observations &amp; Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label-base">Observations / Remarks</label>
            <textarea value={observations} onChange={(e) => setObservations(e.target.value)} rows={4} className="input-base" />
          </div>
          <div>
            <label className="label-base">Corrective / Preventive Actions</label>
            <textarea value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} rows={4} className="input-base" />
          </div>
        </div>
      </section>

      {message && (
        <div
          role="status"
          className={`surface-card p-3 text-sm font-medium border-l-4 ${
            message.kind === "ok" ? "border-success-500 text-success-800 bg-success-50" : "border-danger-500 text-danger-700 bg-danger-50"
          }`}
        >
          {message.text}
        </div>
      )}
      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs text-ink-400">
          Prepared By: {TUBE_LIGHT_DOC.preparedBy}
          <span className="mx-2 text-cream-300">|</span>
          Approved By: {TUBE_LIGHT_DOC.approvedBy}
        </p>
        <div className="flex items-center gap-2 sm:gap-3">
          <button type="button" onClick={() => save("draft")} disabled={saving !== false} className="btn-outline">
            {saving === "draft" ? "Saving draft…" : isEdit ? "Save Draft" : "Submit Partially"}
          </button>
          <button type="button" onClick={() => save("submitted")} disabled={saving !== false} className="btn-primary">
            {saving === "submitted" ? "Submitting…" : finalLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default TubeLightMonitoringForm;
