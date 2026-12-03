"use client";

// Printed sheet for CFPLA.C5.F.26 — Finished Good Chemical Analysis (W202),
// and CFPLB.C5.F26 for A185 records (AnalysisCardA185 below), chosen by the
// record's own `warehouse`.
// Reproduces the controlled portrait format: header block, then one analysis
// card per entry (Product / Customer / FG Batch, the Method grid with Hot Air
// Oven and IR moisture, Acid / Peroxide value, Salt / Fat, Remarks and the
// Analyzed by / Verified By line). The paper carries three cards a page; the
// last page is padded with blank cards so it keeps its shape.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";

const FORM_TYPE = "fg-chemical-analysis";

interface DocMeta {
  formatName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
  /** Right-hand footer signature line. */
  footerRight: string;
}

// Header block as printed on the controlled copy, per plant.
const DOC_META: Record<string, DocMeta> = {
  W202: {
    formatName: "Finished Good Chemical Analysis",
    docNo: "CFPLA.C5.F.26",
    issueDate: "16/07/2022",
    issueNo: "02",
    revisionDate: "01/10/2025",
    revisionNo: "01",
    footerRight: "Approved By:FSTL",
  },
  // "26)CFPLB.C5.F26 Finished Good Chemical Analysis .docx"
  A185: {
    formatName: "Finished Good Chemical Analysis",
    docNo: "CFPLB.C5.F26",
    issueDate: "16/07/2022",
    issueNo: "02",
    revisionDate: "02/01/2025",
    revisionNo: "01",
    footerRight: "Verified By:FSTL",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/** Analysis cards per printed page, as on the format. */
const CARDS_PER_PAGE = 3;
/** The A185 sheet carries eight cards over two pages. */
const CARDS_PER_PAGE_A185 = 4;
const ROW_HEIGHT = "7.4mm";

// Column widths from the format's table grid (twips), as shares of the width.
const toWidths = (twips: number[]) => {
  const total = twips.reduce((a, b) => a + b, 0);
  return twips.map((w) => `${((w / total) * 100).toFixed(2)}%`);
};
const COL_WIDTHS = toWidths([1800, 1485, 1245, 1305, 1335, 1740, 1980]);
const COL_WIDTHS_A185 = toWidths([1769, 1546, 1245, 1303, 1336, 1740, 1829]);

interface Entry {
  product_name?: string;
  date_receiving?: string;
  customer?: string;
  date_analysis?: string;
  fg_batch_no?: string;
  moisture_hot_air?: number | string | null;
  moisture_ir?: number | string | null;
  acid_value?: number | string | null;
  peroxide_value?: number | string | null;
  salt_percent?: number | string | null;
  fat_percent?: number | string | null;
  remarks?: string;
  analyzed_by?: string;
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
          <td rowSpan={4} style={{ ...tdHead, width: "22%", textAlign: "center" }}>
            <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "32mm", maxWidth: "100%" }} />
          </td>
          <td rowSpan={2} style={{ ...tdHead, width: "42%", fontWeight: "bold", textAlign: "center", fontSize: "13px" }}>
            CANDOR FOODS PRIVATE LIMITED
          </td>
          <td style={{ ...tdHead, width: "18%" }}>Issue Date:</td>
          <td style={{ ...tdHead, width: "18%" }}>{meta.issueDate}</td>
        </tr>
        <tr>
          <td style={tdHead}>Issue No:</td>
          <td style={tdHead}>{meta.issueNo}</td>
        </tr>
        <tr>
          <td style={{ ...tdHead, textAlign: "center" }}>
            <b>Format:</b> {meta.formatName}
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

function AnalysisCard({ e, warehouse }: { e: Entry | null; warehouse?: "A185" | "W202" }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10.5px", tableLayout: "fixed", marginTop: "7mm" }}>
      <colgroup>
        {COL_WIDTHS.map((w, i) => (
          <col key={i} style={{ width: w }} />
        ))}
      </colgroup>
      <tbody>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>Product Name</td>
          <td colSpan={3} style={cell}>{val(e?.product_name)}</td>
          <td colSpan={2} style={lbl}>DATE OF SAMPLE RECEIVING</td>
          <td style={cell}>{fmtDate(e?.date_receiving)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>Customer</td>
          <td colSpan={3} style={cell}>{val(e?.customer)}</td>
          <td colSpan={2} style={lbl}>DATE OF ANALYSIS</td>
          <td style={cell}>{fmtDate(e?.date_analysis)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>FG Batch No.</td>
          <td colSpan={6} style={cell}>{val(e?.fg_batch_no)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>Method</td>
          <td style={{ ...lbl, textAlign: "center" }}>Hot Air Oven</td>
          <td style={{ ...lbl, textAlign: "center" }}>IR</td>
          <td colSpan={2} style={lbl}>Acid Value (mgNaOH/g)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.acid_value)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>Moisture (%)</td>
          <td style={{ ...cell, textAlign: "center" }}>{val(e?.moisture_hot_air)}</td>
          <td style={{ ...cell, textAlign: "center" }}>{val(e?.moisture_ir)}</td>
          <td colSpan={2} style={lbl}>Peroxide value (meq/kg)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.peroxide_value)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={lbl}>Salt (%)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.salt_percent)}</td>
          <td colSpan={2} style={lbl}>Fat (%)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.fat_percent)}</td>
        </tr>
        <tr style={{ height: "10.3mm" }}>
          <td style={lbl}>Remarks:</td>
          <td colSpan={6} style={{ ...cell, whiteSpace: "pre-wrap" }}>{val(e?.remarks)}</td>
        </tr>
        <tr style={{ height: "9mm" }}>
          <td style={lbl}>Analyzed by (QC Analyst)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center", padding: "1px" }}>
            <SignatureCell name={val(e?.analyzed_by)} warehouse={warehouse} maxHeight={28} maxWidth={90} showName={false} />
          </td>
          <td colSpan={2} style={lbl}>Verified By (Quality Manager)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center", padding: "1px" }}>
            <SignatureCell name={val(e?.verified_by)} warehouse={warehouse} maxHeight={28} maxWidth={90} showName={false} />
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/**
 * A185 card (CFPLB.C5.F26). Differs from W202: labels in italics, a
 * Processing Area row beside FG Batch No., Brix (°) after Fat (%), and a last
 * row of Analyzed by / Verified by / Remarks in place of the separate Remarks
 * and signature rows. The record has no Processing Area or Brix field, so
 * those cells print blank.
 */
