"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";

/*
 * Printed Incoming Vehicle Inspection Record, portrait — CFPLA.C3.F.45 (W202)
 * or CFPLB.C4.F.23 (A185), chosen by the record's own `warehouse`.
 *
 * Reproduces the paper: header block, the "Parameters / Information" table, the
 * "Parameters Evaluated / Observations" table, then the Remark line and the
 * "Checked By QC Sign / Verified By QA/QC Manager" line. The form stores no
 * remark or sign-off names, so those lines print blank for hand signing.
 *
 * A185 differs: company name spans two header rows and the next rows read
 * "Format: …" / "Document No: …"; the info table is "Parameter / Information" in
 * its own row order (SKU Name, Date of vehicle incoming, Vehicle type & Vehicle
 * number); the evaluated table is "PARAMETER EVALUATED / REMARKS" without the
 * Vehicle Temperature row; the foot reads "Remarks:", "Checked By: / Verified By:"
 * and "Prepared By: FST / Approved By: FSTL".
 */

const FORM_TYPE = "vehicle-inspection";

interface DocMeta {
  docName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
}

/** Controlled-document header, per plant. */
const DOC_META: Record<string, DocMeta> = {
  W202: {
    docName: "Incoming Vehicle Inspection Record",
    docNo: "CFPLA.C3.F.45",
    issueDate: "01/11/2017",
    issueNo: "04",
    revisionDate: "05/10/2023",
    revisionNo: "03",
  },
  A185: {
    docName: "Incoming Vehicle Inspection Record",
    docNo: "CFPLB.C4.F.23",
    issueDate: "04/08/2021",
    issueNo: "03",
    revisionDate: "02/01/2025",
    revisionNo: "02",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/**
 * Rows in format order. `key` is the label the form stores the value under;
 * `alt` is the snake_case key older (V2 form) records used.
 */
const INFO_ROWS: InfoRow[] = [
  { label: "Date of vehicle inward", key: "Date of Vehicle Inward", alt: "date_of_vehicle_inward", date: true },
  { label: "Vendor Name", key: "Vendor Name", alt: "vendor_name" },
  { label: "Commodity Name", key: "Commodity Name", alt: "commodity_name" },
  { label: "Transporter’s Name", key: "Transporter's Name", alt: "transporter_s_name" },
  { label: "Transporter FSSAI License Number", key: "Transporter FSSAI License Number", alt: "transporter_fssai_license_number" },
  { label: "Vehicle number", key: "Vehicle Number", alt: "vehicle_number" },
  { label: "Location (received from)", key: "Location (received from)", alt: "location_received_from" },
  { label: "Driver’s name and number", key: "Driver's Name and Number", alt: "driver_s_name_and_number" },
  { label: "Unloading time", key: "Unloading Time", alt: "unloading_time" },
];

const PARAM_ROWS: { label: string; key: string; alt: string }[] = [
  { label: "Driver’s license (Yes/No)", key: "Driver's license (Yes/No)", alt: "driver_s_license_yes_no" },
  { label: "Security Lock", key: "Security Lock", alt: "security_lock" },
  { label: "Type of carrier (Full covered / Open roof)", key: "Type of carrier (Full covered / Open roof)", alt: "type_of_carrier_full_covered_open_roof" },
  { label: "Mode of covering products (in case of open roof)", key: "Mode of covering products (in case of open roof)", alt: "mode_of_covering_products_in_case_of_open_roof" },
  { label: "Integrity of cover/ container", key: "Integrity of cover/container", alt: "integrity_of_cover_container" },
  { label: "Overall hygiene in the interior & exterior", key: "Overall hygiene in the interior & exterior", alt: "overall_hygiene_in_the_interior_exterior" },
  { label: "Any sharp edges/ points in the interior of vehicle", key: "Any sharp edges/points in the interior", alt: "any_sharp_edges_points_in_the_interior" },
  { label: "Any pest detected", key: "Any pest detected", alt: "any_pest_detected" },
  { label: "Any Grease / Oil Detected", key: "Any Grease/Oil Detected", alt: "any_grease_oil_detected" },
  { label: "Any other material than food", key: "Any other material than food", alt: "any_other_material_than_food" },
  { label: "Any off odor (Yes/No)", key: "Any off odor (Yes/No)", alt: "any_off_odor_yes_no" },
  { label: "Vehicle Temperature (Cold/Ambient)", key: "Vehicle Temperature (Cold/Ambient)", alt: "vehicle_temperature_cold_ambient" },
];

type InfoRow = { label: string; key: string; alt: string; date?: boolean };
const infoRow = (key: string) => INFO_ROWS.find((r) => r.key === key)!;

/**
 * A185 (CFPLB.C4.F.23) rows in that format's order, reusing the W202 storage keys.
 * The form has no SKU field, so "SKU Name" shows the Commodity Name, and no vehicle
 * type, so "Vehicle type & Vehicle number" shows the vehicle number only.
 */
const INFO_ROWS_A185: InfoRow[] = [
  { ...infoRow("Vendor Name"), label: "Vendor Name" },
  { ...infoRow("Commodity Name"), label: "SKU Name" },
  { ...infoRow("Date of Vehicle Inward"), label: "Date of vehicle incoming" },
  { ...infoRow("Unloading Time"), label: "Unloading time" },
  { ...infoRow("Transporter's Name"), label: "Transporter’s Name" },
  { ...infoRow("Transporter FSSAI License Number"), label: "Transporter FSSAI License Number" },
  { ...infoRow("Vehicle Number"), label: "Vehicle type & Vehicle number" },
  { ...infoRow("Location (received from)"), label: "Location (received from)" },
  { ...infoRow("Driver's Name and Number"), label: "Driver’s name and number" },
];

/** A185 evaluated rows: same as W202 minus Vehicle Temperature. */
const PARAM_ROWS_A185 = PARAM_ROWS.filter((r) => r.key !== "Vehicle Temperature (Cold/Ambient)");

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-11-05" → "05/11/2026"; anything else passes through. */
function fmtDate(v?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : show(v);
}

const pick = (bag: any, key: string, alt: string) => show(bag?.[key] ?? bag?.[alt]);

export default function IncomingVehicleInspectionPrintPage() {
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
  const isA185 = record?.warehouse === "A185";
  const infoRows = isA185 ? INFO_ROWS_A185 : INFO_ROWS;
  const paramRows = isA185 ? PARAM_ROWS_A185 : PARAM_ROWS;
  const info = record?.info || {};
  const params = record?.params || {};
  const inwardDate = fmtDate(pick(info, INFO_ROWS[0].key, INFO_ROWS[0].alt) || record?.inspection_date);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/vehicle-inspection")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${inwardDate || "—"} · ${record.warehouse || ""}` : "No record"}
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
            padding: "12mm",
          }}
        >
          {/* Controlled-document header */}
          {isA185 ? (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "120px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "90px" }} />
                </td>
                <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "13px" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={{ ...tdHead, width: "95px" }}>Issue Date:</td>
                <td style={{ ...tdHead, width: "80px" }}>{meta.issueDate}</td>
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
          ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...tdHead, width: "120px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "90px" }} />
                </td>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "13px" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={{ ...tdHead, width: "95px" }}>Issue Date:</td>
                <td style={{ ...tdHead, width: "80px" }}>{meta.issueDate}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>Format</td>
                <td style={tdHead}>Issue No.:</td>
                <td style={tdHead}>{meta.issueNo}</td>
              </tr>
              <tr>
                <td style={tdHead}><b>Doc. Name:</b> {meta.docName}</td>
                <td style={tdHead}>Revision Date:</td>
                <td style={tdHead}>{meta.revisionDate}</td>
              </tr>
              <tr>
                <td style={tdHead}><b>Document No.:</b> {meta.docNo}</td>
                <td style={tdHead}>Revision No.:</td>
                <td style={tdHead}>{meta.revisionNo}</td>
              </tr>
            </tbody>
          </table>
          )}

          {/* Parameters / Information */}
          <table style={{ ...table, marginTop: "14px" }}>
            <colgroup>
              <col style={{ width: "50%" }} />
              <col style={{ width: "50%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>{isA185 ? "Parameter" : "Parameters"}</th>
                <th style={th}>Information</th>
              </tr>
            </thead>
            <tbody>
              {infoRows.map((r) => {
                const v = pick(info, r.key, r.alt);
                return (
                  <tr key={r.key}>
                    <td style={td}>{r.label}</td>
                    <td style={td}>{r.date ? fmtDate(v) : v}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Parameters Evaluated / Observations */}
          <table style={{ ...table, marginTop: "14px" }}>
            <colgroup>
              <col style={{ width: "50%" }} />
              <col style={{ width: "50%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>{isA185 ? "PARAMETER EVALUATED" : "Parameters Evaluated"}</th>
                <th style={th}>{isA185 ? "REMARKS" : "Observations"}</th>
              </tr>
            </thead>
            <tbody>
              {paramRows.map((r) => (
                <tr key={r.key}>
                  <td style={td}>{r.label}</td>
                  <td style={td}>{pick(params, r.key, r.alt)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Remark — not captured by the form, left for hand entry */}
          <div style={{ marginTop: "18px", fontSize: "12px", fontWeight: "bold" }}>
            {isA185 ? "Remarks:" : "Remark:"}{" "}
            <span style={{ display: "inline-block", width: "80%", borderBottom: "1px solid #000" }}>&nbsp;</span>
          </div>
          <div style={{ marginTop: "14px", borderBottom: "1px solid #000", height: "14px" }} />

          {/* Sign-off line */}
          <div
            style={{
              marginTop: "40px",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "12px",
              fontWeight: "bold",
            }}
          >
            <span>{isA185 ? "Checked By:" : "Checked By QC Sign:"}</span>
            <span>{isA185 ? "Verified By:" : "Verified By QA/QC Manager:"}</span>
          </div>

          {/* A185 controlled-document footer */}
          {isA185 && (
            <div
              style={{
                marginTop: "40px",
                display: "flex",
                justifyContent: "space-between",
                fontSize: "11px",
                fontWeight: "bold",
              }}
            >
              <span>Prepared By: FST</span>
              <span>Approved By: FSTL</span>
            </div>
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

const table: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  tableLayout: "fixed",
};

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 6px",
  verticalAlign: "middle",
  fontSize: "11px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 8px",
  textAlign: "left",
  fontWeight: "bold",
  fontSize: "12px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 8px",
  textAlign: "left",
  verticalAlign: "middle",
  fontSize: "12px",
  height: "26px",
  wordBreak: "break-word",
};
