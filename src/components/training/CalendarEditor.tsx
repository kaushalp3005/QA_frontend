"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { docsApi } from "@/lib/api/documentations";

// Add / edit one Training Calendar (CFPLA.C7.F.03A): a year from OCT to SEPT
// for one warehouse, with its planned trainings grouped by month.

export interface CalendarItem {
  month: string; // yyyy-mm
  sort_order?: number;
  topic: string;
  trainer?: string | null;
  trainee?: string | null;
  reference?: string | null;
  date_conducted?: string | null;
  fstl_sign?: string | null;
  remarks?: string | null;
  [extra: string]: unknown; // e.g. attendance_id — kept as is
}

export interface CalendarRecord {
  id: number;
  warehouse: string;
  period_start: string;
  period_end: string;
  document_no?: string;
  issue_no?: string;
  issue_date?: string;
  revision_no?: string;
  revision_date?: string;
  items: CalendarItem[];
  footer_note?: string;
}

const MONTHS = ["JAN", "FEB", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCT", "NOV", "DEC"];

/** The 12 months (yyyy-mm) of the year starting October `startYear`. */
export function periodMonths(startYear: number): string[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((9 + i) % 12) + 1; // 10, 11, 12, 1 … 9
    const y = m >= 10 ? startYear : startYear + 1;
    return `${y}-${String(m).padStart(2, "0")}`;
  });
}

const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** Move a yyyy-mm by whole years. */
const shiftMonth = (ym: string, years: number) => {
  const [y, m] = ym.split("-");
  return `${Number(y) + years}-${m}`;
};

const startYearOf = (c: Pick<CalendarRecord, "period_start">) => Number(c.period_start.slice(0, 4));
const dateOnly = (d?: string | null) => (d ? d.slice(0, 10) : "");

/** A training row in the editor: every value a string, plus a stable key. */
interface Row {
  key: string;
  month: string;
  topic: string;
  trainer: string;
  trainee: string;
  reference: string;
  date_conducted: string;
  fstl_sign: string;
  remarks: string;
  extra: Record<string, unknown>;
}

let rowSeq = 0;
const newKey = () => `r${++rowSeq}`;

function toRow(it: CalendarItem): Row {
  const { month, sort_order, topic, trainer, trainee, reference, date_conducted, fstl_sign, remarks, ...extra } = it;
  void sort_order;
  return {
    key: newKey(),
    month,
    topic: topic ?? "",
    trainer: trainer ?? "",
    trainee: trainee ?? "",
    reference: reference ?? "",
    date_conducted: dateOnly(date_conducted),
    fstl_sign: fstl_sign ?? "",
    remarks: remarks ?? "",
    extra,
  };
}

const blankRow = (month: string): Row => ({
  key: newKey(),
  month,
  topic: "",
  trainer: "",
  trainee: "",
  reference: "",
  date_conducted: "",
  fstl_sign: "",
  remarks: "",
  extra: {},
});

const isBlank = (r: Row) =>
  ![r.topic, r.trainer, r.trainee, r.reference, r.date_conducted, r.fstl_sign, r.remarks].some((v) => v.trim());

interface Props {
  warehouse: string;
  /** The calendar being edited, or null to add a new one. */
  calendar: CalendarRecord | null;
  /** Every calendar of this warehouse: to block a second one for the same year and to copy from. */
  existing: CalendarRecord[];
  onCancel: () => void;
  onSaved: (saved: CalendarRecord) => void;
}

