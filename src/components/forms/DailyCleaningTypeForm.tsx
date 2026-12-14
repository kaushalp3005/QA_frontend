"use client";
import ShortcutGate from "@/components/documentations/ShortcutGate";
import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import DocSection from "@/components/documentations/DocSection";
import RowFillButton, { rowFillValue } from "@/components/documentations/RowFillButton";
import { docsApi } from "@/lib/api/documentations";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { HYGIENE_CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS, filterSignaturesByWarehouse, type SignatureOption } from "@/lib/signatures";
import { confirmFinalSubmit } from "@/lib/docDrafts";
import {
  DCC_DAYS,
  buildDCCRecordPayload,
  docNoForWarehouse,
  emptyFloor,
  floorHasEntries,
  floorOptionsForWarehouse,
  getTabDef,
  sectionDef,
  sectionHasEntries,
  type CellStatus,
  type DCCFloor,
  type DCCSection,
} from "@/lib/dailyCleaning";

/** Compact per-day signatory dropdown. Stores the picked name as a string. */
function CompactSignSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SignatureOption[];
}) {
  const visible = filterSignaturesByWarehouse(options, getStoredWarehouse());
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full text-[10px] px-1 py-0.5 border border-cream-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
      title={value || "Select"}
    >
      <option value="">—</option>
      {visible
        .filter((o) => o.name !== "Other")
        .map((o) => (
          <option key={o.name} value={o.name}>
            {o.name}
          </option>
        ))}
    </select>
  );
}

interface Props {
  /**
   * The month's sections in tab order (Floor, Toilet (Male), …): empty ones for
   * a new record, the saved ones (plus any empty tabs) when editing. One record
   * holds them all, so switching tabs never loses the month or what was filled.
   */
  sections: DCCSection[];
  /** Doc form type used for persistence, e.g. "dailycleaningchecklist". */
  formType: string;
  initialMonth?: string;
  monthReadOnly?: boolean;
  isEdit?: boolean;
  /** Existing record id (edit / resumed draft) — makes saves update instead of create. */
  initialRecordId?: number | null;
  /** Called after a successful FINAL submit so the parent can navigate. */
  onDone?: (id: number) => void;
  /**
   * Edit page of a DRAFT (Continue, lib/docDrafts): Save Draft keeps it a
   * draft, Submit Record makes it final. On the edit page of a final record
   * neither touches its status.
   */
  isDraft?: boolean;
}

const DAY_LIST = Array.from({ length: DCC_DAYS }, (_, i) => i + 1);

// Split the month into 3 stacked blocks so the wide grid stays readable and
// responsive instead of one 31-column table. Each block repeats the Checked By
// and Verified By rows, so the two signatory rows become six (2 × 3 blocks).
const DAY_CHUNK_SIZE = Math.ceil(DCC_DAYS / 3);
const DAY_CHUNKS: number[][] = Array.from(
  { length: Math.ceil(DCC_DAYS / DAY_CHUNK_SIZE) },
  (_, i) => DAY_LIST.slice(i * DAY_CHUNK_SIZE, i * DAY_CHUNK_SIZE + DAY_CHUNK_SIZE)
);

/** The area a single-area section (everything but the Floor checklist) records. */
function singleAreaOf(section: DCCSection): string {
  const def = getTabDef(section.tabCode);
  return def?.defaultArea || (def?.multiFloor === true ? "" : def?.label || section.title);
}

