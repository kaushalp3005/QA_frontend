"use client";

// Printed sheet for CFPLA.C6.F.34 — Pre Weighing Check Record (W202).
// Reproduces the controlled portrait sheet: header block, the Date / Customer /
// Product / RM Analysis Date / RM Analysis Done By lines, the 25-line raw
// material grid, and the Checked By (Team Leader) / Verified By (Floor Manager)
// line. Everything sits on the sheet's own column grid (B..H) so the merged
// cells line up the way they do in the workbook.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";

const FORM_TYPE = "pre-weighing";

interface DocMeta {
  companyName: string;
  documentName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
}

// Header block as printed on the controlled copy, per plant. Only W202 (CFPLA)
// has a format today; an A185 entry can be added here later. The W202 workbook
// leaves Revision Date and Revision No. blank, so they print blank.
const DOC_META: Record<string, DocMeta> = {
  W202: {
    companyName: "Candor Foods Private Limited",
    documentName: "Pre Weighing Check Record",
    docNo: "CFPLA.C6.F.34",
    issueDate: "13/05/2025",
    issueNo: "01",
    revisionDate: "",
    revisionNo: "",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/** The format prints 25 numbered lines; longer records simply run on. */
const MIN_PRINT_ROWS = 25;
const ROW_HEIGHT = "6.8mm";

// Workbook column widths B..H (character units), as shares of the sheet width.
const SHEET_COLS = [8.88, 18, 26.25, 19.25, 12.63, 37.63, 47.38];
const SHEET_TOTAL = SHEET_COLS.reduce((a, b) => a + b, 0);
const COL_WIDTHS = SHEET_COLS.map((w) => `${((w / SHEET_TOTAL) * 100).toFixed(2)}%`);

interface PreWeighRow {
  raw_material?: string;
  qty?: number | string | null;
  no_of_bags?: number | string | null;
  batch_lot_no?: string;
  remark?: string;
}

function fmtDate(date?: string) {
  if (!date) return "";
  const parts = String(date).slice(0, 10).split("-");
  if (parts.length !== 3) return String(date);
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

const val = (v: any) => (v === null || v === undefined ? "" : String(v));

function RecordSheet({ record }: { record: Record<string, any> }) {
  const warehouse = record?.warehouse as "A185" | "W202" | undefined;
  const meta = metaFor(warehouse);
  const rows: PreWeighRow[] = Array.isArray(record?.rows) ? record.rows : [];
  const padded: (PreWeighRow | null)[] = [
    ...rows,
    ...Array.from({ length: Math.max(0, MIN_PRINT_ROWS - rows.length) }, () => null),
  ];

  const info: [string, string][] = [
    ["Date:", fmtDate(record?.check_date)],
    ["Customer:", val(record?.customer)],
    ["Product:", val(record?.product)],
    ["RM Analysis Date:", fmtDate(record?.rm_analysis_date)],
    ["RM Analysis Done By:", val(record?.rm_analysis_done_by)],
  ];

  return (
    <div
      className="pw-sheet bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full"
      style={{
        width: "210mm",
        maxWidth: "100%",
        fontFamily: "'Calibri', 'Arial', sans-serif",
        color: "#000",
        boxShadow: "0 2px 20px rgba(0,0,0,.15)",
        padding: "7mm",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: "10.5px" }}>
        <colgroup>
          {COL_WIDTHS.map((w, i) => (
            <col key={i} style={{ width: w }} />
          ))}
        </colgroup>
        <tbody>
          {/* Header block (rows 1–4) */}
          <tr style={{ height: "6.5mm" }}>
            <td rowSpan={4} colSpan={2} style={{ ...tdHead, textAlign: "center" }}>
              <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "28mm", maxWidth: "100%" }} />
            </td>
            <td colSpan={3} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "13px" }}>
              {meta.companyName}
            </td>
            <td style={{ ...tdHead, fontWeight: "bold" }}>Issue Date:</td>
            <td style={{ ...tdHead, fontWeight: "bold" }}>{meta.issueDate}</td>
          </tr>
          <tr style={{ height: "6.5mm" }}>
            <td rowSpan={2} colSpan={3} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "12px" }}>
              Document Name: {meta.documentName}
            </td>
            <td style={{ ...tdHead, fontWeight: "bold" }}>Issue No.:</td>
            <td style={tdHead}>{meta.issueNo}</td>
          </tr>
          <tr style={{ height: "6.5mm" }}>
            <td style={{ ...tdHead, fontWeight: "bold" }}>Revision Date:</td>
            <td style={tdHead}>{meta.revisionDate}</td>
          </tr>
          <tr style={{ height: "6.5mm" }}>
            <td colSpan={3} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "12px" }}>
              Document No.: {meta.docNo}
            </td>
            <td style={{ ...tdHead, fontWeight: "bold" }}>Revision No.:</td>
            <td style={tdHead}>{meta.revisionNo}</td>
          </tr>

          {/* Row 5 — gap */}
          <tr style={{ height: "4mm" }}><td colSpan={7} /></tr>

          {/* Batch information (rows 6–10) */}
          {info.map(([label, value]) => (
            <tr key={label} style={{ height: "7.4mm" }}>
              <td colSpan={2} style={{ ...td, fontWeight: "bold" }}>{label}</td>
              <td colSpan={5} style={{ ...td, textAlign: "left", paddingLeft: "8px" }}>{value}</td>
            </tr>
          ))}

          {/* Row 11 — gap */}
          <tr style={{ height: "4mm" }}><td colSpan={7} /></tr>

          {/* Raw material grid (rows 12–37) */}
          <tr style={{ height: "8mm" }}>
            <th style={th}>Sr. No.</th>
            <th colSpan={2} style={th}>Raw Material</th>
            <th style={th}>Qty</th>
            <th style={th}>No. of Bags</th>
            <th style={th}>Batch Number/Lot No./Challan No./Invoice No.</th>
            <th style={th}>Remark</th>
          </tr>
          {padded.map((r, i) => (
            <tr key={i} style={{ height: ROW_HEIGHT }}>
              <td style={td}>{i + 1}</td>
              <td colSpan={2} style={{ ...td, textAlign: "left", paddingLeft: "6px" }}>{val(r?.raw_material)}</td>
              <td style={td}>{val(r?.qty)}</td>
              <td style={td}>{val(r?.no_of_bags)}</td>
              <td style={td}>{val(r?.batch_lot_no)}</td>
              <td style={{ ...td, textAlign: "left", paddingLeft: "6px" }}>{val(r?.remark)}</td>
            </tr>
          ))}

          {/* Row 38 — sign-off */}
          <tr style={{ height: "12mm" }}>
            <td colSpan={4} style={{ ...td, textAlign: "left", paddingLeft: "6px", fontWeight: "bold" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                Checked By (Team Leader):
                <SignatureCell name={val(record?.checked_by)} warehouse={warehouse} maxHeight={30} maxWidth={90} showName={false} />
              </span>
            </td>
            <td colSpan={3} style={{ ...td, textAlign: "left", paddingLeft: "6px", fontWeight: "bold" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                Verified By(Floor Manager):
                <SignatureCell name={val(record?.verified_by)} warehouse={warehouse} maxHeight={30} maxWidth={90} showName={false} />
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function PreWeighingPrintPage() {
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

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/pre-weighing")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${fmtDate(record.check_date) || "—"} · ${record.product || ""} · ${record.warehouse || ""}` : "No record"}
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
        <RecordSheet record={record} />
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 6mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
          tr { page-break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "3px 6px",
  verticalAlign: "middle",
  fontSize: "11px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "3px 3px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10.5px",
  verticalAlign: "middle",
  background: "#fff",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 3px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "10.5px",
  overflowWrap: "break-word",
};