export default function CalendarEditor({ warehouse, calendar, existing, onCancel, onSaved }: Props) {
  const isNew = !calendar;
  const latest = existing[0] ?? null; // list is sorted newest first

  const defaultYear = (() => {
    if (calendar) return startYearOf(calendar);
    if (latest) return startYearOf(latest) + 1;
    const now = new Date();
    return now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  })();

  const [startYear, setStartYear] = useState(defaultYear);
  const [meta, setMeta] = useState({
    document_no: calendar?.document_no ?? latest?.document_no ?? "CFPLA.C7.F.03A",
    issue_no: calendar?.issue_no ?? latest?.issue_no ?? "",
    issue_date: dateOnly(calendar?.issue_date ?? latest?.issue_date),
    revision_no: calendar?.revision_no ?? latest?.revision_no ?? "",
    revision_date: dateOnly(calendar?.revision_date ?? latest?.revision_date),
    footer_note: calendar?.footer_note ?? latest?.footer_note ?? "",
  });
  const [rows, setRows] = useState<Row[]>(() =>
    calendar
      ? [...calendar.items]
          .sort((a, b) => a.month.localeCompare(b.month) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map(toRow)
      : []
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const months = useMemo(() => periodMonths(startYear), [startYear]);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const touch = () => setDirty(true);
  const setMetaField = (k: keyof typeof meta, v: string) => {
    setMeta((m) => ({ ...m, [k]: v }));
    touch();
  };

  /** Changing the year moves every training to the same month of the new year. */
  const changeYear = (y: number) => {
    const delta = y - startYear;
    if (!delta) return;
    setRows((rs) => rs.map((r) => ({ ...r, month: shiftMonth(r.month, delta) })));
    setStartYear(y);
    touch();
  };

  const updateRow = (key: string, field: keyof Row, value: string) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
    touch();
  };

  const addRow = (month: string) => {
    setRows((rs) => {
      // Insert after the last row of that month, so months stay in order.
      const last = rs.map((r) => r.month).lastIndexOf(month);
      const at = last >= 0 ? last + 1 : rs.length;
      return [...rs.slice(0, at), blankRow(month), ...rs.slice(at)];
    });
    touch();
  };

  const removeRow = (row: Row) => {
    if (!isBlank(row) && !confirm(`Remove "${row.topic || "this training"}" from ${monthName(row.month)}?`)) return;
    setRows((rs) => rs.filter((r) => r.key !== row.key));
    touch();
  };

  /** Swap with the previous / next row of the same month. */
  const moveRow = (row: Row, dir: -1 | 1) => {
    setRows((rs) => {
      const same = rs.filter((r) => r.month === row.month);
      const i = same.findIndex((r) => r.key === row.key);
      const other = same[i + dir];
      if (!other) return rs;
      return rs.map((r) => (r.key === row.key ? other : r.key === other.key ? row : r));
    });
    touch();
  };

  /** New calendar only: start from last year's trainings, moved one year on, not yet conducted. */
  const copyFrom = (src: CalendarRecord) => {
    if (rows.some((r) => !isBlank(r)) && !confirm("Replace the trainings below with the ones from " +
      `OCT ${startYearOf(src)} – SEPT ${startYearOf(src) + 1}?`)) return;
    const delta = startYear - startYearOf(src);
    setRows(
      [...src.items]
        .sort((a, b) => a.month.localeCompare(b.month) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((it) => {
          const r = toRow(it);
          return {
            ...r,
            month: shiftMonth(r.month, delta),
            date_conducted: "",
            fstl_sign: "",
            remarks: "",
            extra: {}, // drops attendance links of the old year
          };
        })
    );
    touch();
  };

  const cancel = () => {
    if (dirty && !confirm("Discard your changes?")) return;
    onCancel();
  };

  const save = async () => {
    const clash = existing.find((c) => startYearOf(c) === startYear && c.id !== calendar?.id);
    if (clash) {
      toast.error(`${warehouse} already has a calendar for OCT ${startYear} – SEPT ${startYear + 1}.`);
      return;
    }
    const kept = rows.filter((r) => !isBlank(r));
    const missing = kept.find((r) => !r.topic.trim());
    if (missing) {
      toast.error(`Enter the topic for the training in ${monthName(missing.month)}.`);
      return;
    }
    const outside = kept.find((r) => !months.includes(r.month));
    if (outside) {
      toast.error(`A training is in ${monthName(outside.month)}, outside this year. Move or remove it.`);
      return;
    }

    const order: Record<string, number> = {};
    const items: CalendarItem[] = kept.map((r) => {
      order[r.month] = (order[r.month] ?? 0) + 1;
      const opt = (v: string) => v.trim() || null;
      return {
        ...r.extra,
        month: r.month,
        sort_order: order[r.month],
        topic: r.topic.trim(),
        trainer: opt(r.trainer),
        trainee: opt(r.trainee),
        reference: opt(r.reference),
        date_conducted: opt(r.date_conducted),
        fstl_sign: opt(r.fstl_sign),
        remarks: opt(r.remarks),
      };
    });

    const payload = {
      warehouse,
      period_start: `${startYear}-10-01`,
      period_end: `${startYear + 1}-09-30`,
      document_no: meta.document_no.trim() || "CFPLA.C7.F.03A",
      issue_no: meta.issue_no.trim() || null,
      issue_date: meta.issue_date || null,
      revision_no: meta.revision_no.trim() || null,
      revision_date: meta.revision_date || null,
      footer_note: meta.footer_note.trim() || null,
      items,
    };

    setSaving(true);
    try {
      const res = calendar
        ? await docsApi.update("training-calendar", calendar.id, payload)
        : await docsApi.create("training-calendar", payload);
      toast.success(isNew ? "Calendar added" : "Calendar saved");
      setDirty(false);
      onSaved(res.data as CalendarRecord);
    } catch (e: any) {
      toast.error(e?.message || "Could not save the calendar.");
      setSaving(false);
    }
  };

  const years = Array.from({ length: 8 }, (_, i) => defaultYear - 3 + i);
  const copySources = existing.filter((c) => c.items.length > 0);
  const inputCls = "input-base w-full text-sm";
  const labelCls = "block text-[11px] font-semibold uppercase tracking-wide text-ink-400 mb-1";

  return (
    <div className="pb-24">
      {/* Year + document box */}
      <div className="surface-card p-4 sm:p-5 mb-4">
        <h2 className="text-base font-bold text-ink-700 mb-4">
          {isNew ? `New training calendar — ${warehouse}` : `Edit training calendar — ${warehouse}`}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className={labelCls}>For year *</label>
            <select value={startYear} onChange={(e) => changeYear(Number(e.target.value))} className={inputCls}>
              {years.map((y) => (
                <option key={y} value={y}>
                  OCT {y} – SEPT {y + 1}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Document No</label>
            <input value={meta.document_no} onChange={(e) => setMetaField("document_no", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Issue No</label>
            <input value={meta.issue_no} onChange={(e) => setMetaField("issue_no", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Issue Date</label>
            <input type="date" value={meta.issue_date} onChange={(e) => setMetaField("issue_date", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Revision No</label>
            <input value={meta.revision_no} onChange={(e) => setMetaField("revision_no", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Revision Date</label>
            <input type="date" value={meta.revision_date} onChange={(e) => setMetaField("revision_date", e.target.value)} className={inputCls} />
          </div>
        </div>

        {isNew && copySources.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-cream-50 border border-cream-200 px-3 py-2.5">
            <span className="text-xs text-ink-500">Start from an earlier year&apos;s topics:</span>
            {copySources.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => copyFrom(c)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-cream-300 bg-white text-ink-600 hover:bg-cream-100"
              >
                Copy OCT {startYearOf(c)} – SEPT {startYearOf(c) + 1} ({c.items.length})
              </button>
            ))}
            <span className="text-[11px] text-ink-300">Dates conducted and signs are left empty.</span>
          </div>
        )}
      </div>

      {/* Months */}
      <div className="space-y-3">
        {months.map((month) => {
          const monthRows = rows.filter((r) => r.month === month);
          return (
            <section key={month} className="surface-card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-cream-100 border-b border-cream-200">
                <h3 className="text-xs font-bold uppercase tracking-widest text-ink-600">
                  {monthName(month)} <span className="ml-1 font-semibold text-ink-300">{monthRows.length}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => addRow(month)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add training
                </button>
              </div>

              {monthRows.length === 0 ? (
                <p className="px-4 py-3 text-xs text-ink-300">No training planned.</p>
              ) : (
                <div className="divide-y divide-cream-200">
                  {monthRows.map((r, i) => (
                    <div key={r.key} className="p-3 sm:p-4">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                          <div className="sm:col-span-2 lg:col-span-6">
                            <label className={labelCls}>Topic *</label>
                            <input
                              value={r.topic}
                              onChange={(e) => updateRow(r.key, "topic", e.target.value)}
                              placeholder="e.g. Personal hygiene & GMP"
                              className={inputCls}
                              autoFocus={!r.topic && isBlank(r)}
                            />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Trainer</label>
                            <input value={r.trainer} onChange={(e) => updateRow(r.key, "trainer", e.target.value)} className={inputCls} />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Trainee</label>
                            <input value={r.trainee} onChange={(e) => updateRow(r.key, "trainee", e.target.value)} className={inputCls} />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Reference</label>
                            <input value={r.reference} onChange={(e) => updateRow(r.key, "reference", e.target.value)} className={inputCls} />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Date conducted</label>
                            <input
                              type="date"
                              value={r.date_conducted}
                              onChange={(e) => updateRow(r.key, "date_conducted", e.target.value)}
                              className={inputCls}
                            />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Sign of FSTL</label>
                            <input value={r.fstl_sign} onChange={(e) => updateRow(r.key, "fstl_sign", e.target.value)} className={inputCls} />
                          </div>
                          <div className="lg:col-span-2">
                            <label className={labelCls}>Remarks</label>
                            <input value={r.remarks} onChange={(e) => updateRow(r.key, "remarks", e.target.value)} className={inputCls} />
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 pt-5">
                          <button
                            type="button"
                            title="Move up"
                            disabled={i === 0}
                            onClick={() => moveRow(r, -1)}
                            className="p-1.5 rounded-lg text-ink-400 hover:bg-cream-100 disabled:opacity-30"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={i === monthRows.length - 1}
                            onClick={() => moveRow(r, 1)}
                            className="p-1.5 rounded-lg text-ink-400 hover:bg-cream-100 disabled:opacity-30"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Remove"
                            onClick={() => removeRow(r)}
                            className="p-1.5 rounded-lg text-ink-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="surface-card p-4 sm:p-5 mt-4">
        <label className={labelCls}>Footer note</label>
        <textarea
          rows={2}
          value={meta.footer_note}
          onChange={(e) => setMetaField("footer_note", e.target.value)}
          placeholder="e.g. ALL- Workers, Supervisors, FST, …"
          className={`${inputCls} resize-none`}
        />
      </div>

      {/* Sticky save bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-cream-200 bg-white/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-end gap-2">
          <span className="mr-auto text-xs text-ink-400">
            {rows.filter((r) => !isBlank(r)).length} trainings{dirty ? " · unsaved changes" : ""}
          </span>
          <button type="button" onClick={cancel} disabled={saving} className="btn-outline inline-flex items-center gap-2">
            <X className="w-4 h-4" /> Cancel
          </button>
          <button type="button" onClick={save} disabled={saving} className="btn-primary inline-flex items-center gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isNew ? "Add calendar" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
