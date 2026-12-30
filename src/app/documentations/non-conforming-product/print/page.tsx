"use client";

import { isWarehouseCode } from "@/lib/warehouseAccess";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";

/*
 * Printed Non Conforming / Rejection Product Report, A4 portrait — CFPLA.C5.F.57.
 *
 * Reproduces the controlled sheet band by band: header block, "Product Non
 * Conformity/Rejection Record", "Candor Information", "Suggested Disposition of
 * Material", the supplier hand-off rows, sign-off, and the "Prepared By: FST /
 * Approved By: FSTL" footer with the controlled-copy stamp.
 *
 * A185 records print A185's own controlled header (CFPLB.C3.F.64, "Non-Conformity
 * Report", with its own issue/revision dates), chosen by the record's own
 * `warehouse`; everything below the header is the same.
 *
 * Where the saved record and the paper differ:
 *  - "Product Description" ← `description` (staff type the product name there).
 *  - "Food Safety Issue" is free text. A plain yes/no ticks the matching box; any
 *    longer answer ticks Yes and is printed in the Description box under it.
 *  - The record has no quantity field, so Quantity prints blank for hand entry.
 *  - "Date" next to Documented By is the day the record was saved.
 *  - The form offers Rejected / Returned / Accepted by dispensation only, so
 *    Correction, Credit and Debit print as empty boxes.
 */

const FORM_TYPE = "non-conforming-product";

type DocHeader = {
  company: string;
  docName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
};

/** W202's controlled header; every plant except A185 prints this one. */
const W202_HEADER: DocHeader = {
  company: "CANDOR FOODS PVT LTD",
  docName: "NON CONFORMING/REJECTION PRODUCT REPORT",
  docNo: "CFPLA.C5.F.57",
  issueDate: "04/08/2021",
  issueNo: "02",
  revisionDate: "01/10/2025",
  revisionNo: "01",
};

/** A185 files this record under its own number and revision history, taken
 *  from A185's controlled sheet (user's photo, 2026-12-30). */
const A185_HEADER: DocHeader = {
  company: "CANDOR FOODS PRIVATE LIMITED",
  docName: "NON-CONFORMITY REPORT",
  docNo: "CFPLB.C3.F.64",
  issueDate: "04/08/2021",
  issueNo: "02",
  revisionDate: "02/01/2025",
  revisionNo: "01",
};

const headerFor = (warehouse?: string): DocHeader => (warehouse === "A185" ? A185_HEADER : W202_HEADER);

const show = (v: any) => (v === null || v === undefined ? "" : String(v).trim());

/** ISO date/timestamp → "dd/mm/yyyy"; anything else passes through. */
function fmtDate(v?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : show(v);
}

const asScope = (w?: string): WarehouseScope | undefined => (isWarehouseCode(w) ? w : undefined);