export default function DailyCleaningForm({
  sections: initialSections,
  formType,
  initialMonth,
  monthReadOnly,
  isEdit,
  initialRecordId,
  onDone,
  isDraft,
}: Props) {
  // New records and drafts carry a status; a final record's status is left alone.
  const tracksStatus = !isEdit || !!isDraft;
  const [month, setMonth] = useState(initialMonth || "");
  const [sections, setSections] = useState<DCCSection[]>(() =>
    initialSections.map((sec) => {
      const multi = getTabDef(sec.tabCode)?.multiFloor === true;
      const area = singleAreaOf(sec);
      const floors = sec.floors.length ? sec.floors : [emptyFloor(sec.parameters, area)];
      // Backfill records saved while single-area sections still asked for a floor.
      return { ...sec, floors: multi ? floors : floors.map((f) => (f.area.trim() ? f : { ...f, area })) };
    })
  );
  const [activeTab, setActiveTab] = useState(0);
  // The floor shown in each section, by tab code.
  const [activeFloors, setActiveFloors] = useState<Record<string, number>>({});
  const [savedId, setSavedId] = useState<number | null>(initialRecordId ?? null);
  const [saving, setSaving] = useState<false | "draft" | "final">(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  // Floor options are plant-specific and live in FLOOR_OPTIONS_BY_WAREHOUSE
  // (lib/dailyCleaning.ts) — plants without a fixed list fall back to AREA_OPTIONS.
  const currentWarehouse = getStoredWarehouse();
  const areaOptions = floorOptionsForWarehouse(currentWarehouse);

  const section = sections[Math.min(activeTab, sections.length - 1)];
  const meta = sectionDef(section);
  // Only the Floor checklist is filled in per-floor; the rest cover one area.
  const multiFloor = meta.multiFloor === true;
  const singleAreaDefault = singleAreaOf(section);
  const floors = section.floors;
  const activeFloor = Math.min(activeFloors[section.tabCode] ?? 0, floors.length - 1);
  const setActiveFloor = (i: number) => setActiveFloors((prev) => ({ ...prev, [section.tabCode]: i }));

  const setFloors = (updater: (prev: DCCFloor[]) => DCCFloor[]) =>
    setSections((prev) => prev.map((sec) => (sec.tabCode === section.tabCode ? { ...sec, floors: updater(sec.floors) } : sec)));

  const updateFloor = (idx: number, updater: (f: DCCFloor) => DCCFloor) =>
    setFloors((prev) => prev.map((f, i) => (i === idx ? updater(f) : f)));

  // Individual cell control only — left-click toggles ✓, right-click toggles ✕.
  const toggleCell = (param: string, day: number) =>
    updateFloor(activeFloor, (f) => ({
      ...f,
      grid: { ...f.grid, [param]: { ...f.grid[param], [day]: f.grid[param]?.[day] === "✓" ? "" : "✓" } },
    }));

  const markCellFail = (param: string, day: number) =>
    updateFloor(activeFloor, (f) => ({
      ...f,
      grid: { ...f.grid, [param]: { ...f.grid[param], [day]: f.grid[param]?.[day] === "✕" ? "" : "✕" } },
    }));

  // Vertical "tick all" — set every parameter to ✓ for a single day/column (toggle).
  const markColumnAllOK = (day: number) =>
    updateFloor(activeFloor, (f) => {
      const allTicked = meta.parameters.every((p) => f.grid[p]?.[day] === "✓");
      const grid = { ...f.grid };
      meta.parameters.forEach((p) => {
        grid[p] = { ...grid[p], [day]: allTicked ? "" : "✓" };
      });
      return { ...f, grid };
    });

  const setArea = (v: string) => updateFloor(activeFloor, (f) => ({ ...f, area: v }));
  const setCheckedBy = (day: number, v: string) =>
    updateFloor(activeFloor, (f) => ({ ...f, checkedByPerDay: { ...f.checkedByPerDay, [day]: v } }));
  const setVerifiedBy = (day: number, v: string) =>
    updateFloor(activeFloor, (f) => ({ ...f, verifiedByPerDay: { ...f.verifiedByPerDay, [day]: v } }));

  /**
   * Horizontal "fill all" for a signatory row — the counterpart to the per-day
   * ✓ button above, which runs down a column.
   *
   * Spreads the row's first filled signatory across EVERY day of the month, not
   * just the block the button was clicked in: the month is split into three
   * stacked blocks purely so the grid stays readable, and one signatory
   * normally covers the whole sheet. Clicking again on an already-uniform row
   * clears it, matching the toggle on the column buttons.
   *
   * Per-floor, like every other control in this grid.
   */
  const fillSignRow = (which: "checkedByPerDay" | "verifiedByPerDay") =>
    updateFloor(activeFloor, (f) => {
      const value = rowFillValue(DAY_LIST.map((d) => f[which][d] || ""));
      if (value === null) return f;
      const next: Record<number, string> = {};
      DAY_LIST.forEach((d) => (next[d] = value));
      return { ...f, [which]: next };
    });
  const setObservations = (v: string) => updateFloor(activeFloor, (f) => ({ ...f, observations: v }));
  const setCorrectiveAction = (v: string) => updateFloor(activeFloor, (f) => ({ ...f, correctiveAction: v }));

  const addFloor = () => {
    setFloors((prev) => [...prev, emptyFloor(meta.parameters, singleAreaDefault)]);
    setActiveFloor(floors.length);
  };

  const removeFloor = (idx: number) => {
    if (floors.length <= 1) return;
    setFloors((prev) => prev.filter((_, i) => i !== idx));
    setActiveFloor(activeFloor >= idx && activeFloor > 0 ? activeFloor - 1 : activeFloor);
  };

  // Create the record on the first save, then update it on every save after that —
  // so "Save Draft" can be used repeatedly and the final Submit updates the same
  // record instead of creating a duplicate. Every section goes into this one record.
  const persist = async (status: "draft" | "submitted"): Promise<number | null> => {
    if (!month) {
      setSubmitError("Month is required.");
      return null;
    }
    // A filled-in floor of the Floor checklist needs its floor name — checked on
    // the final submit only, so partial drafts can still be saved early.
    if (status === "submitted") {
      for (let si = 0; si < sections.length; si++) {
        const sec = sections[si];
        if (getTabDef(sec.tabCode)?.multiFloor !== true) continue;
        const missing = sec.floors.findIndex((f) => floorHasEntries(f) && !f.area.trim());
        if (missing >= 0) {
          setActiveTab(si);
          setActiveFloors((prev) => ({ ...prev, [sec.tabCode]: missing }));
          setSubmitError("Select the floor for every floor you filled in.");
          return null;
        }
      }
      if (!sections.some(sectionHasEntries)) {
        setSubmitError("Nothing is filled in yet.");
        return null;
      }
    }
    setSubmitError(null);
    const payload: Record<string, any> = {
      ...buildDCCRecordPayload({
        month,
        sections,
        warehouse: getStoredWarehouse() || null,
      }),
      ...(tracksStatus ? { status } : {}),
    };
    if (savedId == null) {
      const res = await docsApi.create(formType, payload);
      const id = res.data?.id as number | undefined;
      if (typeof id === "number") {
        setSavedId(id);
        return id;
      }
      return null;
    }
    await docsApi.update(formType, savedId, payload);
    return savedId;
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving("draft");
    setSavedNote(null);
    try {
      const id = await persist("draft");
      if (id != null) setSavedNote(`Draft saved · #${id}. Keep editing — Submit when done.`);
    } catch (e: any) {
      setSubmitError(e?.message || "Failed to save draft");
    } finally {
      setSaving(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (saving) return;
    if (isEdit && isDraft && !confirmFinalSubmit()) return;
    setSaving("final");
    setSavedNote(null);
    try {
      const id = await persist("submitted");
      if (id != null) onDone?.(id);
    } catch (e: any) {
      setSubmitError(e?.message || "Failed to submit record");
    } finally {
      setSaving(false);
    }
  };

  const floor = floors[activeFloor];

  return (
    <div className="space-y-5">
      {savedId != null && !isEdit && (
        <div className="surface-card p-3 border-l-4 border-warning-500 bg-warning-50 text-xs text-warning-800 font-medium">
          Draft <span className="font-bold">#{savedId}</span> saved. Add or change entries anytime, then <strong>Submit Record</strong> to finalize.
        </div>
      )}

      {/* One month for every section of the record */}
      <DocSection title="Month" description="Applies to every section below — all of them are saved together as one record.">
        <div>
          <label className="label-base">Month</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            readOnly={monthReadOnly}
            className={`input-base ${monthReadOnly ? "bg-cream-200/60 cursor-not-allowed" : ""}`}
          />
          {monthReadOnly && <p className="text-[11px] text-ink-400 italic mt-1">Month is fixed for an existing record.</p>}
        </div>
      </DocSection>

      {/* Checklist sections (tabs). A dot marks a section that has entries. */}
      {sections.length > 1 && (
        <div className="surface-card p-2 overflow-x-auto">
          <div className="flex gap-1 min-w-max">
            {sections.map((sec, i) => {
              const filled = sectionHasEntries(sec);
              return (
                <button
                  key={sec.tabCode}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                    i === activeTab ? "bg-brand-500 text-white shadow-soft" : "text-ink-500 hover:bg-cream-200"
                  }`}
                  title={filled ? "Has entries" : "Nothing filled in yet"}
                >
                  {getTabDef(sec.tabCode)?.label || sec.title}
                  {filled && (
                    <span className={`w-1.5 h-1.5 rounded-full ${i === activeTab ? "bg-white" : "bg-success-500"}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Floor sub-tabs — only for multi-floor sections. Still shown on a
          single-area section if an older record somehow holds several floors,
          so those stay reachable; just without the option to add more. */}
      {(multiFloor || floors.length > 1) && (
        <div className="surface-card p-2 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {floors.map((f, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveFloor(i)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeFloor === i ? "bg-brand-500 text-white shadow-soft" : "text-ink-500 hover:bg-cream-200"
                }`}
              >
                <span>{f.area.trim() || `Floor ${i + 1}`}</span>
              </button>
            ))}
            {multiFloor && (
              <button
                type="button"
                onClick={addFloor}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-lg text-brand-600 border border-dashed border-brand-300 hover:bg-brand-50 inline-flex items-center gap-1 whitespace-nowrap"
                title="Add another floor / area"
              >
                <Plus className="w-3.5 h-3.5" /> Add Floor
              </button>
            )}
          </div>
        </div>
      )}

      <DocSection
        title={
          !multiFloor
            ? meta.title
            : floors.length > 1
            ? `${meta.title} · Floor ${activeFloor + 1} of ${floors.length}`
            : meta.title
        }
        description={`${docNoForWarehouse(meta.documentNo, currentWarehouse)} · Issue ${meta.issueNo} · Rev ${meta.revNo} · ${meta.revDate} · ${meta.parameters.length} parameters × ${DCC_DAYS} days`}
        bleed
        actions={
          floors.length > 1 ? (
            <button
              type="button"
              onClick={() => removeFloor(activeFloor)}
              className="text-[11px] font-semibold text-danger-600 hover:text-danger-700 inline-flex items-center gap-1"
              title="Remove this floor"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          ) : undefined
        }
      >
        {/* Floor picker belongs to the Floor checklist only — the other sections
            each cover a single fixed area. */}
        {multiFloor && (
          <div className="px-4 pt-4 max-w-md">
            <label className="label-base">Floor <span className="text-danger-600">*</span></label>
            <select
              value={areaOptions.includes(floor.area) ? floor.area : floor.area === "" ? "" : "__other__"}
              onChange={(e) => setArea(e.target.value === "__other__" ? " " : e.target.value)}
              className="input-base"
            >
              <option value="">Select floor…</option>
              {areaOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
              <option value="__other__">Other…</option>
            </select>
            {!areaOptions.includes(floor.area) && floor.area !== "" && (
              <input
                type="text"
                value={floor.area}
                onChange={(e) => setArea(e.target.value)}
                className="input-base mt-1"
                placeholder="Type floor name…"
                autoFocus
              />
            )}
          </div>
        )}

        <p className="text-[11px] text-ink-400 italic px-4 pt-3">
          <strong>Click</strong> a cell to toggle <span className="text-success-600 font-bold">✓</span> on/off.
          <strong> Right-click</strong> a cell to mark <span className="text-danger-600 font-bold">✕</span> (or clear it).
          Each cell is set individually.
        </p>
        <p className="text-[11px] text-ink-400 italic px-4 pt-1 sm:hidden">The month is split into blocks — swipe a block sideways if it doesn&apos;t fit.</p>

        <div className="space-y-4 mt-1 px-2 sm:px-4">
          {DAY_CHUNKS.map((days, ci) => (
            <div key={ci} className="overflow-x-auto rounded-lg border border-cream-300">
              <table className="text-[10px] w-full border-collapse">
                <thead className="bg-cream-100/70 border-b border-cream-300">
                  <tr>
                    <th className="px-2 py-2 sticky left-0 bg-cream-100 z-10 min-w-[110px] sm:min-w-[150px] text-left text-[11px] font-semibold tracking-wider uppercase text-ink-400">
                      Parameter
                      <span className="ml-1 normal-case font-normal text-ink-300">· days {days[0]}–{days[days.length - 1]}</span>
                    </th>
                    {days.map((d) => (
                      <th key={d} className="px-1 py-2 text-center text-[11px] font-semibold text-ink-400">
                        <div className="flex flex-col items-center gap-1">
                          <span>{d}</span>
                          <ShortcutGate>
                          <button
                            type="button"
                            onClick={() => markColumnAllOK(d)}
                            className="text-[9px] font-bold leading-none bg-success-50 text-success-700 px-1.5 py-0.5 rounded hover:bg-success-100"
                            title={`Tick all parameters ✓ for day ${d}`}
                          >
                            ✓
                          </button>
                          </ShortcutGate>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-300">
                  {meta.parameters.map((param) => (
                    <tr key={param} className="hover:bg-cream-100/60">
                      <td className="px-2 py-1 sticky left-0 bg-cream-50 z-10 font-semibold whitespace-nowrap text-xs text-ink-500">{param}</td>
                      {days.map((day) => {
                        const val: CellStatus = floor.grid[param]?.[day] || "";
                        return (
                          <td
                            key={day}
                            className={`px-0.5 py-1 text-center cursor-pointer select-none font-bold border-l border-cream-300 ${
                              val === "✓" ? "bg-success-50 text-success-700" : val === "✕" ? "bg-danger-50 text-danger-600" : ""
                            }`}
                            onClick={() => toggleCell(param, day)}
                            onContextMenu={(e) => { e.preventDefault(); markCellFail(param, day); }}
                            title="Click to toggle ✓ · Right-click for ✕"
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {/* Per-day Checked By */}
                  <tr className="bg-brand-50/30">
                    <td className="px-2 py-1 sticky left-0 bg-brand-50 z-10 font-bold whitespace-nowrap text-[11px] text-brand-700 uppercase tracking-wider">
                      <div className="flex items-center justify-between gap-1.5">
                        <span>Checked By</span>
                        <RowFillButton onClick={() => fillSignRow("checkedByPerDay")} label="Checked By" />
                      </div>
                    </td>
                    {days.map((day) => (
                      <td key={day} className="px-0.5 py-0.5 border-l border-cream-300 align-middle">
                        <CompactSignSelect value={floor.checkedByPerDay[day] || ""} onChange={(v) => setCheckedBy(day, v)} options={HYGIENE_CHECKED_BY_OPTIONS} />
                      </td>
                    ))}
                  </tr>
                  {/* Per-day Verified By */}
                  <tr className="bg-brand-50/30">
                    <td className="px-2 py-1 sticky left-0 bg-brand-50 z-10 font-bold whitespace-nowrap text-[11px] text-brand-700 uppercase tracking-wider">
                      <div className="flex items-center justify-between gap-1.5">
                        <span>Verified By</span>
                        <RowFillButton onClick={() => fillSignRow("verifiedByPerDay")} label="Verified By" />
                      </div>
                    </td>
                    {days.map((day) => (
                      <td key={day} className="px-0.5 py-0.5 border-l border-cream-300 align-middle">
                        <CompactSignSelect value={floor.verifiedByPerDay[day] || ""} onChange={(v) => setVerifiedBy(day, v)} options={QC_VERIFIED_BY_OPTIONS} />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-ink-400 italic px-4 pt-3 pb-2">
          Each day records its own <strong>Checked By</strong> and <strong>Verified By</strong> signatory (resolves to a signature image on print).
          <ShortcutGate>Set the first day, then hit <strong>Fill</strong> on the row to copy it across the whole month — click it again to clear the row.</ShortcutGate>
        </p>

        <div className="border-t border-cream-300 p-4 sm:p-5 bg-cream-100/30">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-base">Observations</label>
              <textarea value={floor.observations} onChange={(e) => setObservations(e.target.value)} rows={3} className="input-base" />
            </div>
            <div>
              <label className="label-base">Corrective Action</label>
              <textarea value={floor.correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} rows={3} className="input-base" />
            </div>
          </div>
        </div>
      </DocSection>

      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs text-ink-400">
          Prepared By: <span className="font-semibold text-ink-500">FST</span>
          <span className="mx-2 text-cream-300">|</span>
          Approved By: <span className="font-semibold text-ink-500">FSTL</span>
        </p>
        <div className="flex items-center gap-3 flex-wrap justify-end">
          {submitError && <span className="text-xs text-danger-600 font-semibold">{submitError}</span>}
          {savedNote && <span className="text-xs text-success-600 font-semibold">{savedNote}</span>}
          {tracksStatus && <button
            type="button"
            onClick={handleSaveDraft}
            disabled={!!saving}
            className="btn-outline inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            title="Save progress without finalizing — you can reopen and edit anytime"
          >
            {saving === "draft" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving === "draft" ? "Saving…" : "Save Draft"}
          </button>}
          <button
            type="button"
            onClick={handleFinalSubmit}
            disabled={!!saving}
            className="btn-primary inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving === "final" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving === "final" ? "Saving…" : isEdit && !isDraft ? "Save Changes" : "Submit Record"}
          </button>
        </div>
      </div>
    </div>
  );
}
