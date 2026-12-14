"use client";
/**
 * Create or edit a W-202 Preventive Maintenance checklist (CFPLA.C4.F.50a
 * Monthly / F.50b Quarterly) on the QC side.
 *
 * The record lives in doc_preventive_maintenance, the table the Maintenance app
 * fills. This form reads and writes the sheet in the Maintenance app's own shape
 * (`rows` = header + items[], see @/lib/pmChecklistDoc), so:
 *  - a sheet a technician has only partly filled opens here with every machine
 *    they already marked, and the rest shown as "Not checked";
 *  - a sheet QC creates is built from the Maintenance app's own template
 *    (buildRows), so it opens and continues in the Maintenance app;
 *  - what QC changes shows back in the Maintenance app.
 *
 * Edit: only the items QC changed are laid onto a fresh copy of the record
 * (mergePmEdits), so progress Maintenance saved meanwhile is not overwritten,
 * and the record's DRAFT / SUBMITTED status is left as Maintenance set it.
 *
 * "Not OK" needs a remark. The Maintenance app stores a check as ticked (OK)
 * or not ticked, and reads an un-ticked row WITH a remark as Not OK — a Not OK
 * with no remark would turn back into "not checked" at its next save.
 */
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import SignaturePicker from "@/components/ui/SignaturePicker";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS } from "@/lib/signatures";
import { buildRows, typeMeta } from "@/components/maintenance/checklist/logic";
import { isoDateIst } from "@/lib/maintenance/format";
import { DocIdentityCard, FormSection, FormFooter, cellInputCls } from "./DocFormParts";
import {
  PmSheetChangedError,
  mergePmEdits,
  parsePmRows,
  pmCounts,
  pmHeaderSummary,
  pmItemDates,
  pmSections,
  pmStatus,
  type PmItem,
  type PmItemStatus,
} from "@/lib/pmChecklistDoc";

