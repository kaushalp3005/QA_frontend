"use client";
// Building blocks for document create/edit forms, in the same style as the
// Deep Cleaning and Waste Disposal forms: an identity card, titled section
// cards, and a footer with the error message and submit button.
import type { ReactNode } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import SignaturePicker from "@/components/ui/SignaturePicker";
import type { SignatureOption } from "@/lib/signatures";

/** Compact input for table cells and dense rows. */
export const cellInputCls =
  "w-full min-w-0 text-xs sm:text-sm px-2 py-1.5 border border-cream-300 rounded-md bg-white text-ink-600 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500";

/** Document title block: company, form name, document number, plant. */
export function DocIdentityCard({
  title,
  docNo,
  warehouse,
  note,
}: {
  title: string;
  docNo: string;
  warehouse?: string | null;
  note?: ReactNode;
}) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="px-4 sm:px-6 py-4 flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500">
            Candor Foods Private Limited
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-ink-600 tracking-tight mt-1">{title}</h1>
          <p className="text-xs text-ink-400 font-medium mt-1">
            Document No: <span className="font-mono text-ink-500">{docNo}</span>
          </p>
        </div>
        {warehouse && (
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-cream-200 border border-cream-300 px-3 py-1.5 text-xs font-bold text-ink-600">
            <span className={`w-2 h-2 rounded-full ${warehouse === "A185" ? "bg-blue-500" : "bg-emerald-500"}`} />
            {warehouse}
          </span>
        )}
      </div>
      {note && (
        <div className="px-4 sm:px-6 py-2.5 border-t border-cream-300 bg-cream-100/60 text-xs text-ink-400">{note}</div>
      )}
    </section>
  );
}

/** Card with a header bar. `aside` sits at the right of the header (counts, buttons). */
export function FormSection({
  title,
  aside,
  children,
  bodyClassName = "px-4 sm:px-6 py-5",
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section className="surface-card overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-cream-300 bg-cream-100/60">
        <h2 className="text-sm font-bold text-ink-600">{title}</h2>
        {aside && <div className="flex items-center gap-2 shrink-0">{aside}</div>}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Error banner + prepared/approved line + submit button. */
export function FormFooter({
  error,
  submitting,
  isEdit,
  onSubmit,
}: {
  error?: string;
  submitting: boolean;
  isEdit?: boolean;
  onSubmit: () => void;
}) {
  return (
    <>
      {error && (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {error}
        </div>
      )}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pb-2">
        <span className="text-xs text-ink-400 font-medium text-center sm:text-right">
          Prepared By: FST &nbsp;·&nbsp; Approved By: FSTL
        </span>
        <button type="button" onClick={onSubmit} disabled={submitting} className="btn-primary">
          {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {submitting ? "Saving…" : isEdit ? "Update Record" : "Submit Record"}
        </button>
      </div>
    </>
  );
}

export interface RowField<R> {
  key: keyof R & string;
  label: string;
  type?: "text" | "date" | "time" | "number";
  /** Minimum column width on the desktop table, e.g. "140px". */
  minWidth?: string;
  /** Show a signature dropdown (with "Other" free text) instead of a text box. */
  signers?: SignatureOption[];
  placeholder?: string;
}

/**
 * Editable list of rows: a table on tablets and up, one card per row on phones.
 * Values are strings; the parent keeps the rows and decides what to save.
 */
export function RowsEditor<R extends { id: number }>({
  title,
  rows,
  fields,
  onChange,
  onAdd,
  onRemove,
  addLabel = "Add Row",
}: {
  title: string;
  rows: R[];
  fields: RowField<R>[];
  onChange: (id: number, key: keyof R & string, value: string) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
  addLabel?: string;
}) {
  const addBtn = (
    <button type="button" onClick={onAdd} className="btn-outline !px-3 !py-1.5 text-xs">
      <Plus className="h-3.5 w-3.5 mr-1" />
      {addLabel}
    </button>
  );
  const control = (r: R, f: RowField<R>, compact: boolean) => {
    const value = String((r as any)[f.key] ?? "");
    if (f.signers) {
      return (
        <SignaturePicker
          label={f.label}
          value={value}
          onChange={(v) => onChange(r.id, f.key, v)}
          options={f.signers}
          inputCls={compact ? cellInputCls : "input-base"}
          labelCls={compact ? "sr-only" : "label-base"}
        />
      );
    }
    const input = (
      <input
        type={f.type || "text"}
        inputMode={f.type === "number" ? "decimal" : undefined}
        value={value}
        onChange={(e) => onChange(r.id, f.key, e.target.value)}
        placeholder={f.placeholder}
        aria-label={f.label}
        className={compact ? cellInputCls : "input-base"}
      />
    );
    return compact ? input : (
      <div>
        <label className="label-base">{f.label}</label>
        {input}
      </div>
    );
  };

  return (
    <FormSection
      title={title}
      aside={
        <>
          <span className="hidden sm:inline text-[11px] font-semibold text-ink-400">
            {rows.length} {rows.length === 1 ? "row" : "rows"}
          </span>
          {addBtn}
        </>
      }
      bodyClassName=""
    >
      {/* Tablets and up */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-cream-100/60 text-left">
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-400 w-10">#</th>
              {fields.map((f) => (
                <th key={f.key} className="px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-400" style={{ minWidth: f.minWidth || "120px" }}>
                  {f.label}
                </th>
              ))}
              <th className="w-10" aria-label="Remove" />
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-300">
            {rows.map((r, i) => (
              <tr key={r.id} className="hover:bg-cream-100/40 align-top">
                <td className="px-3 py-2 text-xs font-semibold text-ink-400 pt-3.5">{i + 1}</td>
                {fields.map((f) => (
                  <td key={f.key} className="px-1.5 py-2">{control(r, f, true)}</td>
                ))}
                <td className="px-1.5 py-2">
                  <button
                    type="button"
                    onClick={() => onRemove(r.id)}
                    disabled={rows.length <= 1}
                    aria-label={`Remove row ${i + 1}`}
                    className="p-1.5 rounded-md text-ink-300 hover:text-danger-600 hover:bg-danger-50 disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones */}
      <div className="md:hidden divide-y divide-cream-300">
        {rows.map((r, i) => (
          <div key={r.id} className="px-4 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-brand-500">Entry {i + 1}</span>
              <button
                type="button"
                onClick={() => onRemove(r.id)}
                disabled={rows.length <= 1}
                className="inline-flex items-center gap-1 text-xs font-semibold text-ink-400 hover:text-danger-600 disabled:opacity-30 disabled:pointer-events-none"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {fields.map((f) => (
                <div key={f.key} className={f.type === "date" || f.type === "time" || f.type === "number" ? "" : "col-span-2"}>
                  {control(r, f, false)}
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="px-4 py-3">{addBtn}</div>
      </div>
    </FormSection>
  );
}
