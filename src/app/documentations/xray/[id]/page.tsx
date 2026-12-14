"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { ArrowLeft, Loader2, Printer, Building2, Pencil } from "lucide-react";
import { getXRayRecord, type XRayBatch } from "@/lib/api/xray";
import SignatureCell from "@/components/ui/SignatureCell";

/** "HH:MM" → minutes; blank/invalid sort to the end. */
function timeKey(t?: string): number {
  if (!t) return Number.MAX_SAFE_INTEGER;
  const [h, m] = t.split(":").map(Number);
  if (isNaN(h)) return Number.MAX_SAFE_INTEGER;
  return h * 60 + (isNaN(m) ? 0 : m);
}

/** Chronological order: by date, then time (earliest first). */
function sortByDateTime<T extends { date?: string; time?: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => {
    const ad = a.date || "", bd = b.date || "";
    if (ad !== bd) return ad < bd ? -1 : 1;
    return timeKey(a.time) - timeKey(b.time);
  });
}

export default function XRayViewPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [record, setRecord] = useState<XRayBatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getXRayRecord(id)
      .then(setRecord)
      .catch((err) => setError(err.message || "Failed to load record"))
      .finally(() => setLoading(false));
  }, [id]);

  const fmtDate = (d: string) => {
    if (!d) return "—";
    const [y, m, day] = d.split("-");
    return day ? `${day}/${m}/${y}` : d;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-brand-500 animate-spin" />
          <span className="ml-2 text-gray-500">Loading record...</span>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !record) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <button onClick={() => router.back()} className="flex items-center text-gray-600 hover:text-gray-900 transition-colors">
            <ArrowLeft className="h-5 w-5 mr-2" /> Back
          </button>
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error || "Record not found"}</div>
        </div>
      </DashboardLayout>
    );
  }

  const th = "px-3 py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider border border-gray-200 whitespace-nowrap";
  const td = "px-3 py-2 text-sm text-gray-800 text-center border border-gray-200";
  const entries = sortByDateTime(record.entries || []);

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => router.back()} className="flex items-center text-gray-600 hover:text-gray-900 transition-colors">
            <ArrowLeft className="h-5 w-5 mr-2" /> Back to Records
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => router.push(`/documentations/xray/create?id=${record.id}`)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md transition-colors"
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
            <button
              onClick={() => router.push(`/documentations/xray/print?id=${record.id}`)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-brand-600 bg-white border border-brand-500 hover:bg-brand-50 rounded-md transition-colors"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-brand-500 to-brand-600 px-4 sm:px-6 py-4">
            <h2 className="text-lg sm:text-xl font-bold text-white">X-Ray Detection Sheet</h2>
            <p className="text-brand-100 text-sm mt-1 break-words">
              CCP-2 · Document: CFPLA.C2.F.20 · {record.batch_id} · {fmtDate(record.check_date)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white capitalize">
                {record.status || "—"}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
            {/* Fixed machine header */}
            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-center gap-x-6 gap-y-1.5 text-sm bg-gray-50 rounded-lg p-4">
              <span className="inline-flex items-center gap-1.5 text-gray-500 font-medium"><Building2 className="w-4 h-4" /> Machine</span>
              <span className="min-w-0 break-words"><span className="text-gray-500">Details:</span> <strong>{record.machine_details || "X-RAY"}</strong></span>
              <span className="min-w-0 break-words"><span className="text-gray-500">ID:</span> <strong>{record.machine_id || "61154479393"}</strong></span>
              <span className="min-w-0 break-words"><span className="text-gray-500">Location:</span> <strong>{record.location || "SECOND FLOOR FG AREA"}</strong></span>
            </div>

            {entries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-300 py-10 text-center text-sm text-gray-400">
                No entries recorded on this sheet.
              </div>
            ) : (
              <>
                {/* Phones: one card per entry */}
                <div className="space-y-3 md:hidden">
                  {entries.map((e, i) => (
                    <div key={e.id} className="rounded-lg border border-gray-200 overflow-hidden">
                      <div className="flex items-start justify-between gap-2 bg-gray-50 px-3 py-2 border-b border-gray-200">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                            #{i + 1} · {fmtDate(e.date)}{e.time ? ` · ${e.time}` : ""}
                          </p>
                          <p className="text-sm font-semibold text-gray-900 break-words">{e.product_name || "—"}</p>
                        </div>
                        {e.batch_no && (
                          <span className="shrink-0 rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                            {e.batch_no}
                          </span>
                        )}
                      </div>
                      <div className="p-3 space-y-3 text-sm">
                        <div className="flex flex-wrap gap-1.5">
                          <TestPiece label="SS 316" ok={e.ss316} />
                          <TestPiece label="Ceramic" ok={e.ceramic} />
                          <TestPiece label="Soda Lime" ok={e.soda_lime_glass} />
                        </div>
                        <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase text-gray-400">On X-Ray</dt>
                            <dd className="text-gray-800 break-words">{e.action_on_xray || "—"}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase text-gray-400">On Product</dt>
                            <dd className="text-gray-800 break-words">{e.action_on_product_passed || "—"}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase text-gray-400">Calibrated By</dt>
                            <dd><SignatureCell name={e.calibrated_monitored_by} empty="—" maxHeight={32} maxWidth={90} /></dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase text-gray-400">Verified By</dt>
                            <dd><SignatureCell name={e.verified_by} empty="—" maxHeight={32} maxWidth={90} /></dd>
                          </div>
                        </dl>
                        {e.remarks && (
                          <p className="text-gray-700 break-words"><span className="text-[11px] font-semibold uppercase text-gray-400">Remarks: </span>{e.remarks}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet / desktop: the sheet's table */}
                <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                  <table className="min-w-full border-collapse">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className={th}>#</th>
                        <th className={th}>Date</th>
                        <th className={th}>Time</th>
                        <th className={th}>Product</th>
                        <th className={th}>Batch No</th>
                        <th className={th}>SS 316</th>
                        <th className={th}>Ceramic</th>
                        <th className={th}>Soda Lime</th>
                        <th className={th}>On X-Ray</th>
                        <th className={th}>On Product</th>
                        <th className={th}>Calibrated By</th>
                        <th className={th}>Verified By</th>
                        <th className={th}>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((e, i) => (
                        <tr key={e.id} className="hover:bg-gray-50">
                          <td className={td}>{i + 1}</td>
                          <td className={`${td} whitespace-nowrap`}>{fmtDate(e.date)}</td>
                          <td className={`${td} whitespace-nowrap`}>{e.time}</td>
                          <td className={`${td} text-left min-w-[160px]`}>{e.product_name}</td>
                          <td className={`${td} whitespace-nowrap`}>{e.batch_no}</td>
                          <td className={td}><TestPieceMark ok={e.ss316} /></td>
                          <td className={td}><TestPieceMark ok={e.ceramic} /></td>
                          <td className={td}><TestPieceMark ok={e.soda_lime_glass} /></td>
                          <td className={td}>{e.action_on_xray || "—"}</td>
                          <td className={td}>{e.action_on_product_passed || "—"}</td>
                          <td className={td}><SignatureCell name={e.calibrated_monitored_by} empty="—" maxHeight={32} maxWidth={90} /></td>
                          <td className={td}><SignatureCell name={e.verified_by} empty="—" maxHeight={32} maxWidth={90} /></td>
                          <td className={`${td} text-left min-w-[120px]`}>{e.remarks || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

/** A test piece's tick in the sheet's table: green ✓ when checked, gray dash otherwise. */
function TestPieceMark({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-700 font-bold">✓</span>
  ) : (
    <span className="text-gray-300">—</span>
  );
}

/** A test piece as a labelled chip on the phone cards. */
function TestPiece({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        ok ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
      }`}
    >
      {ok ? "✓" : "—"} {label}
    </span>
  );
}