interface Props {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

type Show = "ALL" | "UNSET" | "NOT_OK";

/** The sheets this register (doc_preventive_maintenance) holds — W-202 only. */
type SheetType = "MONTHLY" | "QUARTERLY";
const SHEET_TYPES: Array<{ id: SheetType; label: string }> = [
  { id: "MONTHLY", label: "Monthly — CFPLA.C4.F.50a" },
  { id: "QUARTERLY", label: "Quarterly — CFPLA.C4.F.50b" },
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A blank sheet of one type, from the Maintenance app's own template. */
function templateItems(type: SheetType): PmItem[] {
  return buildRows(type).map((r) => ({
    section: r.section,
    equipment: r.equipment,
    sr_no: r.srNo,
    checkpoint: r.checkpoint,
    from_date: "",
    to_date: "",
    status: "UNSET",
    remarks: "",
  }));
}

const STATUS_BUTTONS: Array<{ id: Exclude<PmItemStatus, "UNSET">; label: string; on: string }> = [
  { id: "OK", label: "OK", on: "bg-success-500 border-success-500 text-white" },
  { id: "NOT_OK", label: "Not OK", on: "bg-danger-500 border-danger-500 text-white" },
];

const ItemRow = memo(function ItemRow({
  item,
  index,
  canClear,
  onStatus,
  onRemarks,
}: {
  item: PmItem;
  index: number;
  /** A SUBMITTED sheet may not have an item put back to "not checked". */
  canClear: boolean;
  onStatus: (index: number, status: PmItemStatus) => void;
  onRemarks: (index: number, remarks: string) => void;
}) {
  const status = pmStatus(item.status);
  const dates = pmItemDates(item);
  const missingRemark = status === "NOT_OK" && !String(item.remarks || "").trim();
  return (
    <div
      className={`px-4 sm:px-6 py-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,220px)] md:items-center ${status === "NOT_OK" ? "bg-danger-50/40" : ""}`}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-600">
          {item.sr_no != null && <span className="mr-1.5 text-ink-400 font-medium">{item.sr_no}.</span>}
          {item.equipment || "—"}
        </p>
        <p className="text-xs text-ink-400 mt-0.5">
          {item.checkpoint}
          {dates && <span className="ml-2 text-ink-300">· {dates}</span>}
        </p>
      </div>
      <div className="flex gap-1.5" role="radiogroup" aria-label={`${item.equipment} status`}>
        {STATUS_BUTTONS.map((b) => {
          const on = status === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => (on ? canClear && onStatus(index, "UNSET") : onStatus(index, b.id))}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${on ? b.on : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
            >
              {b.label}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        value={item.remarks || ""}
        onChange={(e) => onRemarks(index, e.target.value)}
        placeholder={status === "NOT_OK" ? "What is wrong? (required)" : "Remarks"}
        aria-label={`${item.equipment} remarks`}
        aria-invalid={missingRemark}
        className={`${cellInputCls} ${missingRemark ? "border-danger-500" : ""}`}
      />
    </div>
  );
});

export function PreventiveMaintenanceSheetForm({ initialData, onSubmit, isEdit }: Props) {
  const router = useRouter();
  // A record that already holds a sheet is edited in place; anything else
  // (plain create, or a duplicate of a record) starts a new sheet.
  const editing = !!isEdit && !!initialData?.id;
  const loaded = useMemo(() => parsePmRows(editing ? initialData?.rows : null), [editing, initialData]);
  const head = pmHeaderSummary(loaded.header);
  const loadedChecked = String(loaded.header?.checked_by || initialData?.checked_by || "");
  const loadedVerified = String(loaded.header?.verified_by || initialData?.verified_by || "");
  const loadedRemarks = String(loaded.header?.remarks || "");

  // New sheets go to this register, which is W-202's; A-185 files CFPLB.C4.F.41
  // into its own table (doc_preventive_maintenance_a185), not served here.
  // Read after mount: on the server there is no stored selection, and reading it
  // during render would make the server and browser markup disagree.
  const [storedWarehouse, setStoredWarehouseState] = useState<string | null>(null);
  useEffect(() => setStoredWarehouseState(getStoredWarehouse()), []);
  const warehouse = editing ? initialData?.warehouse || storedWarehouse : "W202";
  const wrongPlant = !editing && storedWarehouse === "A185";

  const [sheetType, setSheetType] = useState<SheetType>("MONTHLY");
  const [items, setItems] = useState<PmItem[]>(() =>
    editing ? loaded.items.map((it) => ({ ...it })) : templateItems("MONTHLY"),
  );
  const [dateFrom, setDateFrom] = useState(() => isoDateIst());
  const [dateTo, setDateTo] = useState(() => isoDateIst());
  const [doneBy, setDoneBy] = useState("");
  const [checkedBy, setCheckedBy] = useState(loadedChecked);
  const [verifiedBy, setVerifiedBy] = useState(loadedVerified);
  const [remarks, setRemarks] = useState(loadedRemarks);
  const [show, setShow] = useState<Show>("ALL");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canClear = !editing || head.status !== "SUBMITTED";
  const onStatus = useCallback(
    (i: number, status: PmItemStatus) => setItems((p) => p.map((it, j) => (j === i ? { ...it, status } : it))),
    [],
  );
  const onRemarks = useCallback(
    (i: number, remarks: string) => setItems((p) => p.map((it, j) => (j === i ? { ...it, remarks } : it))),
    [],
  );

  const changeType = (t: SheetType) => {
    if (t === sheetType) return;
    const started = items.some((it) => pmStatus(it.status) !== "UNSET" || String(it.remarks || "").trim());
    if (started && !window.confirm("Switching the sheet type clears what you have marked so far. Continue?")) return;
    setSheetType(t);
    setItems(templateItems(t));
  };

  const counts = pmCounts(items);
  const sections = useMemo(() => pmSections(items), [items]);

  /** A problem that should stop the save, or "" when it can go. */
  const validate = (): string => {
    const noRemark = items.filter((it) => pmStatus(it.status) === "NOT_OK" && !String(it.remarks || "").trim()).length;
    if (noRemark) return `${noRemark} item${noRemark === 1 ? " is" : "s are"} marked Not OK without a remark. Say what is wrong in the Remarks box.`;
    if (editing) return "";
    if (wrongPlant) return "The A-185 checklist (CFPLB.C4.F.41) is kept in its own register — fill it in the Maintenance app.";
    if (!ISO_DATE.test(dateFrom)) return sheetType === "QUARTERLY" ? "Date From is required." : "Maintenance date is required.";
    if (sheetType === "QUARTERLY") {
      if (!ISO_DATE.test(dateTo)) return "Date To is required.";
      if (dateTo < dateFrom) return "Date To must be on or after Date From.";
    }
    return "";
  };

  /** The `rows` header + items of a new sheet, as the Maintenance backend writes them. */
  const newSheetRows = () => {
    const from = dateFrom;
    const to = sheetType === "QUARTERLY" ? dateTo : dateFrom;
    const meta = typeMeta(sheetType);
    return {
      form_type: meta.id,
      doc_no: meta.docNo,
      // Finished sheets are SUBMITTED; anything with an unchecked item stays a
      // DRAFT so the Maintenance team can carry on with it.
      status: counts.UNSET === 0 ? "SUBMITTED" : "DRAFT",
      checklist_date: from,
      checklist_date_from: from,
      checklist_date_to: to,
      period_from: from,
      period_to: to,
      done_by: doneBy.trim(),
      checked_by: checkedBy,
      verified_by: verifiedBy,
      remarks: remarks.trim(),
      plant_id: "W202",
      items: items.map((it) => ({
        section: it.section,
        equipment: it.equipment,
        sr_no: it.sr_no,
        equipment_date: from,
        from_date: from,
        to_date: to,
        checkpoint: it.checkpoint,
        status: pmStatus(it.status),
        remarks: String(it.remarks || "").trim(),
      })),
    };
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { docsApi } = await import("@/lib/api/documentations");
      if (editing) {
        // Re-read the record so progress Maintenance saved while this page was
        // open is kept; only QC's own changes are laid on top.
        const latest = (await docsApi.get("preventive-maintenance", Number(initialData!.id))).data;
        const patch: Record<string, string> = {};
        if (checkedBy !== loadedChecked) patch.checked_by = checkedBy;
        if (verifiedBy !== loadedVerified) patch.verified_by = verifiedBy;
        const headerPatch = remarks !== loadedRemarks ? { ...patch, remarks } : patch;
        const rows = mergePmEdits(latest?.rows, loaded.items, items, headerPatch);
        // checked_by / verified_by are also scalar columns (the list page shows them).
        await onSubmit!({ rows, ...patch });
      } else {
        const payload = { warehouse: "W202", checked_by: checkedBy, verified_by: verifiedBy, rows: newSheetRows() };
        if (onSubmit) {
          await onSubmit(payload);
        } else {
          await docsApi.create("preventive-maintenance", payload);
          router.push("/documentations/preventive-maintenance");
        }
      }
    } catch (e: any) {
      setError(
        e instanceof PmSheetChangedError
          ? e.message
          : e?.message || "Save failed. Nothing was saved — check the fields and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (editing && loaded.items.length === 0) {
    return (
      <div className="max-w-5xl mx-auto surface-card px-6 py-8 text-sm text-ink-500">
        This record has no checklist items to edit.
      </div>
    );
  }

  const visible = (it: PmItem) => show === "ALL" || pmStatus(it.status) === show;
  const title = editing ? head.formType : sheetType === "QUARTERLY" ? "Quarterly" : "Monthly";

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <DocIdentityCard
        title={`Preventive Maintenance Checklist${title ? ` — ${title}` : ""}`}
        docNo={editing ? head.docNo || "CFPLA.C4.F.50a" : typeMeta(sheetType).docNo}
        warehouse={warehouse}
        note={
          !editing
            ? "Saved into the same register the Maintenance app uses. A sheet with unchecked items is saved as a draft the Maintenance team can continue."
            : head.status === "DRAFT"
              ? "Draft — the Maintenance team is still filling this sheet. Your changes are saved into the same record and show in the Maintenance app."
              : "Submitted by the Maintenance team. Your changes are saved into the same record and show in the Maintenance app."
        }
      />

      {wrongPlant && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          You are working in A185. This register holds the W-202 sheets (F.50a / F.50b) only; the A-185 checklist
          (CFPLB.C4.F.41) is kept in its own register — fill it in the Maintenance app, or switch to W202 to create a W-202 sheet.
        </div>
      )}

      <section className="surface-card px-4 sm:px-6 py-5 space-y-4">
        {editing ? (
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            {[
              ["Period", head.period],
              ["Done by", head.doneBy],
              ["Progress", `${items.length - counts.UNSET}/${items.length} checked`],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="text-ink-400">{k}:</dt>
                  <dd className="font-medium text-ink-600">{v}</dd>
                </div>
              ))}
          </dl>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sheet type">
              {SHEET_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={sheetType === t.id}
                  onClick={() => changeType(t.id)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${sheetType === t.id ? "bg-brand-500 border-brand-500 text-white" : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label-base" htmlFor="pm-from">
                  {sheetType === "QUARTERLY" ? "Date From" : "Maintenance Date"} <span className="text-brand-500">*</span>
                </label>
                <input id="pm-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-base" />
              </div>
              {sheetType === "QUARTERLY" && (
                <div>
                  <label className="label-base" htmlFor="pm-to">
                    Date To <span className="text-brand-500">*</span>
                  </label>
                  <input id="pm-to" type="date" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} className="input-base" />
                </div>
              )}
              <div>
                <label className="label-base" htmlFor="pm-done-by">Done By</label>
                <input id="pm-done-by" type="text" value={doneBy} onChange={(e) => setDoneBy(e.target.value)} className="input-base" />
              </div>
            </div>
            <p className="text-xs text-ink-400">
              The date applies to every machine on the sheet; the Maintenance app can change it per machine afterwards.
            </p>
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <SignaturePicker label="Checked By" value={checkedBy} onChange={setCheckedBy} options={CHECKED_BY_OPTIONS} inputCls="input-base" labelCls="label-base" />
          <SignaturePicker label="Verified By" value={verifiedBy} onChange={setVerifiedBy} options={QC_VERIFIED_BY_OPTIONS} inputCls="input-base" labelCls="label-base" />
        </div>
        <div>
          <label className="label-base" htmlFor="pm-remarks">Remarks</label>
          <textarea id="pm-remarks" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="input-base resize-y" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold" role="radiogroup" aria-label="Show">
          {(
            [
              ["ALL", `All (${items.length})`, "bg-ink-600 text-white border-ink-600"],
              ["UNSET", `Not checked (${counts.UNSET})`, "bg-ink-500 text-white border-ink-500"],
              ["NOT_OK", `Not OK (${counts.NOT_OK})`, "bg-danger-500 text-white border-danger-500"],
            ] as const
          ).map(([id, label, on]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={show === id}
              onClick={() => setShow(id)}
              className={`rounded-full border px-3 py-1 transition-colors ${show === id ? on : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
            >
              {label}
            </button>
          ))}
          <span className="rounded-full bg-success-50 text-success-700 px-2.5 py-1">OK: {counts.OK}</span>
        </div>
      </section>

      {sections.map((sec) => {
        const rows = sec.rows.filter((r) => visible(r.item));
        if (rows.length === 0) return null;
        const done = sec.rows.filter((r) => pmStatus(r.item.status) !== "UNSET").length;
        return (
          <FormSection
            key={sec.section}
            title={sec.section}
            aside={<span className="text-[11px] font-semibold text-ink-400">{done}/{sec.rows.length} checked</span>}
            bodyClassName="divide-y divide-cream-300"
          >
            {rows.map(({ item, index }) => (
              <ItemRow key={index} item={item} index={index} canClear={canClear} onStatus={onStatus} onRemarks={onRemarks} />
            ))}
          </FormSection>
        );
      })}

      <FormFooter error={error} submitting={submitting} isEdit={editing} onSubmit={handleSubmit} />
    </div>
  );
}
