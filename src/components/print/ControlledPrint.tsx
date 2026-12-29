"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";

/** Shared pieces of the paper-format print pages (MRM Agenda, MRM Minutes, Absence Cover). */

export function fmtDate(d?: any): string {
  if (!d) return "";
  const [y, m, day] = String(d).slice(0, 10).split("-");
  return y && m && day ? `${day}/${m}/${y}` : String(d);
}

/** Loads the record named by ?id= from the generic docs API. */
export function usePrintRecord(formType: string) {
  const id = useSearchParams().get("id");
  const [record, setRecord] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    docsApi.get(formType, Number(id))
      .then((res) => setRecord(res.data))
      .catch((e) => console.error("Failed to load record:", e))
      .finally(() => setLoading(false));
  }, [formType, id]);
  return { record, loading };
}

export function PrintFrame({
  loading,
  record,
  backHref,
  summary,
  landscape = false,
  options,
  children,
}: {
  loading: boolean;
  record: Record<string, any> | null;
  backHref: string;
  summary?: string;
  landscape?: boolean;
  /** Shown beside the Print button, never printed. */
  options?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-gray-600" size={36} />
          <p className="text-gray-600 text-sm">Loading record…</p>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-3 sm:px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => router.push(backHref)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md shrink-0"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500 truncate">{record ? summary : "No record"}</span>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          {options}
          <button
            onClick={() => window.print()}
            disabled={!record}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md disabled:opacity-50 shrink-0"
          >
            <Printer size={15} /> Print
          </button>
        </div>
      </div>

      {!record ? (
        <div className="text-center text-gray-500 py-20">No record found to print.</div>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <div
            className="bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full"
            style={{
              width: landscape ? "297mm" : "210mm",
              minWidth: landscape ? "297mm" : "210mm",
              fontFamily: "'Calibri', 'Arial', sans-serif",
              color: "#000",
              boxShadow: "0 2px 20px rgba(0,0,0,.15)",
              padding: landscape ? "10mm 12mm" : "12mm 12mm",
            }}
          >
            {children}
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 6mm; }
          .print\\:w-full { width: 100% !important; min-width: 0 !important; max-width: 100% !important; margin: 0 !important; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
        }
      `}</style>
    </div>
  );
}

/** "Prepared by … / CONTROLLED COPY / Approved by …" line under the sheet. */
export function PrintFooter({ preparedBy, approvedBy }: { preparedBy: string; approvedBy: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: "22px", padding: "0 6px", fontSize: "11px" }}>
      <span>Prepared by: {preparedBy}</span>
      <span
        style={{
          border: "1.5px solid #7b3fa0",
          color: "#7b3fa0",
          fontSize: "8px",
          fontWeight: "bold",
          lineHeight: 1.15,
          letterSpacing: ".3px",
          padding: "5px 7px",
          textAlign: "center",
          whiteSpace: "nowrap",
        }}
      >
        CONTROLLED<br />COPY
      </span>
      <span>Approved by: {approvedBy}</span>
    </div>
  );
}

export const tbl: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  tableLayout: "fixed",
  fontSize: "11px",
};

export const cell: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 7px",
  verticalAlign: "middle",
  fontSize: "11px",
  overflowWrap: "break-word",
  wordBreak: "break-word",
};

export const th: React.CSSProperties = {
  ...cell,
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10.5px",
  background: "#d9d9d9",
  lineHeight: 1.2,
};

export const td: React.CSSProperties = { ...cell, verticalAlign: "top", whiteSpace: "pre-wrap" };
