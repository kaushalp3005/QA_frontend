"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, Pencil, Printer, Trash2, Loader2, Sparkles } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { docsApi, isDocAdminFor } from "@/lib/api/documentations";
import { useDocEditBlocked } from "@/lib/useFormRestrictions";
import { normalizeDCCRecord, sectionsToShow, docNoForWarehouse, getTabDef, DCC_DAYS, type NormalizedDCCRecord } from "@/lib/dailyCleaning";

const DAY_LIST = Array.from({ length: DCC_DAYS }, (_, i) => i + 1);

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12" → "December 2026"; anything else is shown as stored. */
function monthLabel(month: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(month || "");
  const idx = m ? Number(m[2]) - 1 : -1;
  return m && idx >= 0 && idx < 12 ? `${MONTH_NAMES[idx]} ${m[1]}` : month;
}

export default function ViewDailyCleaningChecklist() {
  // Editing saved Documentation records is for admins (qc_users.is_super_admin).
  const editBlocked = useDocEditBlocked("dailycleaningchecklist");
  const params = useParams();
  const id = Number(params.id);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState<NormalizedDCCRecord | null>(null);
  const [warehouse, setWarehouse] = useState<string | null>(null);
  const [prevId, setPrevId] = useState<number | null>(null);
  const [nextId, setNextId] = useState<number | null>(null);
  const admin = isDocAdminFor(warehouse);

  useEffect(() => {
    setLoading(true);
    docsApi
      .get("dailycleaningchecklist", id)
      .then((res) => {
        setData(normalizeDCCRecord(res.data));
        setWarehouse(res.data.warehouse ?? null);
        setPrevId(res.data._prev_id ?? null);
        setNextId(res.data._next_id ?? null);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this record?")) return;
    try {
      await docsApi.delete("dailycleaningchecklist", id);
      router.push("/documentations/dailycleaningchecklist");
    } catch (e: any) {
      alert(e?.message || "Delete failed");
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          <p className="text-sm text-ink-400">Loading record…</p>
        </div>
      </DashboardLayout>
    );
  }

  if (notFound || !data) {
    return (
      <DashboardLayout>
        <p className="text-center py-20 text-sm text-danger-600 font-semibold">Record not found.</p>
      </DashboardLayout>
    );
  }

  // Sections with entries (a whole-month record holds every tab, most may be empty).
  const shown = sectionsToShow(data.sections);
  const single = data.sections.length === 1 ? data.sections[0] : null;
  const heading = single ? single.title : "Daily Cleaning Checklist";
  const headDocNo = docNoForWarehouse(single ? single.documentNo : "CFPLA.C4.F.54", warehouse);

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => router.push("/documentations/dailycleaningchecklist")}
              className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-cream-50 border border-cream-300 text-ink-500 hover:text-brand-500 hover:border-brand-500 shadow-soft transition-colors"
              title="Back to list"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>
            <div className="shrink-0 w-11 h-11 rounded-xl bg-brand-500 text-white flex items-center justify-center shadow-brand">
              <Sparkles className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-ink-600 tracking-tight leading-tight truncate">{heading}</h1>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="inline-flex items-center rounded-full bg-brand-50 text-brand-600 text-[11px] font-semibold px-2 py-0.5">{headDocNo}</span>
                <span className="text-xs text-ink-400 font-medium">Record #{id}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => prevId && router.push(`/documentations/dailycleaningchecklist/${prevId}`)}
              disabled={!prevId}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-cream-300 text-ink-500 hover:bg-cream-100 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Previous record"
            >
              <ChevronLeft className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => nextId && router.push(`/documentations/dailycleaningchecklist/${nextId}`)}
              disabled={!nextId}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-cream-300 text-ink-500 hover:bg-cream-100 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Next record"
            >
              <ChevronRight className="w-4.5 h-4.5" />
            </button>
            {!editBlocked && (
              <button onClick={() => router.push(`/documentations/dailycleaningchecklist/${id}/edit`)} className="btn-primary inline-flex items-center gap-1.5 ml-1">
                <Pencil className="w-4 h-4" /> Edit
              </button>
            )}
            <button onClick={() => router.push(`/documentations/dailycleaningchecklist/print?id=${id}`)} className="btn-outline inline-flex items-center gap-1.5">
              <Printer className="w-4 h-4" /> Print
            </button>
            {admin && (
              <button onClick={handleDelete} className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-danger-50 text-danger-600 hover:bg-danger-100" title="Delete">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Month */}
        <div className="surface-card p-4">
          <span className="text-xs font-semibold text-ink-400 uppercase tracking-wide">Month</span>
          <p className="text-sm text-ink-700 font-semibold mt-0.5">{monthLabel(data.month) || "—"}</p>
        </div>

        {shown.length === 0 && (
          <div className="surface-card p-8 text-center text-sm text-ink-400">No cleaning entries recorded for this month.</div>
        )}

        {shown.map((section) => (
          <div key={section.tabCode} className="space-y-3">
            {!single && (
              <div className="flex items-baseline gap-2 flex-wrap pt-2">
                <h2 className="text-base font-bold text-ink-600">{getTabDef(section.tabCode)?.label || section.title}</h2>
                <span className="text-xs text-ink-400">{section.title} · {docNoForWarehouse(section.documentNo, warehouse)}</span>
              </div>
            )}
        {/* Floors */}
        {section.floors.map((floor, fi) => (
          <div key={fi} className="surface-card overflow-hidden">
            <div className="px-4 py-3 border-b border-cream-300 bg-cream-100/60 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-sm font-bold text-ink-600 min-w-0 break-words">
                Floor / Area {fi + 1}: <span className="text-brand-600">{floor.area || "—"}</span>
              </h2>
              <span className="flex flex-wrap items-center gap-2 text-[11px] text-ink-400">
                <span className="inline-flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-success-100 border border-success-300" /> ✓ done</span>
                <span className="inline-flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-danger-100 border border-danger-300" /> ✕ not done</span>
                <span>· {section.parameters.length} parameters</span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0 text-[10px]">
                <thead className="bg-cream-100/70 border-b border-cream-300">
                  <tr>
                    <th className="px-2 py-2 sticky left-0 bg-cream-100 z-10 min-w-[130px] sm:min-w-[180px] text-left text-[11px] font-semibold uppercase text-ink-400 border-r border-b border-cream-300">Parameter</th>
                    {DAY_LIST.map((d) => (
                      <th key={d} className="px-1 py-2 text-center min-w-[26px] text-[11px] font-semibold text-ink-400 border-b border-cream-300">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.parameters.map((param) => (
                    <tr key={param}>
                      <td className="px-2 py-1.5 sticky left-0 bg-cream-50 z-10 font-semibold text-xs leading-snug text-ink-500 border-r border-b border-cream-300 max-w-[150px] sm:max-w-none sm:whitespace-nowrap">{param}</td>
                      {DAY_LIST.map((day) => {
                        const val = floor.grid[param]?.[day] || "";
                        return (
                          <td
                            key={day}
                            className={`px-0.5 py-0.5 text-center text-xs font-bold border-b border-l border-cream-300 ${
                              val === "✓" ? "bg-success-50 text-success-700" : val === "✕" ? "bg-danger-50 text-danger-600" : ""
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-brand-50/30">
                    <td className="px-2 py-1.5 sticky left-0 bg-brand-50 z-10 font-bold whitespace-nowrap text-[10px] text-brand-700 uppercase tracking-wider border-r border-b border-cream-300">Checked By</td>
                    {DAY_LIST.map((day) => (
                      <td key={day} title={floor.checkedByPerDay[day] || undefined} className="px-0.5 py-1 text-center text-[9px] text-ink-500 border-b border-l border-cream-300 align-middle leading-tight break-words">{floor.checkedByPerDay[day] || ""}</td>
                    ))}
                  </tr>
                  <tr className="bg-brand-50/30">
                    <td className="px-2 py-1.5 sticky left-0 bg-brand-50 z-10 font-bold whitespace-nowrap text-[10px] text-brand-700 uppercase tracking-wider border-r border-b border-cream-300">Verified By</td>
                    {DAY_LIST.map((day) => (
                      <td key={day} title={floor.verifiedByPerDay[day] || undefined} className="px-0.5 py-1 text-center text-[9px] text-ink-500 border-b border-l border-cream-300 align-middle leading-tight break-words">{floor.verifiedByPerDay[day] || ""}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {(floor.observations || floor.correctiveAction) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border-t border-cream-300 bg-cream-100/30">
                <div>
                  <span className="text-xs font-semibold text-ink-400 uppercase tracking-wide">Observations</span>
                  <p className="text-sm text-ink-600 mt-0.5 whitespace-pre-wrap">{floor.observations || "—"}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-ink-400 uppercase tracking-wide">Corrective Action</span>
                  <p className="text-sm text-ink-600 mt-0.5 whitespace-pre-wrap">{floor.correctiveAction || "—"}</p>
                </div>
              </div>
            )}
          </div>
        ))}
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
