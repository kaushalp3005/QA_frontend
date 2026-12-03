"use client";

// Printed sheet for CFPLA.C6.F.18 — In-process quality check record (W202).
// Reproduces the controlled landscape format: header block, "Date:" line, and
// the grid in which every SKU entry is a block of six lines — SKU, Customer,
// Batch, Seal Check, Accept/Reject, Remarks and the signatures span the block,
// while Sensory evaluation / Physical parameter / Label Check are ruled per line.
// The paper holds four blocks a sheet; the record's rows fill blocks in order
// and the last sheet is padded with empty blocks so it keeps its shape.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";

const FORM_TYPE = "inprocess-qc-record";

interface DocMeta {
  formatName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
}

// Header block as printed on the controlled copy, per plant. Only W202 (CFPLA)
// has a format today; an A185 entry can be added here later.
const DOC_META: Record<string, DocMeta> = {
  W202: {
    formatName: "In-process quality check record",
    docNo: "CFPLA.C6.F.18",
    issueDate: "01/11/2017",
    issueNo: "03",
    revisionDate: "01/10/2025",
    revisionNo: "02",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/** SKU blocks per printed sheet, and ruled lines per block, as on the format. */
const BLOCKS_PER_SHEET = 4;
const LINES_PER_BLOCK = 6;
const LINE_HEIGHT = "4.9mm";

// Column widths from the format's table grid (twips), as shares of the width:
// SKU, Customer, Batch, Sensory, Physical, Label, Seal, Accept/Reject,
// Remarks, Checked By, Verified By.
const GRID_TWIPS = [2175, 1230, 1080, 2115, 2205, 2145, 1080, 1065, 1440, 900, 825];
const GRID_TOTAL = GRID_TWIPS.reduce((a, b) => a + b, 0);
const COL_WIDTHS = GRID_TWIPS.map((w) => `${((w / GRID_TOTAL) * 100).toFixed(2)}%`);

interface QCRow {
  sku_name?: string;
  customer?: string;
  batch_no?: string;
  sensory?: string;
  physical?: string;
  label_check?: string;
  seal_check?: string;
  decision?: string;
  remarks?: string;
  checked_by?: string;
  verified_by?: string;
}

function fmtDate(date?: string) {
  if (!date) return "";
  const parts = String(date).slice(0, 10).split("-");
  if (parts.length !== 3) return String(date);
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

const val = (v: any) => (v === null || v === undefined ? "" : String(v));

function DocHeader({ meta }: { meta: DocMeta }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", tableLayout: "fixed" }}>
      <tbody>
        <tr>
          <td rowSpan={4} style={{ ...tdHead, width: "18%", textAlign: "center" }}>
            <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "34mm", maxWidth: "100%" }} />
          </td>
          <td rowSpan={2} style={{ ...tdHead, width: "50%", fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>
            CANDOR FOODS PRIVATE LIMITED
          </td>
          <td style={{ ...tdHead, width: "16%" }}>Issue Date:</td>
          <td style={{ ...tdHead, width: "16%" }}>{meta.issueDate}</td>
        </tr>
        <tr>
          <td style={tdHead}>Issue No:</td>
          <td style={tdHead}>{meta.issueNo}</td>
        </tr>
        <tr>
          <td style={{ ...tdHead, textAlign: "center" }}>
            <b>Format:</b> &nbsp;{meta.formatName}
          </td>
          <td style={tdHead}>Revision Date:</td>
          <td style={tdHead}>{meta.revisionDate}</td>
        </tr>
        <tr>
          <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>Document No: {meta.docNo}</td>
          <td style={tdHead}>Revision No.:</td>
          <td style={tdHead}>{meta.revisionNo}</td>
        </tr>
      </tbody>
    </table>
  );
}

function Sheet({
  meta,
  date,
  blocks,
  warehouse,
  breakBefore,
}: {
  meta: DocMeta;
  date: string;
  blocks: (QCRow | null)[];
  warehouse?: "A185" | "W202";
  breakBefore: boolean;
}) {
  return (
    <div
      className={`ipqc-sheet bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full ${breakBefore ? "ipqc-break" : ""}`}
      style={{
        width: "297mm",
        maxWidth: "100%",
        fontFamily: "'Calibri', 'Arial', sans-serif",
        color: "#000",
        boxShadow: "0 2px 20px rgba(0,0,0,.15)",
        padding: "8mm",
      }}
    >
      <DocHeader meta={meta} />

      <div style={{ margin: "8px 2px 6px", fontSize: "12px", fontWeight: "bold" }}>
        Date:{" "}
        <span style={{ fontWeight: "normal", display: "inline-block", minWidth: "40mm", borderBottom: "1px solid #000" }}>
          &nbsp;{date}
        </span>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px", tableLayout: "fixed" }}>
        <colgroup>
          {COL_WIDTHS.map((w, i) => (
            <col key={i} style={{ width: w }} />
          ))}
        </colgroup>
        <thead>
          <tr style={{ height: "10mm" }}>
            <th style={th}>SKU Name</th>
            <th style={th}>Customer</th>
            <th style={th}>Batch No.</th>
            <th style={th}>Sensory evaluation</th>
            <th style={th}>Physical parameter</th>
            <th style={th}>Label Check</th>
            <th style={th}>Seal Check</th>
            <th style={th}>Accept/Reject</th>
            <th style={th}>Remarks</th>
            <th style={th}>Checked By</th>
            <th style={th}>Verified By</th>
          </tr>
        </thead>
        <tbody>
          {blocks.map((r, bi) =>
            Array.from({ length: LINES_PER_BLOCK }).map((_, li) => (
              <tr key={`${bi}-${li}`} style={{ height: LINE_HEIGHT }}>
                {li === 0 && (
                  <>
                    <td rowSpan={LINES_PER_BLOCK} style={{ ...td, textAlign: "left", paddingLeft: "5px" }}>{val(r?.sku_name)}</td>
                    <td rowSpan={LINES_PER_BLOCK} style={td}>{val(r?.customer)}</td>
                    <td rowSpan={LINES_PER_BLOCK} style={td}>{val(r?.batch_no)}</td>
                  </>
                )}
                <td style={td}>{li === 0 ? val(r?.sensory) : ""}</td>
                <td style={td}>{li === 0 ? val(r?.physical) : ""}</td>
                <td style={td}>{li === 0 ? val(r?.label_check) : ""}</td>
                {li === 0 && (
                  <>
                    <td rowSpan={LINES_PER_BLOCK} style={td}>{val(r?.seal_check)}</td>
                    <td rowSpan={LINES_PER_BLOCK} style={td}>{val(r?.decision)}</td>
                    <td rowSpan={LINES_PER_BLOCK} style={{ ...td, whiteSpace: "pre-wrap" }}>{val(r?.remarks)}</td>
                    <td rowSpan={LINES_PER_BLOCK} style={{ ...td, padding: "1px" }}>
                      <SignatureCell name={val(r?.checked_by)} warehouse={warehouse} maxHeight={26} maxWidth={52} showName={false} />
                    </td>
                    <td rowSpan={LINES_PER_BLOCK} style={{ ...td, padding: "1px" }}>
                      <SignatureCell name={val(r?.verified_by)} warehouse={warehouse} maxHeight={26} maxWidth={48} showName={false} />
                    </td>
                  </>
                )}
              </tr>
            )),
          )}
        </tbody>
      </table>

      <div style={{ marginTop: "10px", display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold" }}>
        <span>Prepared By:FST</span>
        <span>Approved By:FSTL</span>
      </div>
    </div>
  );
}

export default function InprocessQCRecordPrintPage() {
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

  const warehouse = record?.warehouse as "A185" | "W202" | undefined;
  const meta = metaFor(warehouse);
  const rows: QCRow[] = Array.isArray(record?.rows) ? record!.rows : [];
  const sheetCount = Math.max(1, Math.ceil(rows.length / BLOCKS_PER_SHEET));
  const sheets: (QCRow | null)[][] = Array.from({ length: sheetCount }, (_, s) =>
    Array.from({ length: BLOCKS_PER_SHEET }, (_, b) => rows[s * BLOCKS_PER_SHEET + b] ?? null),
  );

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/inprocess-qc-record")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${fmtDate(record.check_date) || "—"} · ${record.warehouse || ""}` : "No record"}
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
        sheets.map((blocks, i) => (
          <Sheet
            key={i}
            meta={meta}
            date={fmtDate(record.check_date)}
            blocks={blocks}
            warehouse={warehouse}
            breakBefore={i > 0}
          />
        ))
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 6mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
          .ipqc-sheet { break-inside: avoid; }
          .ipqc-break { break-before: page; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 6px",
  verticalAlign: "middle",
  fontSize: "11px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "3px 2px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10px",
  verticalAlign: "middle",
  background: "#fff",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "1px 3px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "10px",
  overflowWrap: "break-word",
};
