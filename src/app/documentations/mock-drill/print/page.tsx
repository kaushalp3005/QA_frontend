"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";

/**
 * Printed Emergency Fire Evacuation Mock Drill — CFPLA.C4.F.14, reproduced from
 * the paper: portrait, Sr No. / Description / Comments, rows 6 and 7 written
 * across the full width, the Document History table, and the
 * Prepared By / Approved By footer table.
 *
 * A185 records print CFPLB.C4.F.30 instead, chosen by the record's own
 * `warehouse`. Same body, except row 6 is a label row with a separate writing
 * row beneath it (like row 7), the history table is "Document Revision
 * History:" with its own entries, and the footer is a single
 * "Prepared By: FST   Approved By: FSTL" line rather than a table.
 *
 * The form stores every answer in `fields`, keyed by the Sr. it shows
 * ("1", "a", "2" … "8a", "8b", "8d", "9").
 */

const FORM_TYPE = "mock-drill";

type DocMeta = {
  docName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
};

/** Controlled-document header, per plant, as written in each plant's format file. */
const DOC_META: Record<string, DocMeta> = {
  W202: {
    docName: "Emergency Fire Evacuation Mock Drill",
    docNo: "CFPLA.C4.F.14",
    issueDate: "06/01/2019",
    issueNo: "03",
    revisionDate: "02/02/2025",
    revisionNo: "02",
  },
  A185: {
    docName: "Emergency Fire Evacuation Mock Drill",
    docNo: "CFPLB.C4.F.30",
    issueDate: "01/08/2021",
    issueNo: "03",
    revisionDate: "02/02/2025",
    revisionNo: "02",
  },
};

type HistoryRow = { rev: string; desc: string; date: string };

/** Each format's revision-history table, title and rows printed as-is. */
const DOC_HISTORY: Record<string, { title: string; rows: HistoryRow[] }> = {
  W202: {
    title: "Document History:",
    rows: [
      { rev: "0", desc: "New document was created", date: "06/01/2019" },
      { rev: "1", desc: "Revision done for formatting", date: "08/02/2023" },
      { rev: "2", desc: "Format and document number is revised", date: "02/02/2025" },
    ],
  },
  A185: {
    title: "Document Revision History:",
    rows: [
      { rev: "0", desc: "Document reviewed", date: "01/08/2021" },
      { rev: "00", desc: "Document reviewed", date: "07/10/2022" },
      { rev: "01", desc: "format change", date: "01/11/2023" },
      { rev: "02", desc: "format change", date: "02/02/2025" },
      { rev: "03", desc: "Document reviewed", date: "10/01/2026" },
    ],
  },
};

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-12-03T10:30" → "03/12/2026 10:30"; "2026-12-03" → "03/12/2026". */
function fmtDateTime(v?: string) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v));
  if (!m) return String(v);
  const date = `${m[3]}/${m[2]}/${m[1]}`;
  return m[4] ? `${date} ${m[4]}:${m[5]}` : date;
}

