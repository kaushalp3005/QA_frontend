"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";

/**
 * Printed Food Safety Incident Report Register — CFPLA.C5..F.05, reproduced
 * from the paper: landscape, eight columns, at least twelve ruled rows, and the
 * "Prepared By:FST / CONTROLLED COPY / Approved By:FSTL" footer line.
 */

const FORM_TYPE = "incident-report";
/** The paper register has twelve ruled rows; more print if the record has more. */
const MIN_ROWS = 12;

type DocMeta = {
  docName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
};

/** Controlled-document header, per plant. Only W202 (CFPLA) has a format so far. */
const DOC_META: Record<string, DocMeta> = {
  W202: {
    docName: "food safety Incident Report Register",
    docNo: "CFPLA.C5..F.05",
    issueDate: "04/08/2021",
    issueNo: "02",
    revisionDate: "10/01/2025",
    revisionNo: "01",
  },
};

const COLUMNS: { key: string; label: string; width: string }[] = [
  { key: "date_of_incident", label: "Date of Incident", width: "8%" },
  { key: "nature_of_incident", label: "Nature of the incident", width: "16.5%" },
  { key: "cause_of_incident", label: "Cause of the incident", width: "16.5%" },
  { key: "person_attending", label: "Person attending", width: "15%" },
  { key: "preventive_measures", label: "Preventive Measures", width: "16%" },
  { key: "person_filling_form", label: "Name of the person filling this form", width: "15%" },
  { key: "status", label: "Status", width: "8%" },
];

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-12-03" → "03/12/2026". */
function fmtDate(v?: string) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

export default function IncidentReportPrintPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recordId = searchParams.get("id");
  const [record, setRecord] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!recordId) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    docsApi.get(FORM_TYPE, Number(recordId))
      .then((res) => { if (!cancelled) setRecord(res.data); })
      .catch((e) => console.error("Failed to load record:", e))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [recordId]);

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

  const meta = DOC_META[record?.warehouse] ?? DOC_META.W202;
  const rows: Record<string, any>[] = Array.isArray(record?.rows) ? record!.rows : [];
  const lineCount = Math.max(MIN_ROWS, rows.length);

  const cell = (r: Record<string, any> | undefined, key: string) => {
    if (!r) return "";
    return key === "date_of_incident" ? fmtDate(r[key]) : show(r[key]);
  };

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/incident-report")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record
              ? `${rows.length} incident${rows.length === 1 ? "" : "s"}${record.warehouse ? ` · ${record.warehouse}` : ""}`
              : "No record"}
          </span>
        </div>
        {record && (
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md"
          >
            <Printer size={15} /> Print
          </button>
        )}
      </div>

      {!record ? (
        <div className="text-center text-gray-500 py-20">No record found to print.</div>
      ) : (
        <div
          className="bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full"
          style={{
            width: "297mm",
            maxWidth: "100%",
            fontFamily: "'Calibri', 'Arial', sans-serif",
            color: "#000",
            boxShadow: "0 2px 20px rgba(0,0,0,.15)",
            padding: "10mm",
          }}
        >
          {/* Controlled-document header */}
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "17%", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "120px" }} />
                </td>
                <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "15px", verticalAlign: "top" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={{ ...tdHead, width: "16.5%" }}>Issue Date:</td>
                <td style={{ ...tdHead, width: "17.5%" }}>{meta.issueDate}</td>
              </tr>
              <tr>
                <td style={tdHead}>Issue No:</td>
                <td style={tdHead}>{meta.issueNo}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>Format:&nbsp; {meta.docName}</td>
                <td style={tdHead}>Revision Date:</td>
                <td style={tdHead}>{meta.revisionDate}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>Document No: {meta.docNo}</td>
                <td style={tdHead}>Revision No.:</td>
                <td style={tdHead}>{meta.revisionNo}</td>
              </tr>
            </tbody>
          </table>

          {/* Register */}
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "18px", tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: "4%" }} />
              {COLUMNS.map((c) => <col key={c.key} style={{ width: c.width }} />)}
            </colgroup>
            <thead>
              <tr>
                <th style={th}>Sr.<br />No.</th>
                {COLUMNS.map((c) => <th key={c.key} style={th}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: lineCount }).map((_, i) => {
                const r = rows[i];
                return (
                  <tr key={i}>
                    <td style={{ ...td, textAlign: "center" }}>{r ? i + 1 : ""}</td>
                    {COLUMNS.map((c) => (
                      <td
                        key={c.key}
                        style={{ ...td, textAlign: c.key === "date_of_incident" || c.key === "status" ? "center" : "left" }}
                      >
                        {cell(r, c.key)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Footer */}
          <div
            style={{
              marginTop: "30px",
              padding: "0 10%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "12px",
              fontFamily: "'Times New Roman', Times, serif",
            }}
          >
            <span>Prepared By:FST</span>
            <div
              style={{
                border: "2px solid #6b46c1",
                color: "#6b46c1",
                padding: "3px 10px",
                fontSize: "10px",
                textAlign: "center",
                lineHeight: 1.2,
              }}
            >
              CONTROLLED<br />COPY
            </div>
            <span>Approved By:FSTL</span>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 8mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 8px",
  verticalAlign: "middle",
  fontSize: "13px",
  fontFamily: "'Times New Roman', Times, serif",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "8px 4px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "12px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 5px",
  verticalAlign: "middle",
  fontSize: "11px",
  height: "34px",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
};
