"use client";

import { isWarehouseCode } from "@/lib/warehouseAccess";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";

/*
 * Printed Re-Work / Re-Cycling / Re-Packing record, landscape — CFPLA.C5.F.58 (W202)
 * or CFPLB.C5.F.44 (A185), chosen by the record's own `warehouse`. The two formats
 * are identical apart from the document number.
 *
 * Reproduces the paper: header block, one 12-column register (Sr.no … Verified By),
 * and the "Prepared By: FST / Approved By:FSTL" footer. The paper carries four
 * ruled rows; saved rows fill them and blank rows pad up to that count.
 */

const FORM_TYPE = "rework-recycling";

interface DocMeta {
  format: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
}

/** Controlled-document header, per plant. */
const DOC_META: Record<string, DocMeta> = {
  W202: {
    format: "Re-Work/Re-Cycling/Re-Packing",
    docNo: "CFPLA.C5.F.58",
    issueDate: "02/01/2024",
    issueNo: "02",
    revisionDate: "01/10/2025",
    revisionNo: "01",
  },
  A185: {
    format: "Re-Work/Re-Cycling/Re-Packing",
    docNo: "CFPLB.C5.F.44",
    issueDate: "02/01/2024",
    issueNo: "02",
    revisionDate: "01/10/2025",
    revisionNo: "01",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/** The paper format has four ruled rows. */
const MIN_ROWS = 4;

/** Format columns in order, with widths taken from the format's table grid (twips). */
const COLUMNS: { label: React.ReactNode; width: number }[] = [
  { label: "Sr.no", width: 570 },
  { label: "Date", width: 855 },
  { label: "Time", width: 720 },
  { label: "Product Name and Batch No", width: 2295 },
  { label: "Reason for rework", width: 1320 },
  { label: "Quantity of product to be reworked", width: 1410 },
  { label: <>Product approval<br />(Quality)</>, width: 1380 },
  { label: "Reworked Product Name and Batch No", width: 2475 },
  { label: "Total qty of reworked product", width: 1545 },
  { label: "Responsibility", width: 1245 },
  { label: "Checked By", width: 1095 },
  { label: "Verified By", width: 1050 },
];
const TOTAL_WIDTH = COLUMNS.reduce((n, c) => n + c.width, 0);

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-11-05" → "05/11/2026"; anything else passes through. */
function fmtDate(v?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : show(v);
}

const asScope = (w?: string): WarehouseScope | undefined => (isWarehouseCode(w) ? w : undefined);

export default function ReworkRecyclingPrintPage() {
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

  const meta = metaFor(record?.warehouse);
  const scope = asScope(record?.warehouse);
  const rows: Record<string, any>[] = Array.isArray(record?.rows) ? record!.rows : [];
  const padded: (Record<string, any> | null)[] = [
    ...rows,
    ...Array.from({ length: Math.max(0, MIN_ROWS - rows.length) }, () => null),
  ];
  const firstDate = fmtDate(rows[0]?.date);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/rework-recycling")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${firstDate || "—"} · ${record.warehouse || ""}` : "No record"}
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
                <td rowSpan={4} style={{ ...tdHead, width: "160px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "110px" }} />
                </td>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={{ ...tdHead, width: "115px" }}>Issue Date:</td>
                <td style={{ ...tdHead, width: "115px" }}>{meta.issueDate}</td>
              </tr>
              <tr>
                <td rowSpan={2} style={{ ...tdHead, textAlign: "center" }}>
                  <b>Format:</b> {meta.format}
                </td>
                <td style={tdHead}>Issue No:</td>
                <td style={tdHead}>{meta.issueNo}</td>
              </tr>
              <tr>
                <td style={tdHead}>Revision Date:</td>
                <td style={tdHead}>{meta.revisionDate}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>
                  Document No: {meta.docNo}
                </td>
                <td style={tdHead}>Revision No.:</td>
                <td style={tdHead}>{meta.revisionNo}</td>
              </tr>
            </tbody>
          </table>

          {/* Register */}
          <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", marginTop: "14px" }}>
            <colgroup>
              {COLUMNS.map((c, i) => (
                <col key={i} style={{ width: `${((c.width / TOTAL_WIDTH) * 100).toFixed(2)}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {COLUMNS.map((c, i) => (
                  <th key={i} style={{ ...th, height: "56px" }}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {padded.map((r, i) => (
                <tr key={i}>
                  <td style={td}>{r ? i + 1 : ""}</td>
                  <td style={td}>{r ? fmtDate(r.date) : ""}</td>
                  <td style={td}>{show(r?.time)}</td>
                  <td style={td}>{show(r?.product_name_batch)}</td>
                  <td style={td}>{show(r?.reason)}</td>
                  <td style={td}>{show(r?.qty_to_rework)}</td>
                  <td style={td}>{show(r?.product_approval)}</td>
                  <td style={td}>{show(r?.reworked_product_batch)}</td>
                  <td style={td}>{show(r?.total_reworked_qty)}</td>
                  <td style={td}>{show(r?.responsibility)}</td>
                  <td style={td}>
                    <SignatureCell name={r?.checked_by} warehouse={scope} maxHeight={30} maxWidth={70} />
                  </td>
                  <td style={td}>
                    <SignatureCell name={r?.verified_by} warehouse={scope} maxHeight={30} maxWidth={70} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div
            style={{
              marginTop: "26px",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "11px",
              fontWeight: "bold",
            }}
          >
            <span>Prepared By: FST</span>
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
  padding: "4px 3px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10.5px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 3px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "10.5px",
  height: "72px",
  wordBreak: "break-word",
};
