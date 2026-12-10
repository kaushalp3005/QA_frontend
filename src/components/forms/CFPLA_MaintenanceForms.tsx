"use client";
import { useState } from "react";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { useRouter } from "next/navigation";
import SignaturePicker from "@/components/ui/SignaturePicker";
import { CHECKED_BY_OPTIONS, HYGIENE_CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS } from "@/lib/signatures";
import { DocIdentityCard, FormSection, FormFooter, RowsEditor, cellInputCls, type RowField } from "./DocFormParts";
import {
  deepCleanItemsFor,
  deepCleanDocNo,
  hasAreaField,
  DEEP_CLEAN_FREQ_LEGEND,
  DEEP_CLEAN_FREQ_LABELS,
} from "@/config/deepCleaningAreas";
import {
  WASTE_TYPES,
  WASTE_DAYS,
  daysInMonth,
  readWasteRow,
  wasteDisposalDocMeta,
} from "@/config/wasteDisposalTypes";
import { useFormShortcutsBlocked } from "@/lib/useFormRestrictions";

// ===================== Shared Props Interface =====================
interface DocFormProps {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

// ===================== SHARED: Vehicle Inspection (F.45 Incoming + F.46 Outgoing) =====================
const VEHICLE_EVAL_PARAMS = ["Security Lock", "Type of carrier (Full covered / Open roof)", "Mode of covering products (in case of open roof)", "Integrity of cover/container", "Overall hygiene in the interior & exterior", "Any sharp edges/points in the interior", "Any pest detected", "Any Grease/Oil Detected", "Any other material than food", "Any off odor (Yes/No)", "Vehicle Temperature (Cold/Ambient)"];

// Helper: convert label to snake_case key
const labelToKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

function VehicleInspectionForm({ type, docNo, infoFields, initialData, onSubmit, isEdit, formType }: { type: "Incoming" | "Outgoing"; docNo: string; infoFields: { label: string; type?: string }[]; initialData?: Record<string, any>; onSubmit?: (data: Record<string, any>) => Promise<void>; isEdit?: boolean; formType: string }) {
  const [info, setInfo] = useState<Record<string, string>>(() => {
    if (initialData?.info && typeof initialData.info === "object") {
      const init: Record<string, string> = {};
      infoFields.forEach((f) => { const key = labelToKey(f.label); init[f.label] = initialData.info[key] || ""; });
      return init;
    }
    return {};
  });
  const [params, setParams] = useState<Record<string, string>>(() => {
    if (initialData?.params && typeof initialData.params === "object") {
      const init: Record<string, string> = {};
      VEHICLE_EVAL_PARAMS.forEach((p) => { const key = labelToKey(p); init[p] = initialData.params[key] || ""; });
      return init;
    }
    return {};
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    setSuccess(false);
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse() || null,
      info: Object.fromEntries(infoFields.map((f) => [labelToKey(f.label), info[f.label] || ""])),
      params: Object.fromEntries(VEHICLE_EVAL_PARAMS.map((p) => [labelToKey(p), params[p] || ""])),
    };
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create(formType, payload);
        setSuccess(true);
      }
    } catch (e: any) {
      alert(e.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="surface-card overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Vehicle Information</h2>
          <span className="text-[11px] font-semibold text-ink-400">{infoFields.length} fields</span>
        </header>
        <div className="divide-y divide-cream-300">
          {infoFields.map((f) => (
            <div key={f.label} className="grid grid-cols-1 sm:grid-cols-[40%_60%] gap-1 sm:gap-0">
              <label className="px-4 sm:px-5 pt-3 sm:py-3 text-xs sm:text-sm font-semibold text-ink-500 bg-cream-100/40 sm:border-r border-cream-300 flex items-center">
                {f.label}
              </label>
              <div className="px-3 sm:px-4 pb-3 sm:py-2.5">
                <input
                  type={f.type || "text"}
                  value={info[f.label] || ""}
                  onChange={(e) => setInfo((p) => ({ ...p, [f.label]: e.target.value }))}
                  className="input-base !py-2 !px-3"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Parameters Evaluated</h2>
          <span className="text-[11px] font-semibold text-ink-400">{VEHICLE_EVAL_PARAMS.length} checks</span>
        </header>
        <div className="divide-y divide-cream-300">
          {VEHICLE_EVAL_PARAMS.map((p) => (
            <div key={p} className="grid grid-cols-1 sm:grid-cols-[55%_45%] gap-1 sm:gap-0">
              <label className="px-4 sm:px-5 pt-3 sm:py-3 text-xs sm:text-sm font-semibold text-ink-500 bg-cream-100/40 sm:border-r border-cream-300 flex items-center">
                {p}
              </label>
              <div className="px-3 sm:px-4 pb-3 sm:py-2.5">
                <input
                  type="text"
                  value={params[p] || ""}
                  onChange={(e) => setParams((pr) => ({ ...pr, [p]: e.target.value }))}
                  className="input-base !py-2 !px-3"
                  placeholder="Observation"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs text-ink-400">
          Prepared by: <span className="font-semibold text-ink-500">FST</span>
          <span className="mx-2 text-cream-300">|</span>
          Approved by: <span className="font-semibold text-ink-500">FSTL</span>
        </p>
        <div className="flex items-center gap-3">
          {success && <span className="text-xs font-semibold text-success-600">Saved successfully</span>}
          <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
            {submitting ? "Submitting..." : isEdit ? "Update" : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OutgoingVehicleInspection({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  return <VehicleInspectionForm type="Outgoing" docNo="CFPLA.C5.F.46" formType="outgoing-vehicle-inspection" initialData={initialData} onSubmit={onSubmit} isEdit={isEdit} infoFields={[{ label: "Dispatch Date", type: "date" }, { label: "Customer Name" }, { label: "SKU/Product Name" }, { label: "Material (Kgs/Units) to Dispatch", type: "number" }, { label: "Time of Vehicle Outgoing", type: "time" }, { label: "Transporter's Name" }, { label: "Transporter FSSAI License Number" }, { label: "Vehicle Number" }, { label: "Driver's Name and Number" }, { label: "Driver's License (Yes/No)" }, { label: "Location (Dispatch to)" }]} />;
}

export function IncomingVehicleInspectionV2({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  return <VehicleInspectionForm type="Incoming" docNo="CFPLA.C3.F.45" formType="vehicle-inspection" initialData={initialData} onSubmit={onSubmit} isEdit={isEdit} infoFields={[{ label: "Date of Vehicle Inward", type: "date" }, { label: "Vendor Name" }, { label: "Commodity Name" }, { label: "Transporter's Name" }, { label: "Transporter FSSAI License Number" }, { label: "Vehicle Number" }, { label: "Location (Received from)" }, { label: "Driver's Name and Number" }, { label: "Unloading Time", type: "time" }]} />;
}

// F.48 / F.59 — Glass and Brittle Check Record lives in ./GlassBrittleForms.tsx

// ===================== F.50a/b — Preventive Maintenance Checklist (Monthly) =====================
interface PMCheckpoint { equipment: string; checkpoint: string; }
interface PMSection { section: string; items: PMCheckpoint[]; }
const PM_SECTIONS: PMSection[] = [
  { section: "Lower Basement", items: [{ equipment: "Lift 1 Old", checkpoint: "Electrical connections, Doors, Switches" }, { equipment: "Lift 3 Hydraulic", checkpoint: "Electrical connections, Switches, Doors" }, { equipment: "L-sealer Manual", checkpoint: "Sealer & cutting knife intactness" }, { equipment: "Auto L-sealer (Shrink Wrapper)", checkpoint: "Sealer, Heater coil, Pressure/leakage, Cutting knife, Panel knobs/display" }, { equipment: "Shrink Wrap - Web Sealer", checkpoint: "Sealer, Heater coil, Pressure/leakage, Cutting knife, Panel" }, { equipment: "Pet Sealer", checkpoint: "Motor, Electric connection, Sealing check, Oiling/greasing, Conveyor belt" }, { equipment: "Cup Sealer 1 & 2", checkpoint: "Sealer intactness" }, { equipment: "Band Sealer", checkpoint: "Sealer, Conveyor, Airline/N2 pressure, Leakage" }, { equipment: "Hand Wash Station", checkpoint: "Blower & Dispenser, Water connections" }, { equipment: "Air Curtain", checkpoint: "Fan Blower" }] },
  { section: "Upper Basement Floor", items: [{ equipment: "Hand Pallet Truck", checkpoint: "Oiling/Greasing of bearings" }, { equipment: "Hand Wash Station", checkpoint: "Blower & Dispenser" }] },
  { section: "Production Floor", items: [{ equipment: "Paddle Mixer", checkpoint: "Motor, Paddle intactness, Electrical" }, { equipment: "Sheeting & Cutting Machine", checkpoint: "Blade, Belt, Motor, Conveyor" }, { equipment: "Hot Air Oven/Roaster", checkpoint: "Heating elements, Door seals, Thermostat" }, { equipment: "Flow Wrap Machine", checkpoint: "Sealing jaws, Conveyor, Film tension" }, { equipment: "X-Ray/Metal Detector", checkpoint: "Calibration, Conveyor, Sensitivity test" }, { equipment: "Weighing Scales", checkpoint: "Calibration, Display, Power supply" }] },
];

type PMStatus = "OK" | "Needs Repair" | "N/A" | "";
const PM_STATUSES = ["OK", "Needs Repair", "N/A"] as const;

export function PreventiveMaintenanceChecklist({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const [month, setMonth] = useState(() => initialData?.month || "");
  const [checkedBy, setCheckedBy] = useState(() => initialData?.checked_by || "");
  const [verifiedBy, setVerifiedBy] = useState(() => initialData?.verified_by || "");
  const [scores, setScores] = useState<Record<string, { status: PMStatus; remarks: string }>>(() => {
    if (initialData?.scores && typeof initialData.scores === "object") {
      const init: Record<string, { status: PMStatus; remarks: string }> = {};
      Object.entries(initialData.scores).forEach(([key, val]: [string, any]) => {
        init[key] = { status: val.status || "", remarks: val.remarks || "" };
      });
      return init;
    }
    return {};
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const upS = (key: string, field: "status" | "remarks", value: string) => setScores((p) => ({ ...p, [key]: { status: p[key]?.status || "", remarks: p[key]?.remarks || "", [field]: value } }));

  const allKeys = PM_SECTIONS.flatMap((sec) => sec.items.map((item) => `${sec.section}-${item.equipment}`));
  const countOf = (s: PMStatus) => allKeys.filter((k) => (scores[k]?.status || "") === s).length;

  const handleSubmit = async () => {
    if (!isEdit && !month) { setError("Month is required."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse() || null,
      month, checked_by: checkedBy, verified_by: verifiedBy, scores,
    };
    try {
      if (onSubmit) { await onSubmit(payload); setSubmitting(false); }
      else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("preventive-maintenance", payload);
        router.push("/documentations/preventive-maintenance");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <DocIdentityCard
        title="Preventive Maintenance Checklist — Monthly"
        docNo="CFPLA.C4.F.50a"
        warehouse={warehouse}
        note="Also covers the F.50b quarterly structure."
      />

      <section className="surface-card px-4 sm:px-6 py-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label-base" htmlFor="pm-month">Month <span className="text-brand-500">*</span></label>
            <input id="pm-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input-base" />
          </div>
          <SignaturePicker label="Checked By" value={checkedBy} onChange={setCheckedBy} options={CHECKED_BY_OPTIONS} inputCls="input-base" labelCls="label-base" />
          <SignaturePicker label="Verified By" value={verifiedBy} onChange={setVerifiedBy} options={QC_VERIFIED_BY_OPTIONS} inputCls="input-base" labelCls="label-base" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-success-50 text-success-700 px-2.5 py-1">OK: {countOf("OK")}</span>
          <span className="rounded-full bg-danger-50 text-danger-700 px-2.5 py-1">Needs Repair: {countOf("Needs Repair")}</span>
          <span className="rounded-full bg-cream-200 text-ink-500 px-2.5 py-1">N/A: {countOf("N/A")}</span>
          <span className="rounded-full bg-cream-100 border border-cream-300 text-ink-400 px-2.5 py-1">Not checked: {countOf("")}</span>
        </div>
      </section>

      {PM_SECTIONS.map((sec) => {
        const done = sec.items.filter((item) => scores[`${sec.section}-${item.equipment}`]?.status).length;
        return (
          <FormSection
            key={sec.section}
            title={sec.section}
            aside={<span className="text-[11px] font-semibold text-ink-400">{done}/{sec.items.length} checked</span>}
            bodyClassName="divide-y divide-cream-300"
          >
            {sec.items.map((item) => {
              const key = `${sec.section}-${item.equipment}`;
              const status = scores[key]?.status || "";
              return (
                <div key={key} className={`px-4 sm:px-6 py-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,220px)] md:items-center ${status === "Needs Repair" ? "bg-danger-50/40" : ""}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-600">{item.equipment}</p>
                    <p className="text-xs text-ink-400 mt-0.5">{item.checkpoint}</p>
                  </div>
                  <div className="flex gap-1.5" role="radiogroup" aria-label={`${item.equipment} status`}>
                    {PM_STATUSES.map((s) => {
                      const on = status === s;
                      const tone = s === "OK" ? "bg-success-500 border-success-500 text-white" : s === "Needs Repair" ? "bg-danger-500 border-danger-500 text-white" : "bg-ink-400 border-ink-400 text-white";
                      return (
                        <button
                          key={s}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => upS(key, "status", on ? "" : s)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${on ? tone : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={scores[key]?.remarks || ""}
                    onChange={(e) => upS(key, "remarks", e.target.value)}
                    placeholder={status === "Needs Repair" ? "What needs repair?" : "Remarks"}
                    aria-label={`${item.equipment} remarks`}
                    className={cellInputCls}
                  />
                </div>
              );
            })}
          </FormSection>
        );
      })}

      <FormFooter error={error} submitting={submitting} isEdit={isEdit} onSubmit={handleSubmit} />
    </div>
  );
}

// ===================== F.51 — New Equipment Clearance/Commissioning =====================
const SAFETY_CHECKS = ["Meets production needs (capacity, dust control)", "Accessible to clean and maintain", "Prevents contamination during operations", "Preventative Maintenance Program available", "Covered under HACCP plan?", "Pest risk?", "Product changeover cause problem?", "Contains glass or plastic?", "Equipment made from suitable material (SS 304)?", "Cleaning points safe to reach?", "Easy to take swab samples?"];
const MACHINERY_CHECKS = ["Critical parts identified?", "Spare parts easily available?", "Pulleys/belts/chains properly guarded?", "Rotating parts/pinch points guarded?", "Machine secured if fixed location?", "Commonly used parts in stock?"];
const SHUTDOWN_CHECKS = ["Single lockable electrical power disconnect?", "Isolation valves for air/steam available?", "Adequate manual reset emergency stops?", "Pneumatic/hydraulic cylinders safe?", "Environmental problem risk?", "Employees trained for maintenance?", "Equipment-specific procedures documented?"];
const WALKING_CHECKS = ["Floors/aisles clear of slippery areas?", "Floor elevation changes clearly identified?", "Equipment produces floor discharges?", "Non-slip coatings needed?", "Construction debris cleared?"];
const ELECTRICAL_CHECKS = ["All conduit/cable properly attached?"];

const NEC_META_FIELDS: { l: string; t?: string }[] = [
  { l: "Name of Equipment" }, { l: "Manufacturer" }, { l: "Supplier (Contact)" }, { l: "Model & Serial Number" },
  { l: "Location and Function" }, { l: "Commissioning Date", t: "date" }, { l: "Commissioning Time", t: "time" },
];
const NEC_SECTIONS: { title: string; items: string[] }[] = [
  { title: "Food Safety", items: SAFETY_CHECKS },
  { title: "Machinery Guarding / Engineering", items: MACHINERY_CHECKS },
  { title: "Equipment Shutdown", items: SHUTDOWN_CHECKS },
  { title: "Walking Surfaces", items: WALKING_CHECKS },
  { title: "Electrical", items: ELECTRICAL_CHECKS },
];

export function NewEquipmentClearance({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const [meta, setMeta] = useState<Record<string, string>>(() => {
    if (initialData?.meta && typeof initialData.meta === "object") {
      const init: Record<string, string> = {};
      Object.entries(initialData.meta).forEach(([k, v]) => { init[k] = String(v || ""); });
      return init;
    }
    return {};
  });
  const upM = (k: string, v: string) => setMeta((p) => ({ ...p, [k]: v }));
  const [checks, setChecks] = useState<Record<string, { yn: "Yes" | "No" | ""; action: string }>>(() => {
    if (initialData?.checks && typeof initialData.checks === "object") {
      const init: Record<string, { yn: "Yes" | "No" | ""; action: string }> = {};
      Object.entries(initialData.checks).forEach(([k, v]: [string, any]) => { init[k] = { yn: v.yn || "", action: v.action || "" }; });
      return init;
    }
    return {};
  });
  const upC = (k: string, f: "yn" | "action", v: string) => setChecks((p) => ({ ...p, [k]: { yn: p[k]?.yn || "", action: p[k]?.action || "", [f]: v } }));
  const [qaSign, setQaSign] = useState(() => initialData?.qa_sign || "");
  const [maintSign, setMaintSign] = useState(() => initialData?.maint_sign || "");
  const [remark, setRemark] = useState(() => initialData?.remark || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!isEdit && !meta["Name of Equipment"]?.trim()) { setError("Name of Equipment is required."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse() || null,
      meta, checks, qa_sign: qaSign, maint_sign: maintSign, remark,
    };
    try {
      if (onSubmit) { await onSubmit(payload); setSubmitting(false); }
      else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("new-equipment-clearance", payload);
        router.push("/documentations/new-equipment-clearance");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <DocIdentityCard title="New Equipment Clearance Checklist (Commissioning) Record" docNo="CFPLA.C4.F.51" warehouse={warehouse} />

      <FormSection title="Equipment Details">
        <div className="grid gap-4 sm:grid-cols-2">
          {NEC_META_FIELDS.map((f) => (
            <div key={f.l}>
              <label className="label-base">
                {f.l}{f.l === "Name of Equipment" && <span className="text-brand-500"> *</span>}
              </label>
              <input type={f.t || "text"} value={meta[f.l] || ""} onChange={(e) => upM(f.l, e.target.value)} className="input-base" />
            </div>
          ))}
        </div>
      </FormSection>

      {NEC_SECTIONS.map((sec) => {
        const yes = sec.items.filter((i) => checks[i]?.yn === "Yes").length;
        const no = sec.items.filter((i) => checks[i]?.yn === "No").length;
        return (
          <FormSection
            key={sec.title}
            title={sec.title}
            aside={<span className="text-[11px] font-semibold text-ink-400">Yes {yes} · No {no} · of {sec.items.length}</span>}
            bodyClassName="divide-y divide-cream-300"
          >
            {sec.items.map((item) => {
              const yn = checks[item]?.yn || "";
              return (
                <div key={item} className="px-4 sm:px-6 py-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,240px)] md:items-center">
                  <p className="text-sm text-ink-600 font-medium">{item}</p>
                  <div className="flex gap-1.5" role="radiogroup" aria-label={item}>
                    {(["Yes", "No"] as const).map((v) => {
                      const on = yn === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => upC(item, "yn", on ? "" : v)}
                          className={`w-14 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${on ? (v === "Yes" ? "bg-success-500 border-success-500 text-white" : "bg-danger-500 border-danger-500 text-white") : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
                        >
                          {v}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={checks[item]?.action || ""}
                    onChange={(e) => upC(item, "action", e.target.value)}
                    placeholder="Action required"
                    aria-label={`${item} action required`}
                    className={cellInputCls}
                  />
                </div>
              );
            })}
          </FormSection>
        );
      })}

      <FormSection title="Sign-off">
        <div className="grid gap-4 sm:grid-cols-2">
          <SignaturePicker label="Quality Assurance" value={qaSign} onChange={setQaSign} options={QC_VERIFIED_BY_OPTIONS} inputCls="input-base" labelCls="label-base" />
          <div>
            <label className="label-base" htmlFor="nec-maint">Maintenance Incharge</label>
            <input id="nec-maint" type="text" value={maintSign} onChange={(e) => setMaintSign(e.target.value)} className="input-base" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-base" htmlFor="nec-remark">Remark</label>
            <textarea id="nec-remark" rows={2} value={remark} onChange={(e) => setRemark(e.target.value)} className="input-base resize-y" />
          </div>
        </div>
      </FormSection>

      <FormFooter error={error} submitting={submitting} isEdit={isEdit} onSubmit={handleSubmit} />
    </div>
  );
}

// ===================== F.52 / F.58 — Waste Disposal Record =====================
// A daily tick sheet: two waste streams down the side, one column per day of the
// month, and Checked By / Verified By signed per day. Document header differs by
// plant (A185 -> CFPLB.C4..F.58, W202 -> CFPLA.C4.F.52); see
// @/config/wasteDisposalTypes, which the print page reads too.

/** Click cycle for a day cell: blank -> disposed -> not disposed -> blank. */
const WASTE_MARKS = ["", "✓", "✕"] as const;
const nextMark = (cur: string) => WASTE_MARKS[(WASTE_MARKS.indexOf(cur as any) + 1) % WASTE_MARKS.length];

type WasteGrid = Record<string, Record<number, string>>;
type DaySignoff = Record<number, string>;

/** Read the saved per-day sign-off, tolerating string or number keys from JSONB. */
function readDaySignoff(saved: any, fallbackName?: string): DaySignoff {
  const out: DaySignoff = {};
  WASTE_DAYS.forEach((d) => {
    out[d] = saved?.[d] ?? saved?.[String(d)] ?? "";
  });
  // Records filed before the per-day columns existed carry one name for the month.
  if (fallbackName && !Object.values(out).some(Boolean)) out[1] = fallbackName;
  return out;
}

export function WasteDisposalRecord({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  // Tick-all rows and the all-days sign-off are bulk fills — super admins only.
  const shortcutsBlocked = useFormShortcutsBlocked();
  // The record's own plant wins over the selector, so an A185 sheet opened from
  // a W202 session still shows the format it was filed under.
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const meta = wasteDisposalDocMeta(warehouse);

  const [month, setMonth] = useState(() => initialData?.month || "");
  const [area, setArea] = useState(() => initialData?.area || "");
  const [grid, setGrid] = useState<WasteGrid>(() => {
    const init: WasteGrid = {};
    WASTE_TYPES.forEach((t) => { init[t.key] = readWasteRow(initialData?.grid, t); });
    return init;
  });
  const [checkedDays, setCheckedDays] = useState<DaySignoff>(() =>
    readDaySignoff(initialData?.checked_by_days, initialData?.checked_by));
  const [verifiedDays, setVerifiedDays] = useState<DaySignoff>(() =>
    readDaySignoff(initialData?.verified_by_days, initialData?.verified_by));
  const [remarks, setRemarks] = useState(() => initialData?.remarks || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Days past the month's length stay on screen (the paper always shows 31) but
  // are locked, so February can't quietly collect a 30th.
  const lastDay = daysInMonth(month);

  const cycle = (typeKey: string, day: number) =>
    setGrid((p) => ({ ...p, [typeKey]: { ...p[typeKey], [day]: nextMark(p[typeKey]?.[day] || "") } }));

  /** Tick every in-month day of one waste row — the common "disposed daily" case. */
  const fillRow = (typeKey: string, mark: string) =>
    setGrid((p) => {
      const row = { ...p[typeKey] };
      WASTE_DAYS.forEach((d) => { if (d <= lastDay) row[d] = mark; });
      return { ...p, [typeKey]: row };
    });

  /** Stamp one signatory across every in-month day. */
  const fillSignoff = (setter: (f: (p: DaySignoff) => DaySignoff) => void, name: string) =>
    setter((p) => {
      const next = { ...p };
      WASTE_DAYS.forEach((d) => { if (d <= lastDay) next[d] = name; });
      return next;
    });

  const markedCount = WASTE_TYPES.reduce(
    (n, t) => n + WASTE_DAYS.filter((d) => d <= lastDay && grid[t.key]?.[d]).length, 0);
  const totalCells = WASTE_TYPES.length * lastDay;

  const handleSubmit = async () => {
    if (!month) { setError("Month is required."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse,
      month,
      // `area` is the "location:" field on the printed format.
      area,
      // Array of { waste_type, day1..day31 } — the shape the column was designed
      // for. The old object-keyed-by-label shape still loads (see readWasteRow).
      grid: WASTE_TYPES.map((t) => {
        const row: Record<string, any> = { waste_type: t.label, key: t.key };
        WASTE_DAYS.forEach((d) => { row[`day${d}`] = grid[t.key]?.[d] || ""; });
        return row;
      }),
      checked_by_days: checkedDays,
      verified_by_days: verifiedDays,
      // Scalar columns keep the list page and generic record view working.
      checked_by: WASTE_DAYS.map((d) => checkedDays[d]).find(Boolean) || "",
      verified_by: WASTE_DAYS.map((d) => verifiedDays[d]).find(Boolean) || "",
      remarks,
    };
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("waste-disposal", payload);
        router.push("/documentations/waste-disposal");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  const dayCellTone = (v: string) =>
    v === "✓" ? "bg-emerald-100 text-emerald-700"
    : v === "✕" ? "bg-red-100 text-red-700"
    : "text-ink-300";

  return (
    <div className="max-w-full mx-auto space-y-4">
      {/* Document identity */}
      <section className="surface-card overflow-hidden">
        <div className="px-4 sm:px-6 py-4 flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500">
              Candor Foods Private Limited
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-ink-600 tracking-tight mt-1">
              Waste Disposal Record
            </h1>
            <p className="text-xs text-ink-400 font-medium mt-1">
              Document No: <span className="font-mono text-ink-500">{meta.docNo}</span>
              {meta.issueNo && (
                <span className="text-ink-300"> · Issue {meta.issueNo} · Rev {meta.revisionNo}</span>
              )}
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-cream-200 border border-cream-300 px-3 py-1.5 text-xs font-bold text-ink-600">
            <span className={`w-2 h-2 rounded-full ${warehouse === "A185" ? "bg-blue-500" : "bg-emerald-500"}`} />
            {warehouse}
          </span>
        </div>
      </section>

      {/* Month and location */}
      <section className="surface-card px-4 sm:px-6 py-5">
        <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
          <div>
            <label className="label-base" htmlFor="wd-month">
              Month <span className="text-brand-500">*</span>
            </label>
            <input
              id="wd-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label className="label-base" htmlFor="wd-area">Location</label>
            <input
              id="wd-area"
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="e.g. Production Floor"
              className="input-base"
            />
          </div>
        </div>
      </section>

      {/* Day grid */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-ink-600">Daily Disposal</h2>
            <p className="text-[11px] text-ink-400 font-medium mt-0.5">
              Click a day to cycle it: blank → ✓ disposed → ✕ not disposed.
              {month && <> Showing {lastDay} days.</>}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-ink-400 tabular-nums">
            {markedCount} / {totalCells} days marked
          </span>
        </header>

        {/* Row fill shortcuts */}
        {!shortcutsBlocked && (
        <div className="px-4 sm:px-6 py-3 border-b border-cream-300 flex flex-wrap items-center gap-x-5 gap-y-2">
          {WASTE_TYPES.map((t) => (
            <div key={t.key} className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-ink-500">{t.label}</span>
              <button
                type="button"
                onClick={() => fillRow(t.key, "✓")}
                className="rounded-md border border-cream-300 bg-cream-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:border-emerald-400"
                title={`Mark every day of the month disposed`}
              >
                Tick all
              </button>
              <button
                type="button"
                onClick={() => fillRow(t.key, "")}
                className="rounded-md border border-cream-300 bg-cream-50 px-2 py-1 text-[11px] font-semibold text-ink-400 hover:border-brand-500"
                title="Clear this row"
              >
                Clear
              </button>
            </div>
          ))}
        </div>
        )}

        <div className="overflow-x-auto">
          <table className="text-[11px] border-separate border-spacing-0">
            <thead>
              <tr className="bg-cream-200/70 text-ink-500">
                <th className="sticky left-0 z-10 bg-cream-200 px-3 py-2 text-left font-bold text-[11px] uppercase tracking-wide min-w-[210px] border-r border-cream-300">
                  Type of Waste
                </th>
                {WASTE_DAYS.map((d) => (
                  <th
                    key={d}
                    className={`px-0 py-2 text-center font-bold w-[26px] min-w-[26px] tabular-nums ${d > lastDay ? "text-ink-300/60" : ""}`}
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Location band, as printed */}
              <tr>
                <td
                  colSpan={WASTE_DAYS.length + 1}
                  className="sticky left-0 bg-cream-200/60 px-3 py-1.5 text-[11px] font-bold text-ink-500 border-y border-cream-300"
                >
                  location: <span className="font-normal text-ink-400">{area || "—"}</span>
                </td>
              </tr>

              {WASTE_TYPES.map((t) => (
                <tr key={t.key} className="border-t border-cream-300">
                  <td className="sticky left-0 z-10 bg-cream-50 px-3 py-2 font-semibold text-ink-600 border-r border-cream-300 align-middle">
                    {t.label}
                  </td>
                  {WASTE_DAYS.map((d) => {
                    const locked = d > lastDay;
                    const val = grid[t.key]?.[d] || "";
                    return (
                      <td key={d} className="p-0 border-l border-cream-300/70">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => cycle(t.key, d)}
                          aria-label={`${t.label} — day ${d}`}
                          className={`w-full h-9 text-center font-bold select-none transition-colors
                            ${locked ? "bg-cream-200/40 cursor-not-allowed" : `hover:bg-brand-50 ${dayCellTone(val)}`}`}
                        >
                          {locked ? "" : val}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Per-day sign-off, as printed */}
              {([
                { label: "Checked By", days: checkedDays, set: setCheckedDays },
                { label: "Verified By", days: verifiedDays, set: setVerifiedDays },
              ] as const).map((band) => (
                <tr key={band.label} className="border-t border-cream-300">
                  <td className="sticky left-0 z-10 bg-cream-50 px-3 py-2 font-semibold text-ink-600 border-r border-cream-300">
                    {band.label}
                  </td>
                  {WASTE_DAYS.map((d) => {
                    const locked = d > lastDay;
                    return (
                      <td key={d} className="p-0 border-l border-cream-300/70">
                        <input
                          type="text"
                          disabled={locked}
                          value={locked ? "" : band.days[d] || ""}
                          onChange={(e) => band.set((p) => ({ ...p, [d]: e.target.value }))}
                          aria-label={`${band.label} — day ${d}`}
                          title={band.days[d] || ""}
                          className={`w-full h-9 px-0.5 text-center text-[10px] text-ink-600 bg-transparent border-0
                            focus:outline-none focus:bg-brand-50 focus:ring-1 focus:ring-inset focus:ring-brand-500/40
                            ${locked ? "bg-cream-200/40 cursor-not-allowed" : ""}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Apply a signatory across the month */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Sign-off</h2>
          <p className="text-[11px] text-ink-400 font-medium mt-0.5">
            Pick a name to stamp it across every day above, then edit individual days in the grid where someone else signed.
          </p>
        </header>
        {!shortcutsBlocked && (
        <div className="px-4 sm:px-6 py-5 grid gap-4 sm:grid-cols-2 max-w-2xl">
          <SignaturePicker
            label="Checked By — all days"
            value=""
            onChange={(v) => v && fillSignoff(setCheckedDays, v)}
            options={HYGIENE_CHECKED_BY_OPTIONS}
            inputCls="input-base"
          />
          <SignaturePicker
            label="Verified By — all days"
            value=""
            onChange={(v) => v && fillSignoff(setVerifiedDays, v)}
            options={QC_VERIFIED_BY_OPTIONS}
            inputCls="input-base"
          />
        </div>
        )}
      </section>

      {/* Remarks */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Remarks (if any)</h2>
        </header>
        <div className="px-4 sm:px-6 py-5">
          <textarea
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={3}
            placeholder="Anything worth noting about this month's disposal…"
            className="input-base resize-y"
            aria-label="Remarks"
          />
        </div>
      </section>

      {/* Submit */}
      {error && (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {error}
        </div>
      )}
      <div className="flex items-center justify-end gap-3 pb-2">
        <span className="text-xs text-ink-400 font-medium">
          Prepared By: FST &nbsp;·&nbsp; Approved By: FSTL
        </span>
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
          {submitting ? "Saving…" : isEdit ? "Update Record" : "Submit Record"}
        </button>
      </div>
    </div>
  );
}

// ===================== F.53 — Chemical Preparation Record =====================
interface ChemRow { id: number; date: string; chemicalName: string; expiryDate: string; manufacturer: string; qtyChemical: string; qtyWater: string; dilutionPercent: string; preparedBy: string; verifiedBy: string; }
const eChem = (id: number): ChemRow => ({ id, date: "", chemicalName: "", expiryDate: "", manufacturer: "", qtyChemical: "", qtyWater: "", dilutionPercent: "", preparedBy: "", verifiedBy: "" });

const CHEM_FIELDS: RowField<ChemRow>[] = [
  { key: "date", label: "Date", type: "date", minWidth: "140px" },
  { key: "chemicalName", label: "Chemical Name", minWidth: "160px" },
  { key: "expiryDate", label: "Expiry Date", type: "date", minWidth: "140px" },
  { key: "manufacturer", label: "Manufacturer", minWidth: "140px" },
  { key: "qtyChemical", label: "Qty Chemical (ml/g)", type: "number", minWidth: "110px" },
  { key: "qtyWater", label: "Qty Water (ml)", type: "number", minWidth: "110px" },
  { key: "dilutionPercent", label: "Dilution %", type: "number", minWidth: "90px" },
  { key: "preparedBy", label: "Prepared By", signers: HYGIENE_CHECKED_BY_OPTIONS, minWidth: "160px" },
  { key: "verifiedBy", label: "Verified By", signers: QC_VERIFIED_BY_OPTIONS, minWidth: "160px" },
];

export function ChemicalPreparationRecord({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const [rows, setRows] = useState<ChemRow[]>(() => {
    if (initialData?.rows && Array.isArray(initialData.rows)) {
      return initialData.rows.map((r: any, i: number) => ({
        id: i + 1, date: r.date || "", chemicalName: r.chemical_name || "", expiryDate: r.expiry_date || "",
        manufacturer: r.manufacturer || "", qtyChemical: r.qty_chemical?.toString() || "", qtyWater: r.qty_water?.toString() || "",
        dilutionPercent: r.dilution_percent?.toString() || "", preparedBy: r.prepared_by || "", verifiedBy: r.verified_by || "",
      }));
    }
    return Array.from({ length: 5 }, (_, i) => eChem(i + 1));
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Next id is one past the highest, so removing a middle row never reuses an id.
  const add = () => setRows((p) => [...p, eChem(Math.max(0, ...p.map((r) => r.id)) + 1)]);
  const rm = (id: number) => setRows((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : p));
  const up = (id: number, f: keyof ChemRow, v: string) => setRows((p) => p.map((r) => (r.id === id ? { ...r, [f]: v } : r)));

  const handleSubmit = async () => {
    const filled = rows.filter((r) => r.chemicalName || r.date);
    if (!isEdit && filled.length === 0) { setError("Fill at least one row (date or chemical name)."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse(),
      rows: filled.map((r) => ({
        date: r.date, chemical_name: r.chemicalName, expiry_date: r.expiryDate, manufacturer: r.manufacturer,
        qty_chemical: r.qtyChemical ? Number(r.qtyChemical) : null, qty_water: r.qtyWater ? Number(r.qtyWater) : null,
        dilution_percent: r.dilutionPercent ? Number(r.dilutionPercent) : null, prepared_by: r.preparedBy, verified_by: r.verifiedBy,
      })),
    };
    try {
      if (onSubmit) { await onSubmit(payload); setSubmitting(false); }
      else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("chemical-preparation", payload);
        router.push("/documentations/chemical-preparation");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <DocIdentityCard
        title="Chemical Preparation Record — Housekeeping"
        docNo="CFPLA.C4.F.53"
        warehouse={warehouse}
        note="Rows with neither a date nor a chemical name are not saved."
      />
      <RowsEditor title="Preparation Entries" rows={rows} fields={CHEM_FIELDS} onChange={up} onAdd={add} onRemove={rm} />
      <FormFooter error={error} submitting={submitting} isEdit={isEdit} onSubmit={handleSubmit} />
    </div>
  );
}

// ===================== F.55 / F.57 — Housekeeping Deep Cleaning Record =====================
// Two controlled formats behind one screen:
//   A185 -> CFPLB.C4.F.57 — 11 scheduled areas, carries an "Area:" header field
//   W202 -> CFPLA.C4.F.55 — 14 scheduled areas, no Area field
// Row seeds live in @/config/deepCleaningAreas so the print page reads the same list.

const DC_WEEKS = ["w1", "w2", "w3", "w4"] as const;
type DcWeek = (typeof DC_WEEKS)[number];
const DC_WEEK_LABELS: Record<DcWeek, string> = { w1: "Week 1", w2: "Week 2", w3: "Week 3", w4: "Week 4" };

interface DcRow { sr: number; area: string; method: string; freq: string; w1: string; w2: string; w3: string; w4: string; }

const emptyWeeks = (): Record<DcWeek, string> => ({ w1: "", w2: "", w3: "", w4: "" });

/** Colour the frequency pill so the cadence reads at a glance down the column. */
const freqTone = (freq: string) =>
  freq === "M" ? "bg-blue-100 text-blue-700"
  : freq === "FD" ? "bg-purple-100 text-purple-700"
  : freq === "D" ? "bg-amber-100 text-amber-700"
  : "bg-emerald-100 text-emerald-700";

/**
 * Build the editable grid for `warehouse`, merging anything already saved.
 * Saved rows are matched by area name, so a record keeps its dates even if the
 * seed list is later reordered. Legacy records that stored a `weeks` object
 * keyed by area (never persisted — the column is `rows` — but tolerated here)
 * are read too.
 */
function seedDeepCleanRows(warehouse: string, initialData?: Record<string, any>): DcRow[] {
  const saved: Record<string, any> = {};
  if (Array.isArray(initialData?.rows)) {
    initialData!.rows.forEach((r: any) => {
      if (r?.area) saved[String(r.area).trim().toLowerCase()] = r;
    });
  } else if (initialData?.weeks && typeof initialData.weeks === "object") {
    Object.entries(initialData.weeks).forEach(([a, w]: [string, any]) => {
      saved[a.trim().toLowerCase()] = { week1: w?.w1, week2: w?.w2, week3: w?.w3, week4: w?.w4 };
    });
  }
  return deepCleanItemsFor(warehouse).map((item) => {
    const prev = saved[item.area.trim().toLowerCase()] || {};
    return {
      sr: item.sr,
      area: item.area,
      method: item.method,
      freq: item.freq,
      w1: prev.week1 ?? prev.w1 ?? "",
      w2: prev.week2 ?? prev.w2 ?? "",
      w3: prev.week3 ?? prev.w3 ?? "",
      w4: prev.week4 ?? prev.w4 ?? "",
    };
  });
}

export function DeepCleaningRecord({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  // The column date fill is super admins only.
  const shortcutsBlocked = useFormShortcutsBlocked();
  // The record's own plant wins over the selector, so opening an A185 sheet from
  // a W202 session still edits it against the format it was filed under.
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const showArea = hasAreaField(warehouse);
  const docNo = deepCleanDocNo(warehouse);

  const [month, setMonth] = useState(() => initialData?.month || "");
  const [area, setArea] = useState(() => initialData?.area || "");
  const [rows, setRows] = useState<DcRow[]>(() => seedDeepCleanRows(warehouse, initialData));
  const [checkedByWeeks, setCheckedByWeeks] = useState<Record<DcWeek, string>>(() => ({
    ...emptyWeeks(),
    ...(initialData?.checked_by_weeks || {}),
    ...(initialData?.checked_by && !initialData?.checked_by_weeks ? { w1: initialData.checked_by } : {}),
  }));
  const [verifiedByWeeks, setVerifiedByWeeks] = useState<Record<DcWeek, string>>(() => ({
    ...emptyWeeks(),
    ...(initialData?.verified_by_weeks || {}),
    ...(initialData?.verified_by && !initialData?.verified_by_weeks ? { w1: initialData.verified_by } : {}),
  }));
  const [observations, setObservations] = useState(() => initialData?.observations || "");
  const [correctiveActions, setCorrectiveActions] = useState(() => initialData?.corrective_actions || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const setWeek = (idx: number, week: DcWeek, value: string) =>
    setRows((p) => p.map((r, i) => (i === idx ? { ...r, [week]: value } : r)));

  /** Stamp one date down a whole week column — the common case when a sweep happens in one go. */
  const fillColumn = (week: DcWeek, value: string) =>
    setRows((p) => p.map((r) => ({ ...r, [week]: value })));

  const filledCount = rows.reduce((n, r) => n + DC_WEEKS.filter((w) => r[w]).length, 0);
  const totalCells = rows.length * 4;

  const handleSubmit = async () => {
    if (!month) { setError("Month is required."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse,
      month,
      // `area` only exists on the A185 format; sending "" for W202 is harmless.
      area: showArea ? area : "",
      // Column is `rows` (JSONB), not `weeks` — a payload keyed `weeks` is
      // dropped by the backend column filter and the whole grid is lost.
      rows: rows.map((r) => ({
        sr: r.sr, area: r.area, method: r.method, freq: r.freq,
        week1: r.w1, week2: r.w2, week3: r.w3, week4: r.w4,
      })),
      checked_by_weeks: checkedByWeeks,
      verified_by_weeks: verifiedByWeeks,
      // Scalar columns keep the list page and the generic record view working;
      // the paper signs per week, so take the first week actually signed.
      checked_by: DC_WEEKS.map((w) => checkedByWeeks[w]).find(Boolean) || "",
      verified_by: DC_WEEKS.map((w) => verifiedByWeeks[w]).find(Boolean) || "",
      observations,
      corrective_actions: correctiveActions,
    };
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("deep-cleaning", payload);
        router.push("/documentations/deep-cleaning");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Document identity */}
      <section className="surface-card overflow-hidden">
        <div className="px-4 sm:px-6 py-4 flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500">
              Candor Foods Private Limited
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-ink-600 tracking-tight mt-1">
              Housekeeping Deep Cleaning Record
            </h1>
            <p className="text-xs text-ink-400 font-medium mt-1">
              Document No: <span className="font-mono text-ink-500">{docNo}</span>
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-cream-200 border border-cream-300 px-3 py-1.5 text-xs font-bold text-ink-600">
            <span className={`w-2 h-2 rounded-full ${warehouse === "A185" ? "bg-blue-500" : "bg-emerald-500"}`} />
            {warehouse}
          </span>
        </div>
      </section>

      {/* Period and area */}
      <section className="surface-card px-4 sm:px-6 py-5">
        <div className={`grid gap-4 ${showArea ? "sm:grid-cols-2" : "sm:grid-cols-1 max-w-xs"}`}>
          <div>
            <label className="label-base" htmlFor="dc-month">
              Month <span className="text-brand-500">*</span>
            </label>
            <input
              id="dc-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="input-base"
            />
          </div>
          {showArea && (
            <div>
              <label className="label-base" htmlFor="dc-area">Area</label>
              <input
                id="dc-area"
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Production Floor"
                className="input-base"
              />
            </div>
          )}
        </div>
      </section>

      {/* Cleaning schedule */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-ink-600">Cleaning Schedule</h2>
            <p className="text-[11px] text-ink-400 font-medium mt-0.5">{DEEP_CLEAN_FREQ_LEGEND}</p>
          </div>
          <span className="text-[11px] font-semibold text-ink-400 tabular-nums">
            {filledCount} / {totalCells} dates filled
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="bg-cream-200/70 text-ink-500">
                <th className="px-2 py-2.5 text-center font-bold text-[11px] uppercase tracking-wide w-14">Sr.</th>
                <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide">Area</th>
                <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide">Method</th>
                <th className="px-2 py-2.5 text-center font-bold text-[11px] uppercase tracking-wide w-20">Freq</th>
                {DC_WEEKS.map((w) => (
                  <th key={w} className="px-2 py-2 text-center font-bold text-[11px] uppercase tracking-wide w-[136px]">
                    <div>{DC_WEEK_LABELS[w]}</div>
                    {!shortcutsBlocked && (
                    <input
                      type="date"
                      aria-label={`Fill every row with one date for ${DC_WEEK_LABELS[w]}`}
                      title="Fill this date down the whole column"
                      onChange={(e) => fillColumn(w, e.target.value)}
                      className="mt-1 w-full rounded-md border border-cream-300 bg-cream-50 px-1.5 py-1 text-[11px] font-normal text-ink-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
                    />
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.area} className="border-t border-cream-300 even:bg-cream-100/40 hover:bg-brand-50/40 transition-colors">
                  <td className="px-2 py-2 text-center text-ink-400 font-semibold tabular-nums">{row.sr}</td>
                  <td className="px-3 py-2 font-semibold text-ink-600">{row.area}</td>
                  <td className="px-3 py-2 text-ink-400 text-xs">{row.method}</td>
                  <td className="px-2 py-2 text-center">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${freqTone(row.freq)}`}
                      title={DEEP_CLEAN_FREQ_LABELS[row.freq] || row.freq}
                    >
                      {row.freq}
                    </span>
                  </td>
                  {DC_WEEKS.map((w) => (
                    <td key={w} className="px-1.5 py-1.5">
                      <input
                        type="date"
                        aria-label={`${row.area} — ${DC_WEEK_LABELS[w]}`}
                        value={row[w]}
                        onChange={(e) => setWeek(idx, w, e.target.value)}
                        className="w-full rounded-md border border-cream-300 bg-cream-50 px-1.5 py-1.5 text-xs text-ink-600 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Weekly sign-off */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Weekly Sign-off</h2>
          <p className="text-[11px] text-ink-400 font-medium mt-0.5">
            The format is signed once per week column — leave a week blank if it was not worked.
          </p>
        </header>
        <div className="px-4 sm:px-6 py-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DC_WEEKS.map((w) => (
            <div key={w} className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-500 pb-1.5 border-b border-cream-300">
                {DC_WEEK_LABELS[w]}
              </p>
              <SignaturePicker
                label="Checked By"
                value={checkedByWeeks[w]}
                onChange={(v) => setCheckedByWeeks((p) => ({ ...p, [w]: v }))}
                options={HYGIENE_CHECKED_BY_OPTIONS}
                inputCls="input-base"
                labelCls="block text-[11px] font-semibold text-ink-400 mb-1 uppercase tracking-wide"
              />
              <SignaturePicker
                label="Verified By"
                value={verifiedByWeeks[w]}
                onChange={(v) => setVerifiedByWeeks((p) => ({ ...p, [w]: v }))}
                options={QC_VERIFIED_BY_OPTIONS}
                inputCls="input-base"
                labelCls="block text-[11px] font-semibold text-ink-400 mb-1 uppercase tracking-wide"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Observations and corrective actions */}
      <section className="surface-card overflow-hidden">
        <header className="px-4 sm:px-6 py-3.5 border-b border-cream-300 bg-cream-100/60">
          <h2 className="text-sm font-bold text-ink-600">Observations &amp; Corrective Actions</h2>
        </header>
        <div className="px-4 sm:px-6 py-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-base" htmlFor="dc-obs">Observations</label>
            <textarea
              id="dc-obs"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              rows={4}
              placeholder="Anything noted during the month's deep cleaning…"
              className="input-base resize-y"
            />
          </div>
          <div>
            <label className="label-base" htmlFor="dc-ca">Corrective Actions</label>
            <textarea
              id="dc-ca"
              value={correctiveActions}
              onChange={(e) => setCorrectiveActions(e.target.value)}
              rows={4}
              placeholder="What was done about the observations above…"
              className="input-base resize-y"
            />
          </div>
        </div>
      </section>

      {/* Submit */}
      {error && (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {error}
        </div>
      )}
      <div className="flex items-center justify-end gap-3 pb-2">
        <span className="text-xs text-ink-400 font-medium">
          Prepared By: FST &nbsp;·&nbsp; Approved By: FSTL
        </span>
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
          {submitting ? "Saving…" : isEdit ? "Update Record" : "Submit Record"}
        </button>
      </div>
    </div>
  );
}

// ===================== F.57 — Non Conforming Product Report =====================
// META label -> real DB column (the table has one column per field, not a
// single JSON blob) — used to flatten `fields` into the create/update payload
// and to unflatten a saved record back into `fields` for editing.
const NCP_META_TO_DB: Record<string, string> = {
  "Non Conformity No.": "non_conformity_no",
  "Supplier": "supplier",
  "Broker": "broker",
  "Others": "others",
  "Detected By": "detected_by",
  "Invoice/Challan/GRN/PO No./Batch No": "invoice_ref",
  "R.C. No.": "rc_no",
  "Reason for Non Conformity": "reason",
  "Food Safety Issue": "food_safety_issue",
  "Description": "description",
  "Documented By": "documented_by",
};

// Long free-text answers get a textarea; the rest stay single-line.
const NCP_LONG_FIELDS = new Set(["Reason for Non Conformity", "Food Safety Issue", "Description"]);
const NCP_DISPOSITIONS = ["Rejected", "Returned to Supplier/Broker", "Accepted by Dispensation"];

export function NonConformingProductReport({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const [fields, setFields] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (initialData) {
      Object.entries(NCP_META_TO_DB).forEach(([label, col]) => { init[label] = String(initialData[col] || ""); });
      init["details"] = String(initialData.disposition_details || "");
      init["authorizedPerson"] = String(initialData.authorized_person || "");
      init["receivedBy"] = String(initialData.received_by || "");
    }
    return init;
  });
  const [disposition, setDisposition] = useState<string[]>(() => {
    if (initialData?.disposition && Array.isArray(initialData.disposition)) return initialData.disposition;
    return [];
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const up = (k: string, v: string) => setFields((p) => ({ ...p, [k]: v }));
  const toggleDisp = (d: string) => setDisposition((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  const handleSubmit = async () => {
    if (!isEdit && !fields["Reason for Non Conformity"]?.trim()) { setError("Reason for Non Conformity is required."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse() || null,
      disposition,
      disposition_details: fields["details"] || "",
      authorized_person: fields["authorizedPerson"] || "",
      received_by: fields["receivedBy"] || "",
    };
    Object.entries(NCP_META_TO_DB).forEach(([label, col]) => { payload[col] = fields[label] || ""; });
    try {
      if (onSubmit) { await onSubmit(payload); setSubmitting(false); }
      else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("non-conforming-product", payload);
        router.push("/documentations/non-conforming-product");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  const labels = Object.keys(NCP_META_TO_DB);
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <DocIdentityCard title="Product Non Conformity / Rejection Record" docNo="CFPLA.C5.F.57" warehouse={warehouse} />

      <FormSection title="Non Conformity Details">
        <div className="grid gap-4 sm:grid-cols-2">
          {labels.map((l) => {
            const required = l === "Reason for Non Conformity";
            return (
              <div key={l} className={NCP_LONG_FIELDS.has(l) ? "sm:col-span-2" : ""}>
                <label className="label-base">{l}{required && <span className="text-brand-500"> *</span>}</label>
                {NCP_LONG_FIELDS.has(l) ? (
                  <textarea rows={l === "Description" ? 3 : 2} value={fields[l] || ""} onChange={(e) => up(l, e.target.value)} className="input-base resize-y" />
                ) : (
                  <input type="text" value={fields[l] || ""} onChange={(e) => up(l, e.target.value)} className="input-base" />
                )}
              </div>
            );
          })}
        </div>
      </FormSection>

      <FormSection title="Suggested Disposition of Material">
        <div className="flex flex-wrap gap-2 mb-4">
          {NCP_DISPOSITIONS.map((d) => {
            const on = disposition.includes(d);
            return (
              <button
                key={d}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggleDisp(d)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-semibold transition-colors ${on ? "bg-warning-50 border-warning-500 text-warning-800" : "bg-white border-cream-300 text-ink-500 hover:border-brand-500"}`}
              >
                <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${on ? "bg-warning-500 border-warning-500 text-white" : "border-ink-300"}`}>{on ? "✓" : ""}</span>
                {d}
              </button>
            );
          })}
        </div>
        <label className="label-base" htmlFor="ncp-details">Details / Contact supplier for investigation</label>
        <textarea id="ncp-details" value={fields["details"] || ""} onChange={(e) => up("details", e.target.value)} rows={3} className="input-base resize-y" />
      </FormSection>

      <FormSection title="Sign-off">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-base" htmlFor="ncp-auth">Authorized Person</label>
            <input id="ncp-auth" type="text" value={fields["authorizedPerson"] || ""} onChange={(e) => up("authorizedPerson", e.target.value)} className="input-base" />
          </div>
          <div>
            <label className="label-base" htmlFor="ncp-recv">Received By</label>
            <input id="ncp-recv" type="text" value={fields["receivedBy"] || ""} onChange={(e) => up("receivedBy", e.target.value)} className="input-base" />
          </div>
        </div>
      </FormSection>

      <FormFooter error={error} submitting={submitting} isEdit={isEdit} onSubmit={handleSubmit} />
    </div>
  );
}

// ===================== F.58 — Re-Work / Re-Cycling / Re-Packing =====================
interface ReworkRow { id: number; date: string; time: string; productNameBatch: string; reason: string; qtyToRework: string; productApproval: string; reworkedProductBatch: string; totalReworkedQty: string; responsibility: string; checkedBy: string; verifiedBy: string; }
const eRW = (id: number): ReworkRow => ({ id, date: "", time: "", productNameBatch: "", reason: "", qtyToRework: "", productApproval: "", reworkedProductBatch: "", totalReworkedQty: "", responsibility: "", checkedBy: "", verifiedBy: "" });

const RW_FIELDS: RowField<ReworkRow>[] = [
  { key: "date", label: "Date", type: "date", minWidth: "140px" },
  { key: "time", label: "Time", type: "time", minWidth: "110px" },
  { key: "productNameBatch", label: "Product & Batch", minWidth: "170px" },
  { key: "reason", label: "Reason for Rework", minWidth: "170px" },
  { key: "qtyToRework", label: "Qty to Rework", minWidth: "110px" },
  { key: "productApproval", label: "Product Approval (Quality)", minWidth: "150px" },
  { key: "reworkedProductBatch", label: "Reworked Product & Batch", minWidth: "170px" },
  { key: "totalReworkedQty", label: "Total Reworked Qty", minWidth: "120px" },
  { key: "responsibility", label: "Responsibility", minWidth: "140px" },
  { key: "checkedBy", label: "Checked By", signers: CHECKED_BY_OPTIONS, minWidth: "160px" },
  { key: "verifiedBy", label: "Verified By", signers: QC_VERIFIED_BY_OPTIONS, minWidth: "160px" },
];

export function ReworkRecyclingRepacking({ initialData, onSubmit, isEdit }: DocFormProps = {}) {
  const router = useRouter();
  const warehouse = initialData?.warehouse || getStoredWarehouse();
  const [rows, setRows] = useState<ReworkRow[]>(() => {
    if (initialData?.rows && Array.isArray(initialData.rows)) {
      return initialData.rows.map((r: any, i: number) => ({
        id: i + 1, date: r.date || "", time: r.time || "", productNameBatch: r.product_name_batch || "",
        reason: r.reason || "", qtyToRework: r.qty_to_rework?.toString() || "", productApproval: r.product_approval || "",
        reworkedProductBatch: r.reworked_product_batch || "", totalReworkedQty: r.total_reworked_qty?.toString() || "",
        responsibility: r.responsibility || "", checkedBy: r.checked_by || "", verifiedBy: r.verified_by || "",
      }));
    }
    return Array.from({ length: 3 }, (_, i) => eRW(i + 1));
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Next id is one past the highest, so removing a middle row never reuses an id.
  const add = () => setRows((p) => [...p, eRW(Math.max(0, ...p.map((r) => r.id)) + 1)]);
  const rm = (id: number) => setRows((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : p));
  const up = (id: number, f: keyof ReworkRow, v: string) => setRows((p) => p.map((r) => (r.id === id ? { ...r, [f]: v } : r)));

  const handleSubmit = async () => {
    const filled = rows.filter((r) => r.date || r.productNameBatch);
    if (!isEdit && filled.length === 0) { setError("Fill at least one row (date or product & batch)."); return; }
    setSubmitting(true);
    setError("");
    const payload: Record<string, any> = {
      warehouse: getStoredWarehouse() || null,
      rows: filled.map((r) => ({
        date: r.date, time: r.time, product_name_batch: r.productNameBatch, reason: r.reason,
        qty_to_rework: r.qtyToRework, product_approval: r.productApproval,
        reworked_product_batch: r.reworkedProductBatch, total_reworked_qty: r.totalReworkedQty,
        responsibility: r.responsibility, checked_by: r.checkedBy, verified_by: r.verifiedBy,
      })),
    };
    try {
      if (onSubmit) { await onSubmit(payload); setSubmitting(false); }
      else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("rework-recycling", payload);
        router.push("/documentations/rework-recycling");
      }
    } catch (e: any) {
      setError(e?.message || "Submit failed. Nothing was saved — check the fields and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <DocIdentityCard
        title="Re-Work / Re-Cycling / Re-Packing Record"
        docNo="CFPLA.C5.F.58"
        warehouse={warehouse}
        note="Rows with neither a date nor a product & batch are not saved."
      />
      <RowsEditor title="Rework Entries" rows={rows} fields={RW_FIELDS} onChange={up} onAdd={add} onRemove={rm} />
      <FormFooter error={error} submitting={submitting} isEdit={isEdit} onSubmit={handleSubmit} />
    </div>
  );
}

export default OutgoingVehicleInspection;
