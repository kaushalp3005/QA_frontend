"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import type { WarehouseScope } from "@/lib/signatures";

/**
 * Printed New Equipment Clearance Checklist (Commissioning Record) —
 * CFPLA.C4.F.51, reproduced from "51) CFPLA.C4.F.51 New Equipment Clearance
 * Checklist (Commissioning  Record) .docx" (A4 landscape): equipment details,
 * the five Yes / No / Action Required sections, then the QA / Maintenance /
 * Remark sign-off.
 *
 * The questions print in the format's own wording. The form stores answers
 * under its shorter wording (`checks[<form text>]`), one form item per format
 * item in the same order, so each printed row looks its answer up by that key.
 */

const FORM_TYPE = "new-equipment-clearance";

/**
 * Controlled header block and footer, exactly as written in each plant's
 * format file. A185: "55) CFPLB.C4.F.55 New Equipment Clearance Checklist
 * (Commissioning  Record) .docx".
 */
const DOC_META = {
  W202: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "New Equipment Clearance Checklist",
    docNo: "CFPLA.C4.F.51",
    rows: [
      ["Issue Date:", "15/01/2023"],
      ["Issue No:", "02"],
      ["Revision Date:", "02/01/2025"],
      ["Revision No:", "01"],
    ],
    footer: ["Prepared By:FST", "Approved By:FSTL"],
  },
  A185: {
    company: "CANDOR FOODS PRIVATE LIMITED",
    format: "New Equipment Clearance Checklist",
    docNo: "CFPLB.C4.F.55",
    rows: [
      ["Issue Date:", "15/01/2023"],
      ["Issue No:", "02"],
      ["Revision Date:", "02/01/2025"],
      ["Revision No:", "01"],
    ],
    footer: ["Prepared By: FST", "Approved By: FSTL"],
  },
} as const;

/** Equipment-details column widths from each format's table grid. */
const DETAIL_COLS = {
  W202: ["24%", "41%", "35%"],
  A185: ["24.2%", "40.7%", "35.1%"], // grid 3690 / 6195 / 5355
} as const;

type DocMeta = (typeof DOC_META)[keyof typeof DOC_META];
const metaFor = (warehouse?: string): DocMeta =>
  (warehouse && (DOC_META as Record<string, DocMeta>)[warehouse]) || DOC_META.W202;

/** Equipment details: format label → key in the record's `meta` object. */
const DETAIL_ROWS: { label: string; key: string; side?: { label: string; key: string } }[] = [
  { label: "Name of Equipment:", key: "Name of Equipment", side: { label: "Commissioning Date:", key: "Commissioning Date" } },
  { label: "Manufacturer:", key: "Manufacturer", side: { label: "Commissioning Time:", key: "Commissioning Time" } },
  { label: "Supplier (Contact Information):", key: "Supplier (Contact)" },
  { label: "Model & Serial Number:", key: "Model & Serial Number" },
  { label: "Location and Function of Equipment:", key: "Location and Function" },
];

interface CheckItem {
  /** Text as printed on the format (lines split where the format breaks them). */
  text: string[];
  /** Key the form saves the answer under; null for the format's spare blank row. */
  key: string | null;
  /** Wording on the A185 format (CFPLB.C4.F.55), where it differs from W202. */
  textA185?: string[];
}

interface CheckSection {
  title: string;
  yes: string;
  no: string;
  items: CheckItem[];
}