function AnalysisCardA185({ e, warehouse }: { e: Entry | null; warehouse?: "A185" | "W202" }) {
  const l = { ...lbl, fontStyle: "italic" as const };
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10.5px", tableLayout: "fixed", marginTop: "7mm" }}>
      <colgroup>
        {COL_WIDTHS_A185.map((w, i) => (
          <col key={i} style={{ width: w }} />
        ))}
      </colgroup>
      <tbody>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Product Name</td>
          <td colSpan={3} style={cell}>{val(e?.product_name)}</td>
          <td colSpan={2} style={l}>DATE OF SAMPLE RECEIVING</td>
          <td style={cell}>{fmtDate(e?.date_receiving)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Customer</td>
          <td colSpan={3} style={cell}>{val(e?.customer)}</td>
          <td colSpan={2} style={l}>DATE OF ANALYSIS</td>
          <td style={cell}>{fmtDate(e?.date_analysis)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Processing Area</td>
          <td colSpan={3} style={cell}></td>
          <td colSpan={2} style={l}>FG Batch No.</td>
          <td style={cell}>{val(e?.fg_batch_no)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Method</td>
          <td style={{ ...l, textAlign: "center" }}>Hot Air Oven</td>
          <td style={{ ...l, textAlign: "center" }}>IR</td>
          <td colSpan={2} style={l}>Acid Value (mgNaOH/g)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.acid_value)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Moisture (%)</td>
          <td style={{ ...cell, textAlign: "center" }}>{val(e?.moisture_hot_air)}</td>
          <td style={{ ...cell, textAlign: "center" }}>{val(e?.moisture_ir)}</td>
          <td colSpan={2} style={l}>Peroxide value (meq/kg)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.peroxide_value)}</td>
        </tr>
        <tr style={{ height: ROW_HEIGHT }}>
          <td style={l}>Salt (%)</td>
          <td colSpan={2} style={{ ...cell, textAlign: "center" }}>{val(e?.salt_percent)}</td>
          <td style={l}>Fat (%)</td>
          <td style={{ ...cell, textAlign: "center" }}>{val(e?.fat_percent)}</td>
          <td style={l}>Brix (°)</td>
          <td style={cell}></td>
        </tr>
        <tr style={{ height: "9mm" }}>
          <td style={l}>Analyzed by</td>
          <td style={{ ...cell, textAlign: "center", padding: "1px" }}>
            <SignatureCell name={val(e?.analyzed_by)} warehouse={warehouse} maxHeight={28} maxWidth={80} showName={false} />
          </td>
          <td style={l}>Verified by</td>
          <td style={{ ...cell, textAlign: "center", padding: "1px" }}>
            <SignatureCell name={val(e?.verified_by)} warehouse={warehouse} maxHeight={28} maxWidth={70} showName={false} />
          </td>
          <td colSpan={3} style={{ ...cell, whiteSpace: "pre-wrap", verticalAlign: "top" }}>
            <i>Remarks:</i> {val(e?.remarks)}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function Sheet({
  meta,
  cards,
  warehouse,
  breakBefore,
}: {
  meta: DocMeta;
  cards: (Entry | null)[];
  warehouse?: "A185" | "W202";
  breakBefore: boolean;
}) {
  const Card = warehouse === "A185" ? AnalysisCardA185 : AnalysisCard;
  return (
    <div
      className={`fgca-sheet bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full ${breakBefore ? "fgca-break" : ""}`}
      style={{
        width: "210mm",
        maxWidth: "100%",
        fontFamily: "'Calibri', 'Arial', sans-serif",
        color: "#000",
        boxShadow: "0 2px 20px rgba(0,0,0,.15)",
        padding: "8mm 8mm 8mm 8mm",
      }}
    >
      <DocHeader meta={meta} />

      {cards.map((e, i) => (
        <Card key={i} e={e} warehouse={warehouse} />
      ))}

      <div style={{ marginTop: "10mm", display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold", padding: "0 6mm" }}>
        <span>Prepared By:FST</span>
        <span>{meta.footerRight}</span>
      </div>
    </div>
  );
}

export default function FGChemicalAnalysisPrintPage() {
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
  const entries: Entry[] = Array.isArray(record?.entries) ? record!.entries : [];
  const perPage = warehouse === "A185" ? CARDS_PER_PAGE_A185 : CARDS_PER_PAGE;
  const pageCount = Math.max(1, Math.ceil(entries.length / perPage));
  const pages: (Entry | null)[][] = Array.from({ length: pageCount }, (_, p) =>
    Array.from({ length: perPage }, (_, c) => entries[p * perPage + c] ?? null),
  );
  const firstProduct = entries[0]?.product_name;

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/fg-chemical-analysis")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record
              ? `${firstProduct || "—"}${entries.length > 1 ? ` +${entries.length - 1}` : ""} · ${record.warehouse || ""}`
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
        pages.map((cards, i) => (
          <Sheet key={i} meta={meta} cards={cards} warehouse={warehouse} breakBefore={i > 0} />
        ))
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 6mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
          .fgca-sheet { break-inside: avoid; }
          .fgca-break { break-before: page; }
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

// Label cells of the analysis card — the format prints them plain, unshaded.
const lbl: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 5px",
  verticalAlign: "middle",
  fontSize: "10.5px",
  textAlign: "left",
};

const cell: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 5px",
  verticalAlign: "middle",
  fontSize: "10.5px",
  textAlign: "left",
  overflowWrap: "break-word",
};