/** `disposition` is a JSON list; tolerate a stringified list or a single string. */
function dispositionList(v: any): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x));
  if (typeof v === "string" && v.trim()) {
    try {
      const parsed = JSON.parse(v.replace(/'/g, '"'));
      if (Array.isArray(parsed)) return parsed.map((x) => String(x));
    } catch { /* fall through */ }
    return [v];
  }
  return [];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Food Safety Issue answer → which box to tick, and any explanatory text. */
function readFoodSafety(v: any): { yes: boolean; no: boolean; text: string } {
  const raw = show(v);
  const word = raw.toLowerCase().replace(/[^a-z/]/g, "");
  if (!raw) return { yes: false, no: false, text: "" };
  if (["yes", "y"].includes(word)) return { yes: true, no: false, text: "" };
  if (["no", "n", "na", "n/a", "nil", "none"].includes(word)) return { yes: false, no: true, text: "" };
  return { yes: true, no: false, text: raw };
}

function Tick({ on }: { on: boolean }) {
  return <span style={{ fontSize: "15px", fontWeight: "bold", lineHeight: 1 }}>{on ? "✓" : ""}</span>;
}

export default function NonConformingProductPrintPage() {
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

  const scope = asScope(record?.warehouse);
  const META = headerFor(scope);
  const disp = dispositionList(record?.disposition).map(norm);
  const has = (label: string) => {
    const n = norm(label);
    return disp.some((d) => !!d && (d.startsWith(n) || n.startsWith(d)));
  };
  const fs = readFoodSafety(record?.food_safety_issue);
  const savedOn = fmtDate(record?.created_at);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={() => router.push(`/documentations/${FORM_TYPE}`)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500 truncate">
            {record ? `${show(record.non_conformity_no) || "—"} · ${record.warehouse || ""}` : "No record"}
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
        <div className="overflow-x-auto print:overflow-visible">
          <div
            className="bg-white mx-auto my-6 print:my-0 print:shadow-none print:w-full"
            style={{
              width: "210mm",
              minWidth: "210mm",
              fontFamily: "'Calibri', 'Arial', sans-serif",
              color: "#000",
              boxShadow: "0 2px 20px rgba(0,0,0,.15)",
              padding: "12mm 12mm 10mm",
            }}
          >
            {/* Controlled-document header */}
            <table style={{ ...tbl }}>
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "53%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "14%" }} />
              </colgroup>
              <tbody>
                <tr>
                  <td rowSpan={4} style={{ ...cell, textAlign: "center" }}>
                    <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "105px", display: "inline-block" }} />
                  </td>
                  <td style={{ ...cell, fontWeight: "bold", textAlign: "center" }}>{META.company}</td>
                  <td style={cell}>Issue Date</td>
                  <td style={cell}>{META.issueDate}</td>
                </tr>
                <tr>
                  <td rowSpan={2} style={{ ...cell, textAlign: "center" }}>
                    <b>Document Name:</b>{META.docName}
                  </td>
                  <td style={cell}>Issue No</td>
                  <td style={{ ...cell, fontWeight: "bold" }}>{META.issueNo}</td>
                </tr>
                <tr>
                  <td style={cell}>Rev. Date</td>
                  <td style={cell}>{META.revisionDate}</td>
                </tr>
                <tr>
                  <td style={{ ...cell, textAlign: "center" }}>Document No:{META.docNo}</td>
                  <td style={cell}>Rev.No</td>
                  <td style={cell}>{META.revisionNo}</td>
                </tr>
              </tbody>
            </table>

            <div style={{ height: "9mm" }} />

            {/* Product non conformity / rejection record */}
            <table style={tbl}>
              <colgroup>
                <col style={{ width: "17%" }} />
                <col style={{ width: "83%" }} />
              </colgroup>
              <tbody>
                <tr><td colSpan={2} style={band}>PRODUCT NON CONFORMITY/REJECTION RECORD</td></tr>
                <tr>
                  <td colSpan={2} style={row}>
                    Non Conformity No.<span style={val}>{show(record.non_conformity_no)}</span>
                  </td>
                </tr>
                {[
                  ["Supplier", record.supplier],
                  ["Broker", record.broker],
                  ["Others", record.others],
                  ["Detected By", record.detected_by],
                ].map(([label, v]) => (
                  <tr key={label}>
                    <td style={row}>{label}</td>
                    <td style={{ ...row, ...valCell }}>{show(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Candor information */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "20.5%" }} />
                <col style={{ width: "21%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "46.5%" }} />
              </colgroup>
              <tbody>
                <tr><td colSpan={4} style={band}>CANDOR INFORMATION</td></tr>
                <tr>
                  <td style={row}>Invoice/Challan/GRN/P O No. /Batch No</td>
                  <td style={{ ...row, ...valCell }}>{show(record.invoice_ref)}</td>
                  <td style={row}>Product Description</td>
                  <td style={{ ...row, ...valCell }}>{show(record.description)}</td>
                </tr>
                <tr>
                  <td style={row}>R.C. No.</td>
                  <td style={{ ...row, ...valCell }}>{show(record.rc_no)}</td>
                  <td style={row}>Quantity</td>
                  <td style={{ ...row, ...valCell }} />
                </tr>
                <tr>
                  <td colSpan={4} style={{ ...row, height: "26mm", verticalAlign: "top" }}>
                    Reason for Non Conformity
                    <div style={{ ...val, marginLeft: 0, marginTop: "4px", whiteSpace: "pre-wrap" }}>{show(record.reason)}</div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Food safety issue */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "18%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "21.5%" }} />
                <col style={{ width: "14.5%" }} />
                <col style={{ width: "34%" }} />
              </colgroup>
              <tbody>
                <tr>
                  <td style={row}>Food Safety Issue</td>
                  <td style={{ ...row, textAlign: "center" }}>Yes</td>
                  <td style={{ ...row, textAlign: "center" }}><Tick on={fs.yes} /></td>
                  <td style={{ ...row, textAlign: "center" }}>No</td>
                  <td style={{ ...row, textAlign: "center" }}><Tick on={fs.no} /></td>
                </tr>
                <tr>
                  <td colSpan={5} style={{ ...row, height: "24mm", verticalAlign: "top" }}>
                    Description
                    <div style={{ ...val, marginLeft: 0, marginTop: "4px", whiteSpace: "pre-wrap" }}>{fs.text}</div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Documented by */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "17%" }} />
                <col style={{ width: "48%" }} />
                <col style={{ width: "35%" }} />
              </colgroup>
              <tbody>
                <tr>
                  <td style={row}>Documented By</td>
                  <td style={{ ...row, ...valCell }}>
                    <SignatureCell name={show(record.documented_by)} warehouse={scope} maxHeight={26} maxWidth={90} />
                  </td>
                  <td style={row}>Date<span style={val}>{savedOn}</span></td>
                </tr>
              </tbody>
            </table>

            {/* Suggested disposition of material */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "6.5%" }} />
                <col style={{ width: "48.5%" }} />
                <col style={{ width: "7%" }} />
                <col style={{ width: "38%" }} />
              </colgroup>
              <tbody>
                <tr><td colSpan={4} style={band}>SUGGESTED DISPOSITION OF MATERIAL</td></tr>
                {[
                  ["Rejected", "Correction (Supply Details)"],
                  ["Returned to Supplier/Broker", "Credit"],
                  ["Accepted by dispensation(supply details)", "Debit"],
                ].map(([left, right]) => (
                  <tr key={left}>
                    <td style={{ ...row, textAlign: "center" }}><Tick on={has(left)} /></td>
                    <td style={row}>{left}</td>
                    <td style={{ ...row, textAlign: "center" }}><Tick on={has(right)} /></td>
                    <td style={row}>{right}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={4} style={{ ...row, height: "14mm", verticalAlign: "top" }}>
                    <b>Details:</b> Contact supplier for investigation and root cause and corrective action, preventive
                    action plan for future shipments and target dates
                    {show(record.disposition_details) && (
                      <div style={{ ...val, marginLeft: 0, marginTop: "4px", whiteSpace: "pre-wrap" }}>
                        {show(record.disposition_details)}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Supplier hand-off */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "21.5%" }} />
                <col style={{ width: "9.5%" }} />
                <col style={{ width: "45.5%" }} />
                <col style={{ width: "13.5%" }} />
              </colgroup>
              <tbody>
                <tr>
                  <td style={row}>For the Supplier Information Only</td>
                  <td style={row} />
                  <td style={row}>To the supplier for investigation and statement of corrective action</td>
                  <td style={row} />
                </tr>
                <tr>
                  <td colSpan={4} style={{ ...row, fontWeight: "bold", height: "9mm" }}>
                    To Be Completed By: ________________ (Investigation result and corrective action statement).
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Sign-off */}
            <table style={tblNext}>
              <colgroup>
                <col style={{ width: "19.5%" }} />
                <col style={{ width: "27.5%" }} />
                <col style={{ width: "53%" }} />
              </colgroup>
              <tbody>
                <tr>
                  <td style={{ ...row, height: "10mm" }}>Authorized Person:</td>
                  <td style={{ ...row, ...valCell }}>
                    <SignatureCell name={show(record.authorized_person)} warehouse={scope} maxHeight={26} maxWidth={90} />
                  </td>
                  <td style={row}>Date:</td>
                </tr>
                <tr>
                  <td style={{ ...row, height: "10mm" }}>Received By:</td>
                  <td style={{ ...row, ...valCell }}>
                    <SignatureCell name={show(record.received_by)} warehouse={scope} maxHeight={26} maxWidth={90} />
                  </td>
                  <td style={row}>Date:</td>
                </tr>
              </tbody>
            </table>

            {/* Footer */}
            <div
              style={{
                marginTop: "22mm",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "12px",
                padding: "0 8mm",
              }}
            >
              <span>Prepared By: FST</span>
              <span
                style={{
                  border: "2px solid #5b3f8c",
                  outline: "1px solid #5b3f8c",
                  outlineOffset: "1px",
                  color: "#5b3f8c",
                  fontSize: "9px",
                  fontWeight: "bold",
                  lineHeight: 1.05,
                  padding: "2px 6px",
                  textAlign: "center",
                  letterSpacing: "0.5px",
                }}
              >
                CONTROLLED<br /><span style={{ fontSize: "7px" }}>COPY</span>
              </span>
              <span>Approved By: FSTL</span>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 portrait; margin: 6mm; }
          .print\\:w-full { width: 100% !important; min-width: 0 !important; max-width: 100% !important; margin: 0 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

const tbl: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  tableLayout: "fixed",
};

/** Stacked bands share their border with the band above. */
const tblNext: React.CSSProperties = { ...tbl, marginTop: "-1px" };

const cell: React.CSSProperties = {
  border: "1px solid #000",
  padding: "3px 6px",
  verticalAlign: "middle",
  fontSize: "12px",
};

const row: React.CSSProperties = {
  ...cell,
  fontSize: "12.5px",
  height: "8mm",
  wordBreak: "break-word",
};

const band: React.CSSProperties = {
  ...cell,
  background: "#bfbfbf",
  fontWeight: "bold",
  textAlign: "center",
  fontSize: "12.5px",
  height: "6.5mm",
};

/** Filled-in values: slightly darker blue-black so they read as entries on the form. */
const val: React.CSSProperties = {
  marginLeft: "10px",
  fontWeight: 600,
  color: "#0b2a5b",
};

const valCell: React.CSSProperties = {
  fontWeight: 600,
  color: "#0b2a5b",
};