const SECTIONS: CheckSection[] = [
  {
    title: "Food Safety",
    yes: "Yes",
    no: "No",
    items: [
      {
        text: ["Meets production needs:", "Adequate capacity", "Dust control", "Cleanout Capabilities: Easy to clean/deep clean", "Easy to use"],
        key: "Meets production needs (capacity, dust control)",
      },
      { text: ["Accessible to clean and maintain"], key: "Accessible to clean and maintain" },
      { text: ["Prevents contamination of commodity during operations (i.e. lubricants/hydraulic fluid are food grade)"], key: "Prevents contamination during operations" },
      { text: ["Preventative Maintenance (PM) Program available."], key: "Preventative Maintenance Program available" },
      { text: ["Is it covered under the HACCP plan?"], textA185: ["Is it covered under HACCP plan?"], key: "Covered under HACCP plan?" },
      { text: ["Is there a pest risk?"], key: "Pest risk?" },
      { text: ["Will product changeover cause a problem?"], textA185: ["Will product changeover cause problem?"], key: "Product changeover cause problem?" },
      { text: ["Does it contain glass or plastic?"], key: "Contains glass or plastic?" },
      { text: ["Is the equipment made from suitable material?(SS 304,Food Compatible)"], key: "Equipment made from suitable material (SS 304)?" },
      { text: ["Are cleaning points safe to reach?"], key: "Cleaning points safe to reach?" },
      { text: ["Is it easy to take swab samples?"], key: "Easy to take swab samples?" },
      { text: [""], key: null },
    ],
  },
  {
    title: "Machinery Guarding/Engineering",
    yes: "YES",
    no: "NO",
    items: [
      { text: ["What critical parts are required?"], key: "Critical parts identified?" },
      { text: ["Are spare parts easily available?"], key: "Spare parts easily available?" },
      { text: ["Are all pulleys and belts, chains, sprockets, and other power transmission sources guarded?"], key: "Pulleys/belts/chains properly guarded?" },
      { text: ["Are operations that have rotating parts, pinch points, nip points, etc., guarded?"], key: "Rotating parts/pinch points guarded?" },
      { text: ["If the machine is designed for a fixed location, is it securely anchored?"], key: "Machine secured if fixed location?" },
      {
        text: ["Are commonly used parts and hardware in stock so people are not encouraged to improvise, at the risk of doing an unsafe repair, or to postpone a repair job?"],
        key: "Commonly used parts in stock?",
      },
    ],
  },
  {
    title: "Equipment Shutdown",
    yes: "YES",
    no: "NO",
    items: [
      { text: ["Is there a single, lockable, clearly marked electrical power disconnect?"], key: "Single lockable electrical power disconnect?" },
      { text: ["Are isolation valves for air, steam, and other utilities accessible and marked?"], key: "Isolation valves for air/steam available?" },
      { text: ["Is there an adequate number of properly located manual reset emergency stops?"], key: "Adequate manual reset emergency stops?" },
      {
        text: ["If equipment has pneumatic or hydraulic cylinders or motors, does the fluid power circuit have solenoid block and bleed valves - interlocked to the emergency stop circuit? Also a pressure gauge to verify that pressure is vented?"],
        key: "Pneumatic/hydraulic cylinders safe?",
      },
      { text: ["Will it cause an environmental problem?"], key: "Environmental problem risk?" },
      {
        text: ["Have employees who will perform repair, maintenance, and servicing operations been trained in the equipment-specific lockout/tag out or chemical handling procedures before they have to perform these operations?"],
        key: "Employees trained for maintenance?",
      },
      { text: ["Have the equipment-specific procedures been put in writing and are they easily accessible?"], key: "Equipment-specific procedures documented?" },
    ],
  },
  {
    title: "Walking Surfaces",
    yes: "YES",
    no: "NO",
    items: [
      { text: ["Are the floors and aisles clear of any slippery areas or other tripping hazards?"], key: "Floors/aisles clear of slippery areas?" },
      { text: ["Are changes in floor elevations clearly identified by color coding, if necessary?"], key: "Floor elevation changes clearly identified?" },
      { text: ["Does equipment produce discharges onto the floor that are not adequately contained or directed to other drains?"], key: "Equipment produces floor discharges?" },
      { text: ["Should non-slip surface coatings be applied around the equipment?"], key: "Non-slip coatings needed?" },
      { text: ["Has all construction debris, packing material, and set-up equipment been removed from working areas?"], key: "Construction debris cleared?" },
    ],
  },
  {
    title: "Electrical",
    yes: "YES",
    no: "NO",
    items: [
      { text: ["Is all conduit, cable, and wire properly attached to all supports and tightly connected to junction and outlet boxes?"], key: "All conduit/cable properly attached?" },
    ],
  },
];

