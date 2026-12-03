"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";
import { readDocReview } from "@/components/forms/DocumentsReviewChecklist";

/**
 * Printed Traceability Report — CFPLA.C3.F.30, reproduced from
 * "30) CFPLA.C3.F.30 Traceability Report  new.docx" (A4 portrait): production
 * details, raw material and packing material tables, batch production detail,
 * mass balance, the 17-row documents review, and the conclusion / sign-off.
 *
 * The documents review prints the format's own 17 rows. The form's checklist
 * (TRACE_DOCS) is a different list; an answer is printed only where a format row
 * and a form item name the same document (see DOC_ROWS). Attachments are not
 * part of the format and are not printed.
 */

const FORM_TYPE = "traceability";

/**
 * Controlled header block, exactly as written in the W202 format file.
 * Add an A185 entry here when that plant gets its own format.
 */
const DOC_META = {
  W202: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "traceability Report",
    docNo: "CFPLA.C3.F.30",
    rows: [
      ["Issue Date:", "15/10/2022"],
      ["Issue No:", "03"],
      ["Revision Date:", "01/10/2025"],
      ["Revision No:", "02"],
    ],
  },
} as const;

type DocMeta = (typeof DOC_META)[keyof typeof DOC_META];
const metaFor = (warehouse?: string): DocMeta =>
  (warehouse && (DOC_META as Record<string, DocMeta>)[warehouse]) || DOC_META.W202;

/** The format prints one ruled row under each material table. */
const MIN_MATERIAL_ROWS = 1;

/**
 * Documents to review, as printed on the format. `doc` is the form's
 * TRACE_DOCS name whose answer fills the row; null where the form has no
 * matching item, which prints blank.
 */
const DOC_ROWS: { text: string[]; doc: string | null }[] = [
  { text: ["Sales order contract"], doc: "Sales order contract" },
  { text: ["Job Card Issuance"], doc: "Job Card Issuance" },
  { text: ["Raw Material Purchase Order"], doc: "Raw Material Purchase Order" },
  { text: ["Raw material invoice (GRN)"], doc: "Raw material invoice (GRN)" },
  { text: ["Incoming Vehicle Inspection record"], doc: "Incoming Vehicle Inspection record" },
  { text: ["Fumigation Record (if applicable)"], doc: "Fumigation Record (if applicable)" },
  { text: ["RM quality Inspection Report"], doc: "RM quality Inspection Report" },
  { text: ["Batch Manufacturing Record / Job Card"], doc: null },
  { text: ["Packaging material invoice & COA"], doc: null },
  { text: ["Packaging material inspection record"], doc: null },
  { text: ["In-Process Quality Check Record"], doc: "In-process quality check" },
  { text: ["Verification & Monitoring of CCP Records"], doc: "CCP Monitoring Record" },
  {
    text: [
      "Temperature & Humidity Record,",
      "Production tool issuance & integrity check record,",
      "Equipment cleaning record",
      "Product changeover line clearance,",
      "Product weight check & sealing check",
      "In-house weight calibration record",
    ],
    doc: null,
  },
  { text: ["GMP-GHP Records", "Personal hygiene,"], doc: null },
  { text: ["Finished Goods quality check record, i.e., COA"], doc: "Finished Good COA" },
  { text: ["Outgoing vehicle inspection record"], doc: null },
  { text: ["Dispatch tax invoice"], doc: null },
];

/** "2026-07-04" → "04/07/2026"; anything else prints as stored. */
function fmtDate(v: any) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

const padRows = (src: any, min: number): any[] => {
  const rows = Array.isArray(src) ? src : [];
  return Array.from({ length: Math.max(min, rows.length) }, (_, i) => rows[i] || null);
};