export default function MockDrillPrintPage() {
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

  // The plant comes from the record itself, never the warehouse selector.
  const isA185 = record?.warehouse === "A185";
  const meta = isA185 ? DOC_META.A185 : DOC_META.W202;
  const history = isA185 ? DOC_HISTORY.A185 : DOC_HISTORY.W202;
  const f: Record<string, any> = record?.fields || {};
  const val = (key: string) => show(f[key]);
  const drillWhen = fmtDateTime(f["1"] || record?.drill_datetime);

  /** A plain Sr / Description / Comments row. */
  const row = (sr: string, label: string, value: string, height = 34) => (
    <tr>
      <td style={{ ...td, textAlign: "center", width: "12%" }}>{sr}</td>
      <td style={{ ...td, width: "44%", fontWeight: 600 }}>{label}</td>
      <td style={{ ...td, height: `${height}px`, whiteSpace: "pre-wrap" }}>{value}</td>
    </tr>
  );

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/mock-drill")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${drillWhen || "—"}${record.warehouse ? ` · ${record.warehouse}` : ""}` : "No record"}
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
            width: "210mm",
            maxWidth: "100%",
            fontFamily: "'Times New Roman', Times, serif",
            color: "#000",
            boxShadow: "0 2px 20px rgba(0,0,0,.15)",
            padding: "12mm",
          }}
        >
          {/* Controlled-document header */}
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "120px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "95px" }} />
                </td>
                <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={{ ...tdHead, width: "100px" }}>Issue Date:</td>
                <td style={{ ...tdHead, width: "90px" }}>{meta.issueDate}</td>
              </tr>
              <tr>
                <td style={tdHead}>Issue No:</td>
                <td style={tdHead}>{meta.issueNo}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>Format: {meta.docName}</td>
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

          {/* Drill record */}
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "16px" }}>
            <thead>
              <tr>
                <th style={th}>Sr No.</th>
                <th style={th}>Description</th>
                <th style={th}>Comments</th>
              </tr>
            </thead>
            <tbody>
              {row("1.", "Date & Time of Mock Drill", drillWhen)}
              {row("a.", "Emergency Siren Started at", val("a"))}
              {row("2.", "Location", val("2") || show(record.location))}
              {row("3.", "Details of Scenario", val("3"), 50)}
              {row("4.", "Reported by (First person informed about scenario)", val("4"))}
              {row("5.", "Response / action initiated by reporting person", val("5"), 50)}

              {isA185 ? (
                /* 6 (A185) — label row, then the full-width writing row beneath it */
                <>
                  <tr>
                    <td style={{ ...td, textAlign: "center" }}>6.</td>
                    <td colSpan={2} style={{ ...td, fontWeight: 600 }}>
                      Description of the Mock drill (The narrative of the situation, all actions)
                    </td>
                  </tr>
                  <tr>
                    <td style={td} />
                    <td colSpan={2} style={{ ...td, height: "110px", verticalAlign: "top", whiteSpace: "pre-wrap" }}>
                      {val("6")}
                    </td>
                  </tr>
                </>
              ) : (
                /* 6 — narrative written across Description + Comments */
                <tr>
                  <td style={{ ...td, textAlign: "center" }}>6.</td>
                  <td colSpan={2} style={{ ...td, height: "110px", verticalAlign: "top" }}>
                    <div style={{ fontWeight: 600 }}>
                      Description of the Mock drill (The narrative of the situation, all actions)
                    </div>
                    <div style={{ marginTop: "6px", whiteSpace: "pre-wrap" }}>{val("6")}</div>
                  </td>
                </tr>
              )}

              {/* 7 — label row, then the full-width writing row beneath it */}
              <tr>
                <td style={{ ...td, textAlign: "center" }}>7.</td>
                <td colSpan={2} style={{ ...td, fontWeight: 600 }}>
                  Response of various teams in the Organization (Write the details of their understanding of the scenario).
                </td>
              </tr>
              <tr>
                <td style={td} />
                <td colSpan={2} style={{ ...td, height: "110px", verticalAlign: "top", whiteSpace: "pre-wrap" }}>
                  {val("7")}
                </td>
              </tr>

              {row("8.", "Head Count", "")}
              {row("a)", "Total persons available at Assembly point(s)", val("8a"))}
              {row("b)", "Difference of Head count after drill", val("8b"))}
              {row("d)", "Action taken to search the shortfall of head counts, if any", val("8d"), 50)}
              {row("9.", "Time of all Clear", val("9"))}
            </tbody>
          </table>

          {/* Document History */}
          <div style={{ marginTop: "16px", fontSize: "12px", fontWeight: "bold" }}>{history.title}</div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "4px" }}>
            <thead>
              <tr>
                <th style={th}>Revision No.</th>
                <th style={th}>Revision Description</th>
                <th style={th}>Date of Revision</th>
              </tr>
            </thead>
            <tbody>
              {history.rows.map((h) => (
                <tr key={h.rev}>
                  <td style={{ ...td, textAlign: "center", height: "22px" }}>{h.rev}</td>
                  <td style={{ ...td, height: "22px" }}>{h.desc}</td>
                  <td style={{ ...td, textAlign: "center", height: "22px" }}>{h.date}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          {isA185 ? (
            <div
              style={{
                marginTop: "18px",
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
              }}
            >
              <span>Prepared By: FST</span>
              <span>Approved By: FSTL</span>
            </div>
          ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "18px" }}>
            <tbody>
              <tr>
                <td style={{ ...td, textAlign: "center", fontWeight: "bold", height: "22px" }}>Prepared By</td>
                <td style={{ ...td, textAlign: "center", fontWeight: "bold", height: "22px" }}>Approved By</td>
              </tr>
              <tr>
                <td style={{ ...td, textAlign: "center", height: "22px" }}>FST</td>
                <td style={{ ...td, textAlign: "center", height: "22px" }}>FSTL</td>
              </tr>
            </tbody>
          </table>
          )}
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 8mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 6px",
  verticalAlign: "middle",
  fontSize: "12px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 6px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "12px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 6px",
  textAlign: "left",
  verticalAlign: "middle",
  fontSize: "12px",
};