/** "2026-07-04" → "04/07/2026"; anything else prints as stored. */
function fmtDate(v: any) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

export default function NewEquipmentClearancePrintPage() {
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
  const detailCols = isA185 ? DETAIL_COLS.A185 : DETAIL_COLS.W202;
  const details: Record<string, any> = record?.meta && typeof record.meta === "object" ? record.meta : {};
  const checks: Record<string, any> = record?.checks && typeof record.checks === "object" ? record.checks : {};

  const detailValue = (key: string) => {
    const v = details[key];
    if (key === "Commissioning Date") return fmtDate(v ?? record?.commissioning_date);
    return show(v);
  };

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/new-equipment-clearance")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${show(details["Name of Equipment"]) || "New Equipment Clearance"} · ${record.warehouse || ""}` : "No record"}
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
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>{meta.format}</td>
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

          {/* Equipment details */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", tableLayout: "fixed", marginTop: "12px" }}>
            <colgroup>
              {detailCols.map((w, i) => <col key={i} style={{ width: w }} />)}
            </colgroup>
            <tbody>
              {DETAIL_ROWS.map((r) => (
                <tr key={r.key}>
                  <td style={{ ...td, fontWeight: "bold" }}>{r.label}</td>
                  <td style={td}>{detailValue(r.key)}</td>
                  <td style={td}>
                    {r.side && (
                      <>
                        <b>{r.side.label}</b> {detailValue(r.side.key)}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Checklist */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", tableLayout: "fixed", marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "54%" }} />
              <col style={{ width: "7%" }} />
              <col style={{ width: "7%" }} />
              <col style={{ width: "32%" }} />
            </colgroup>
            <tbody>
              {SECTIONS.map((sec) => (
                <Fragment key={sec.title}>
                  <tr>
                    <td style={{ ...td, fontWeight: "bold" }}>{sec.title}</td>
                    <td style={{ ...td, ...center, fontWeight: "bold" }}>{sec.yes}</td>
                    <td style={{ ...td, ...center, fontWeight: "bold" }}>{sec.no}</td>
                    <td style={{ ...td, ...center, fontWeight: "bold" }}>Action Required</td>
                  </tr>
                  {sec.items.map((item, i) => {
                    const ans = item.key ? checks[item.key] : null;
                    const yn = ans?.yn;
                    return (
                      <tr key={`${sec.title}-${i}`}>
                        <td style={td}>
                          {((isA185 && item.textA185) || item.text).map((line, li) => (
                            <Fragment key={li}>
                              {li > 0 && <br />}
                              {line}
                            </Fragment>
                          ))}
                        </td>
                        <td style={{ ...td, ...center, fontWeight: "bold" }}>{yn === "Yes" ? "✓" : ""}</td>
                        <td style={{ ...td, ...center, fontWeight: "bold" }}>{yn === "No" ? "✓" : ""}</td>
                        <td style={td}>{show(ans?.action)}</td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>

          {/* Sign-off */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", tableLayout: "fixed", marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "20%" }} />
              <col style={{ width: "80%" }} />
            </colgroup>
            <tbody>
              <tr>
                <td style={{ ...td, fontWeight: "bold", height: "34px" }}>Quality Assurance</td>
                <td style={td}>
                  <SignatureCell name={record.qa_sign} warehouse={warehouse} maxHeight={26} maxWidth={110} />
                </td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold", height: "34px" }}>Maintenance In charge</td>
                <td style={td}>
                  <SignatureCell name={record.maint_sign} warehouse={warehouse} maxHeight={26} maxWidth={110} />
                </td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold", height: "34px" }}>Remark</td>
                <td style={{ ...td, whiteSpace: "pre-wrap" }}>{show(record.remark)}</td>
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div style={{ marginTop: "18px", display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold" }}>
            <span>{meta.footer[0]}</span>
            <span>{meta.footer[1]}</span>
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
  padding: "4px 6px",
  textAlign: "left",
  verticalAlign: "middle",
  fontSize: "11px",
  height: "22px",
};

const center: React.CSSProperties = { textAlign: "center" };