export default function TraceabilityPrintPage() {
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

  const warehouse = record?.warehouse as WarehouseScope | undefined;
  const meta = metaFor(record?.warehouse);
  const ingredients = padRows(record?.ingredients, MIN_MATERIAL_ROWS);
  const packing = padRows(record?.packing_materials, MIN_MATERIAL_ROWS);
  const review = readDocReview(record?.documents_review);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/traceability")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record
              ? `${show(record.product_name) || "Traceability Report"} · ${fmtDate(record.report_date) || "—"} · ${record.warehouse || ""}`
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
            width: "210mm",
            maxWidth: "100%",
            fontFamily: "'Calibri', 'Arial', sans-serif",
            color: "#000",
            boxShadow: "0 2px 20px rgba(0,0,0,.15)",
            padding: "10mm",
          }}
        >
          {/* Controlled-document header */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "120px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "90px" }} />
                </td>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "13px" }}>{meta.company}</td>
                <td style={{ ...tdHead, width: "85px" }}>{meta.rows[0][0]}</td>
                <td style={{ ...tdHead, width: "80px" }}>{meta.rows[0][1]}</td>
              </tr>
              <tr>
                <td rowSpan={2} style={{ ...tdHead, textAlign: "center" }}>
                  <b>Format:</b> {meta.format}
                </td>
                <td style={tdHead}>{meta.rows[1][0]}</td>
                <td style={tdHead}>{meta.rows[1][1]}</td>
              </tr>
              <tr>
                <td style={tdHead}>{meta.rows[2][0]}</td>
                <td style={tdHead}>{meta.rows[2][1]}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>Document No: {meta.docNo}</td>
                <td style={tdHead}>{meta.rows[3][0]}</td>
                <td style={tdHead}>{meta.rows[3][1]}</td>
              </tr>
            </tbody>
          </table>

          {/* Production details */}
          <table style={{ ...table, marginTop: "10px" }}>
            <colgroup>
              <col style={{ width: "22%" }} />
              <col style={{ width: "32%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "32%" }} />
            </colgroup>
            <tbody>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Date</td>
                <td style={td}>{fmtDate(record.report_date)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Start Time:</td>
                <td style={td}>{show(record.start_time)}</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Product name</td>
                <td colSpan={3} style={td}>{show(record.product_name)}</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Batch number (Coding format)</td>
                <td style={td}>{show(record.batch_number)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Work order number</td>
                <td style={td}>{show(record.work_order_no)}</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Date of packing</td>
                <td style={td}>{fmtDate(record.packing_date)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Expiry date</td>
                <td style={td}>{fmtDate(record.expiry_date)}</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Size/ Packing</td>
                <td style={td}>{show(record.size_packing)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Quantity produced kg</td>
                <td style={td}>{show(record.qty_produced)}</td>
              </tr>
            </tbody>
          </table>

          {/* Raw material details */}
          <div style={sectionTitle}>Raw material details</div>
          <table style={table}>
            <thead>
              <tr>
                {["Ingredients", "Lot No", "Supplier", "PO No.", "Received Quantity", "Issued Quantity", "Date of Issuance"].map((h) => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ingredients.map((r, i) => (
                <tr key={i}>
                  <td style={td}>{show(r?.ingredient)}</td>
                  <td style={tdC}>{show(r?.lot_no)}</td>
                  <td style={tdC}>{show(r?.supplier)}</td>
                  <td style={tdC}>{show(r?.po_no)}</td>
                  <td style={tdC}>{show(r?.received_qty)}</td>
                  <td style={tdC}>{show(r?.issued_qty)}</td>
                  <td style={tdC}>{fmtDate(r?.date_of_issuance)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Packing material details */}
          <div style={sectionTitle}>Packing Material details:</div>
          <table style={table}>
            <thead>
              <tr>
                {["Packing materials details", "Lot No", "Supplier", "PO No.", "Issuance Date", "Quality approval date", "Inward Quantity", "Used quantity"].map((h) => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {packing.map((r, i) => (
                <tr key={i}>
                  <td style={td}>{show(r?.material)}</td>
                  <td style={tdC}>{show(r?.lot_no)}</td>
                  <td style={tdC}>{show(r?.supplier)}</td>
                  <td style={tdC}>{show(r?.po_no)}</td>
                  <td style={tdC}>{fmtDate(r?.issuance_date)}</td>
                  <td style={tdC}>{fmtDate(r?.quality_approval_date)}</td>
                  <td style={tdC}>{show(r?.inward_qty)}</td>
                  <td style={tdC}>{show(r?.used_qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Batch production detail — the form captures nothing for it */}
          <div style={sectionTitle}>Batch production detail</div>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>Batch Production Detail</th>
                <th style={th}>PO no.</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={td} />
                <td style={td} />
              </tr>
            </tbody>
          </table>

          {/* Mass balance */}
          <div style={sectionTitle}>Mass Balance</div>
          <table style={table}>
            <tbody>
              {([
                ["Raw Material Quantity - ", record.rm_quantity],
                ["Total FG Produced - ", record.total_fg_produced],
                ["Rejection Quantity - ", record.rejection_qty],
                ["Stock Balance - ", record.stock_balance],
                ["Total Mass Balance - ", null],
              ] as [string, any][]).map(([label, v]) => (
                <tr key={label}>
                  <td style={td}>
                    {label}
                    {show(v)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Documents review */}
          <table style={{ ...table, marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "8%" }} />
              <col style={{ width: "78%" }} />
              <col style={{ width: "7%" }} />
              <col style={{ width: "7%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>Sr. No.</th>
                <th style={{ ...th, textAlign: "left" }}>Documents to review</th>
                <th style={th}>Yes</th>
                <th style={th}>No</th>
              </tr>
            </thead>
            <tbody>
              {DOC_ROWS.map((row, i) => {
                const status = row.doc ? review[row.doc]?.status : "";
                return (
                  <tr key={i}>
                    <td style={tdC}>{i + 1}</td>
                    <td style={td}>
                      {row.text.map((line, li) => (
                        <Fragment key={li}>
                          {li > 0 && <br />}
                          {line}
                        </Fragment>
                      ))}
                    </td>
                    <td style={{ ...tdC, fontWeight: "bold" }}>{status === "Yes" ? "✓" : ""}</td>
                    <td style={{ ...tdC, fontWeight: "bold" }}>{status === "No" ? "✓" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Conclusion and sign-off */}
          <table style={{ ...table, marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "22%" }} />
              <col style={{ width: "78%" }} />
            </colgroup>
            <tbody>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Overall Conclusion</td>
                <td style={td}>
                  {show(record.overall_conclusion) && (
                    <div style={{ whiteSpace: "pre-wrap", marginBottom: "4px" }}>{show(record.overall_conclusion)}</div>
                  )}
                  <div>Start Time- {show(record.start_time)}</div>
                  <div>End Time- </div>
                  <div>Time for traceability - </div>
                </td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold", height: "32px" }}>Prepared by</td>
                <td style={td}>
                  <SignatureCell name={record.prepared_by} warehouse={warehouse} maxHeight={26} maxWidth={110} />
                </td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold", height: "32px" }}>Reviewed by</td>
                <td style={td}>
                  <SignatureCell name={record.reviewed_by} warehouse={warehouse} maxHeight={26} maxWidth={110} />
                </td>
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div style={{ marginTop: "16px", display: "flex", justifyContent: "space-between", fontSize: "10px", fontWeight: "bold" }}>
            <span>Prepared By: FST</span>
            <span>Approved By: FSTL</span>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 8mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

const table: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "10px",
  tableLayout: "fixed",
};

const sectionTitle: React.CSSProperties = {
  margin: "10px 2px 4px",
  fontSize: "11px",
  fontWeight: "bold",
};

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 6px",
  verticalAlign: "middle",
  fontSize: "10px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 3px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "3px 5px",
  textAlign: "left",
  verticalAlign: "middle",
  fontSize: "10px",
  height: "20px",
  wordBreak: "break-word",
};

const tdC: React.CSSProperties = { ...td, textAlign: "center" };
