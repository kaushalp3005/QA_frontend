"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";

/**
 * Printed Eye Wash Bottle Refilling Record — CFPLA.C7.F.27, reproduced from
 * "27) CFPLA.C7.F.27 Eye wash bottle refilling record NEW.docx" (A4 landscape):
 * a DATE/PARAMETERS row over days 1–31, four Month / Done By / Verified By
 * blocks (one per quarter), then three ruled OBSERVATIONS and three CORRECTIVE
 * ACTION lines.
 *
 * The form keeps one Done By and one Verified By per quarter, not one per day,
 * so those names print in the row's label cell and the per-day cells stay blank.
 *
 * A185 records print CFPLB.C7.F.14 instead, chosen by the record's own
 * `warehouse`. Same grid; it differs in the header values (its fourth header
 * row is a proper "Revision NO:" row) and in having no spacer row between the
 * last Month block and OBSERVATIONS.
 */

const FORM_TYPE = "eyewash-refill";

/**
 * Controlled header block, exactly as written in each plant's format file. The
 * W202 paper's fourth row carries "01" and "1:01" with no "Revision No:" label;
 * it is printed as-is.
 */
const DOC_META = {
  W202: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "Eye wash bottle refilling record",
    docNo: "CFPLA.C7.F.27",
    rows: [
      ["Issue Date:", "04/08/2021"],
      ["Issue No:", "02"],
      ["Revision Date:", "01/10/2025"],
      ["01", "1:01"],
    ],
  },
  A185: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "Eye wash bottle refilling record",
    docNo: "CFPLB.C7.F.14",
    rows: [
      ["Issue Date:", "10/02/2021"],
      ["Issue No:", "03"],
      ["Revision Date:", "02/02/2026"],
      ["Revision NO:", "01"],
    ],
  },
} as const;

type DocMeta = { company: string; format: string; docNo: string; rows: readonly (readonly [string, string])[] };
const metaFor = (warehouse?: string): DocMeta => (warehouse === "A185" ? DOC_META.A185 : DOC_META.W202);

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
/** The paper prints four Month / Done By / Verified By blocks. */
const MIN_QUARTERS = 4;
/** Ruled lines under OBSERVATIONS and under CORRECTIVE ACTION. */
const NOTE_LINES = 3;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-07" → "July 2026". */
function fmtMonth(m?: string) {
  if (!m) return "";
  const parts = String(m).split("-");
  if (parts.length < 2) return String(m);
  const name = MONTHS[Number(parts[1]) - 1];
  return name ? `${name} ${parts[0]}` : String(m);
}

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

export default function EyeWashRefillPrintPage() {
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
  const warehouse = record?.warehouse as WarehouseScope | undefined;
  const isA185 = record?.warehouse === "A185";
  const meta = metaFor(record?.warehouse);

  const saved: any[] = Array.isArray(record?.quarters) ? record!.quarters : [];
  const quarters = Array.from({ length: Math.max(MIN_QUARTERS, saved.length) }, (_, i) => saved[i] || {});

  const noteLines = (text: any) => {
    const lines = show(text).split("\n");
    return Array.from({ length: Math.max(NOTE_LINES, lines.length) }, (_, i) => lines[i] || "");
  };
  const observations = noteLines(record?.observations);
  const corrective = noteLines(record?.corrective);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/eyewash-refill")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `Eye Wash Bottle Refilling · ${record.warehouse || ""}` : "No record"}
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
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>{meta.company}</td>
                <td style={{ ...tdHead, width: "115px" }}>{meta.rows[0][0]}</td>
                <td style={{ ...tdHead, width: "115px" }}>{meta.rows[0][1]}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center" }}>
                  <b>Format:</b> {meta.format}
                </td>
                <td style={tdHead}>{meta.rows[1][0]}</td>
                <td style={tdHead}>{meta.rows[1][1]}</td>
              </tr>
              <tr>
                <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>
                  Document No: {meta.docNo}
                </td>
                <td style={tdHead}>{meta.rows[2][0]}</td>
                <td style={tdHead}>{meta.rows[2][1]}</td>
              </tr>
              <tr>
                <td style={tdHead}>{meta.rows[3][0]}</td>
                <td style={tdHead}>{meta.rows[3][1]}</td>
              </tr>
            </tbody>
          </table>

          {/* Day grid */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px", tableLayout: "fixed", marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "150px" }} />
              {DAYS.map((d) => <col key={d} />)}
            </colgroup>
            <tbody>
              <tr>
                <td style={{ ...td, ...labelCell, fontWeight: "bold" }}>DATE</td>
                {DAYS.map((d) => (
                  <td key={d} rowSpan={2} style={{ ...td, fontWeight: "bold" }}>{d}</td>
                ))}
              </tr>
              <tr>
                <td style={{ ...td, ...labelCell, fontWeight: "bold" }}>PARAMETERS</td>
              </tr>

              {quarters.map((q, qi) => {
                const grid = q?.grid && typeof q.grid === "object" ? q.grid : {};
                return (
                  <Fragment key={qi}>
                    <tr>
                      <td style={{ ...td, ...labelCell }}>
                        Month: <b>{fmtMonth(q?.month)}</b>
                      </td>
                      {DAYS.map((d) => (
                        <td key={d} style={{ ...td, fontWeight: "bold", fontSize: "11px" }}>
                          {show(grid[d] ?? grid[String(d)])}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ ...td, ...labelCell }}>
                        Done By:{" "}
                        <SignatureCell name={q?.done_by} warehouse={warehouse} maxHeight={18} maxWidth={70} showName={false} />
                      </td>
                      {DAYS.map((d) => <td key={d} style={td} />)}
                    </tr>
                    <tr>
                      <td style={{ ...td, ...labelCell }}>
                        Verified By:{" "}
                        <SignatureCell name={q?.verified_by} warehouse={warehouse} maxHeight={18} maxWidth={70} showName={false} />
                      </td>
                      {DAYS.map((d) => <td key={d} style={td} />)}
                    </tr>
                    {/* The A185 paper has no spacer after the last Month block. */}
                    {!(isA185 && qi === quarters.length - 1) && (
                      <tr>
                        <td colSpan={DAYS.length + 1} style={{ ...td, height: "10px", padding: 0 }} />
                      </tr>
                    )}
                  </Fragment>
                );
              })}

              {([["OBSERVATIONS", observations], ["CORRECTIVE ACTION", corrective]] as [string, string[]][]).map(([label, lines]) =>
                lines.map((line, i) => (
                  <tr key={`${label}-${i}`}>
                    {i === 0 && (
                      <td rowSpan={lines.length} style={{ ...td, ...labelCell, fontWeight: "bold", verticalAlign: "top", paddingTop: "4px" }}>
                        {label}
                      </td>
                    )}
                    <td colSpan={DAYS.length} style={{ ...td, textAlign: "left", paddingLeft: "8px", height: "22px" }}>
                      {line}
                    </td>
                  </tr>
                )),
              )}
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

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 1px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "10px",
  height: "22px",
};

const labelCell: React.CSSProperties = {
  textAlign: "left",
  paddingLeft: "6px",
  whiteSpace: "nowrap",
  overflow: "hidden",
};
