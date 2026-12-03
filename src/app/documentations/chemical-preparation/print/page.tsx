"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";

/**
 * Printed Chemical Preparation Record – Housekeeping — CFPLA.C4.F.53, reproduced
 * from "53) CFPLA.C4.F.53 Chemical preparation Record-Housekeeping.docx"
 * (A4 landscape): one nine-column table, thirteen ruled rows on the blank sheet.
 * A185 records print CFPLB.C4..F.48 instead, chosen by the record's own plant.
 */

const FORM_TYPE = "chemical-preparation";

/**
 * Controlled header block, exactly as written in each plant's format file.
 * A185: "48) CFPLB.C4.F.48 Chemical preparation record (Housekeeping) .docx"
 * (its Document No is printed "CFPLB.C4..F.48", double dot included).
 */
const DOC_META = {
  W202: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "Chemical preparation Record-Housekeeping",
    docNo: "CFPLA.C4.F.53",
    rows: [
      ["Issue Date:", "01/11/2017"],
      ["Issue No:", "03"],
      ["Revision Date:", "01/10/2025"],
      ["Revision No.:", "02"],
    ],
  },
  A185: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "CHEMICAL PREPARATION RECORD",
    docNo: "CFPLB.C4..F.48",
    rows: [
      ["Issue Date:", "01/11/2017"],
      ["Issue No:", "03"],
      ["Revision Date:", "07/02/2025"],
      ["Revision No.:", "02"],
    ],
  },
} as const;

type DocMeta = (typeof DOC_META)[keyof typeof DOC_META];
const metaFor = (warehouse?: string): DocMeta =>
  (warehouse && (DOC_META as Record<string, DocMeta>)[warehouse]) || DOC_META.W202;

/** The paper prints thirteen ruled rows under the column heads. */
const MIN_ROWS = 13;

const COLUMNS = [
  "Date",
  "Name of Chemical",
  "Chemical Expiry Dt",
  "Manufacturer",
  "Qty Of Chemical(ml/g)",
  "Qty of Water(ml)",
  "Dilution %",
  "Prepared By",
  "Verified By",
];
/** Relative widths taken from the format's table grid. */
const COL_WIDTHS = [1500, 2820, 1620, 1710, 1800, 1530, 1350, 1440, 1350];

/**
 * The A185 sheet (CFPLB.C4..F.48) has the same nine columns, but heads the
 * third one "Chemical Expiry Date", uses its own grid widths, and prints
 * twelve ruled rows instead of thirteen.
 */
const MIN_ROWS_A185 = 12;
const COLUMNS_A185 = COLUMNS.map((c) => (c === "Chemical Expiry Dt" ? "Chemical Expiry Date" : c));
const COL_WIDTHS_A185 = [1695, 2340, 1620, 1710, 1800, 1530, 1350, 1440, 1350];

/** "2026-07-04" → "04/07/2026"; anything else prints as stored. */
function fmtDate(v: any) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

export default function ChemicalPreparationPrintPage() {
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
  const isA185 = record?.warehouse === "A185";
  const columns = isA185 ? COLUMNS_A185 : COLUMNS;
  const colWidths = isA185 ? COL_WIDTHS_A185 : COL_WIDTHS;
  const colTotal = colWidths.reduce((a, b) => a + b, 0);
  const saved: any[] = Array.isArray(record?.rows) ? record!.rows : [];
  const rows = Array.from({ length: Math.max(isA185 ? MIN_ROWS_A185 : MIN_ROWS, saved.length) }, (_, i) => saved[i] || null);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/chemical-preparation")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `Chemical Preparation · ${record.warehouse || ""}` : "No record"}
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
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "160px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "110px" }} />
                </td>
                <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>
                  {meta.company}
                </td>
                <td style={{ ...tdHead, width: "115px" }}>{meta.rows[0][0]}</td>
                <td style={{ ...tdHead, width: "115px" }}>{meta.rows[0][1]}</td>
              </tr>
              <tr>
                <td style={tdHead}>{meta.rows[1][0]}</td>
                <td style={tdHead}>{meta.rows[1][1]}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center" }}>
                  <b>Format:</b> {meta.format}
                </td>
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

          {/* Preparation log */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", tableLayout: "fixed", marginTop: "12px" }}>
            <colgroup>
              {colWidths.map((w, i) => <col key={i} style={{ width: `${(w / colTotal) * 100}%` }} />)}
            </colgroup>
            <thead>
              <tr>
                {columns.map((c) => <th key={c} style={th}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td style={td}>{fmtDate(r?.date)}</td>
                  <td style={{ ...td, textAlign: "left", paddingLeft: "6px" }}>{show(r?.chemical_name)}</td>
                  <td style={td}>{fmtDate(r?.expiry_date)}</td>
                  <td style={td}>{show(r?.manufacturer)}</td>
                  <td style={td}>{show(r?.qty_chemical)}</td>
                  <td style={td}>{show(r?.qty_water)}</td>
                  <td style={td}>{show(r?.dilution_percent)}</td>
                  <td style={td}>
                    <SignatureCell name={r?.prepared_by} warehouse={warehouse} maxHeight={22} maxWidth={80} showName={false} />
                  </td>
                  <td style={td}>
                    <SignatureCell name={r?.verified_by} warehouse={warehouse} maxHeight={22} maxWidth={80} showName={false} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div style={{ marginTop: "18px", display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold" }}>
            <span>Prepared By: FST</span>
            <span>Approved By: FSTL</span>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 8mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 6px",
  verticalAlign: "middle",
  fontSize: "11px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 3px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "11px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 3px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "11px",
  height: "28px",
};
