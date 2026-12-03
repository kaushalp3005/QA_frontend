"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";

/*
 * Printed Outgoing Vehicle Inspection Record, portrait — CFPLA.C5.F.46 (W202)
 * or CFPLB.C4.F.22 (A185), chosen by the record's own `warehouse`.
 *
 * Reproduces the paper: header block, the "Parameters / Information" table, the
 * "Parameters Evaluated / Observations" table, then the Remarks line and the
 * "Checked By / Verified By Manager QA/QC" line. The form stores no remarks or
 * sign-off names, so those lines print blank for hand signing.
 *
 * A185 differs: company name spans two header rows and the next rows read
 * "Format: …" / "Document No: …"; the info table is "Parameter / Information" with
 * its own rows (no quantity row; adds Loading time and Vehicle type); the evaluated
 * table is "PARAMETER EVALUATED / REMARKS", starts with Driver's license and has no
 * Vehicle Temperature row; the foot reads "Remarks:", "Checked By: / Verified By:"
 * and "Prepared By: FST / Approved By: FSTL".
 */

const FORM_TYPE = "outgoing-vehicle-inspection";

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
    docName: "Outgoing Vehicle Inspection Record",
    docNo: "CFPLA.C5.F.46",
    issueDate: "01/11/2017",
    issueNo: "04",
    revisionDate: "01/10/2025",
    revisionNo: "03",
  },
  A185: {
    docName: "Outgoing Vehicle Inspection Record",
    docNo: "CFPLB.C4.F.22",
    issueDate: "04/08/2021",
    issueNo: "03",
    revisionDate: "02/01/2025",
    revisionNo: "02",
  },
};
const metaFor = (warehouse?: string): DocMeta => DOC_META[warehouse || ""] || DOC_META.W202;

/** Same key derivation the form (VehicleInspectionForm) uses when saving. */
const labelToKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Rows in format order; `formLabel` is the form's label, whose snake_case is the stored key. */
const INFO_ROWS: { label: string; formLabel: string; date?: boolean }[] = [
  { label: "Dispatch Date", formLabel: "Dispatch Date", date: true },
  { label: "Customer Name", formLabel: "Customer Name" },
  { label: "SKU/Product Name", formLabel: "SKU/Product Name" },
  { label: "Material (in Kgs Or Units ) to be dispatch", formLabel: "Material (Kgs/Units) to Dispatch" },
  { label: "Time of  vehicle outgoing", formLabel: "Time of Vehicle Outgoing" },
  { label: "Transporter’s Name", formLabel: "Transporter's Name" },
  { label: "Transporter FSSAI License Number", formLabel: "Transporter FSSAI License Number" },
  { label: "Vehicle number", formLabel: "Vehicle Number" },
  { label: "Driver’s name and number", formLabel: "Driver's Name and Number" },
  { label: "Driver’s license (Yes/No)", formLabel: "Driver's License (Yes/No)" },
  { label: "Location (Dispatch to)", formLabel: "Location (Dispatch to)" },
];

const PARAM_ROWS: { label: string; formLabel: string }[] = [
  { label: "Security Lock", formLabel: "Security Lock" },
  { label: "Type of carrier (Full covered / Open roof)", formLabel: "Type of carrier (Full covered / Open roof)" },
  { label: "Mode of covering products (in case of open roof )", formLabel: "Mode of covering products (in case of open roof)" },
  { label: "Integrity of cover/ container", formLabel: "Integrity of cover/container" },
  { label: "Overall hygiene in the interior & exterior (Cleaning)", formLabel: "Overall hygiene in the interior & exterior" },
  { label: "Any sharp edges/ points in the interior of vehicle", formLabel: "Any sharp edges/points in the interior" },
  { label: "Any pest detected", formLabel: "Any pest detected" },
  { label: "Any Grease / Oil Detected", formLabel: "Any Grease/Oil Detected" },
  { label: "Any other material than food", formLabel: "Any other material than food" },
  { label: "Any off odor (Yes/No)", formLabel: "Any off odor (Yes/No)" },
  { label: "Vehicle Temperature (Cold/Ambient)", formLabel: "Vehicle Temperature (Cold/Ambient)" },
];

/**
 * A185 (CFPLB.C4.F.22) rows in that format's order, reusing the form's labels.
 * `formLabel: null` = the form has no such field, so the cell prints blank.
 * `fromInfo` = the form keeps this value in `info` though A185 lists it as evaluated.
 */
const INFO_ROWS_A185: { label: string; formLabel: string | null; date?: boolean }[] = [
  { label: "Customer Name", formLabel: "Customer Name" },
  { label: "SKU Name", formLabel: "SKU/Product Name" },
  { label: "Date of vehicle outgoing", formLabel: "Dispatch Date", date: true },
  { label: "Loading time", formLabel: null },
  { label: "Transporter’s Name", formLabel: "Transporter's Name" },
  { label: "Transporter FSSAI License Number", formLabel: "Transporter FSSAI License Number" },
  // The form has no vehicle type; the vehicle number fills this cell.
  { label: "Vehicle type & Vehicle number", formLabel: "Vehicle Number" },
  { label: "Location (dispatch to)", formLabel: "Location (Dispatch to)" },
  { label: "Driver’s name and number", formLabel: "Driver's Name and Number" },
];

const PARAM_ROWS_A185: { label: string; formLabel: string; fromInfo?: boolean }[] = [
  { label: "Driver’s license (Yes/No)", formLabel: "Driver's License (Yes/No)", fromInfo: true },
  ...PARAM_ROWS.filter((r) => r.formLabel !== "Vehicle Temperature (Cold/Ambient)").map((r) => ({
    ...r,
    label: r.label.replace("(in case of open roof )", "(in case of open roof)").replace(" (Cleaning)", ""),
  })),
];

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-11-05" → "05/11/2026"; anything else passes through. */
function fmtDate(v?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : show(v);
}

const pick = (bag: any, formLabel: string) => show(bag?.[labelToKey(formLabel)] ?? bag?.[formLabel]);

export default function OutgoingVehicleInspectionPrintPage() {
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
  const info = record?.info || {};
  const params = record?.params || {};
  const dispatchDate = fmtDate(pick(info, INFO_ROWS[0].formLabel));

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/outgoing-vehicle-inspection")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${dispatchDate || "—"} · ${record.warehouse || ""}` : "No record"}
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
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>{meta.docName}</td>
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
              {(isA185 ? INFO_ROWS_A185 : INFO_ROWS).map((r) => {
                const v = r.formLabel ? pick(info, r.formLabel) : "";
                return (
                  <tr key={r.label}>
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
              {(isA185 ? PARAM_ROWS_A185 : PARAM_ROWS).map((r) => (
                <tr key={r.formLabel}>
                  <td style={td}>{r.label}</td>
                  <td style={td}>{pick("fromInfo" in r && r.fromInfo ? info : params, r.formLabel)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Remarks — not captured by the form, left for hand entry */}
          <div style={{ marginTop: "18px", fontSize: "12px", fontWeight: "bold" }}>
            {isA185 ? "Remarks:" : "Remarks :"}{" "}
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
            <span>{isA185 ? "Checked By:" : "Checked By :"}</span>
            <span>{isA185 ? "Verified By:" : "Verified By Manager QA/QC:"}</span>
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
