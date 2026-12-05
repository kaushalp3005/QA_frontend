"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import {
  AddRowButton,
  DocHeader,
  Field,
  RemoveRowButton,
  Section,
  SubmitBar,
} from "@/components/training/FormShell";

/**
 * Responsibilities & Authorities / Absence Cover — CFPLA.C1.F.65. One row per
 * person: name, designation, responsibilities, and the two people who cover
 * for them. Multi-line cells (several names, several duties) keep their lines.
 */

export const ABSENCE_COVER_DOC = {
  no: "CFPLA.C1.F.65",
  name: "RESPONSIBILITIES AND AUTHORITIES/Absence Cover",
  issueDate: "01/11/2017",
  issueNo: "03",
  revisionDate: "22/09/2026",
  revisionNo: "02",
};

export interface AbsenceRow {
  name: string;
  designation: string;
  responsibilities: string;
  cover_1: string;
  cover_2: string;
}

const EMPTY: AbsenceRow = { name: "", designation: "", responsibilities: "", cover_1: "", cover_2: "" };

interface Props {
  initialData?: Record<string, any>;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  isEdit?: boolean;
}

type Row = AbsenceRow & { key: number };
let nextKey = 1;
const withKey = (r: Partial<AbsenceRow>): Row => ({ key: nextKey++, ...EMPTY, ...r });

export function AbsenceCoverForm({ initialData, onSubmit, isEdit }: Props = {}) {
  const seed = initialData;
  const [effectiveDate, setEffectiveDate] = useState<string>(seed?.effective_date || "");
  const [remarks, setRemarks] = useState<string>(seed?.remarks || "");
  const [rows, setRows] = useState<Row[]>(() =>
    Array.isArray(seed?.rows) && seed!.rows.length
      ? seed!.rows.map((r: any) => withKey(r))
      : [withKey({}), withKey({}), withKey({})]
  );
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const patch = (key: number, field: keyof AbsenceRow, value: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const move = (idx: number, dir: -1 | 1) =>
    setRows((prev) => {
      const to = idx + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });

  const handleSubmit = async () => {
    if (!effectiveDate) {
      alert("Effective date is required.");
      return;
    }
    const clean = rows
      .map(({ key: _k, ...r }) => ({
        name: r.name.trim(),
        designation: r.designation.trim(),
        responsibilities: r.responsibilities.trim(),
        cover_1: r.cover_1.trim(),
        cover_2: r.cover_2.trim(),
      }))
      .filter((r) => Object.values(r).some(Boolean));
    if (clean.length === 0) {
      alert("Add at least one person.");
      return;
    }
    const payload: Record<string, any> = {
      warehouse: seed?.warehouse || getStoredWarehouse(),
      effective_date: effectiveDate,
      rows: clean,
      remarks: remarks.trim() || null,
    };
    setSubmitting(true);
    setSuccess(false);
    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        const { docsApi } = await import("@/lib/api/documentations");
        await docsApi.create("absence-cover", payload);
        setSuccess(true);
      }
    } catch (e: any) {
      alert(e?.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  const ta = "input-base resize-y text-sm";

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5 pb-2">
      <DocHeader
        title="Responsibilities & Authorities — Absence Cover"
        docNo={ABSENCE_COVER_DOC.no}
        meta={`Issue ${ABSENCE_COVER_DOC.issueNo} · Rev ${ABSENCE_COVER_DOC.revisionNo} · ${ABSENCE_COVER_DOC.revisionDate}`}
      />

      <Section title="Details">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Effective Date *">
            <input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} className="input-base" />
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <input type="text" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="input-base" placeholder="Optional" />
          </Field>
        </div>
      </Section>

      <Section title={`People (${rows.length})`} hint="One line per name or duty — line breaks are kept on the print">
        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div key={row.key} className="rounded-xl border border-cream-300 bg-cream-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-6 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-xs font-bold text-brand-600">
                  {idx + 1}
                </span>
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Name (1)">
                    <textarea rows={2} value={row.name} onChange={(e) => patch(row.key, "name", e.target.value)} className={ta} placeholder="e.g. Mr. Sachin More" />
                  </Field>
                  <Field label="Designation">
                    <textarea rows={2} value={row.designation} onChange={(e) => patch(row.key, "designation", e.target.value)} className={ta} placeholder="e.g. Head of Production" />
                  </Field>
                  <Field label="Absence Cover (2)">
                    <textarea rows={2} value={row.cover_1} onChange={(e) => patch(row.key, "cover_1", e.target.value)} className={ta} placeholder="First cover" />
                  </Field>
                  <Field label="Absence Cover (3)">
                    <textarea rows={2} value={row.cover_2} onChange={(e) => patch(row.key, "cover_2", e.target.value)} className={ta} placeholder="Second cover" />
                  </Field>
                  <Field label="Responsibilities" className="sm:col-span-2 lg:col-span-4">
                    <textarea rows={3} value={row.responsibilities} onChange={(e) => patch(row.key, "responsibilities", e.target.value)} className={ta} placeholder="One duty per line" />
                  </Field>
                </div>
                <div className="mt-5 flex shrink-0 flex-col items-center gap-1">
                  <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded-md p-1.5 text-ink-400 hover:bg-cream-200 disabled:opacity-30" aria-label={`Move row ${idx + 1} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} disabled={idx === rows.length - 1} className="rounded-md p-1.5 text-ink-400 hover:bg-cream-200 disabled:opacity-30" aria-label={`Move row ${idx + 1} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <RemoveRowButton onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))} label={`Remove row ${idx + 1}`} />
                </div>
              </div>
            </div>
          ))}
          <AddRowButton label="Add Person" onClick={() => setRows((prev) => [...prev, withKey({})])} />
        </div>
      </Section>

      <SubmitBar
        submitting={submitting}
        isEdit={isEdit}
        success={success}
        onSubmit={handleSubmit}
        note="Prepared by: HR · Approved by: FSTL"
      />
    </div>
  );
}
