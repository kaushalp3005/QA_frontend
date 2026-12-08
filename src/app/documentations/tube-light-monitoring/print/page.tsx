"use client";

import { Fragment, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import DocWarehouseGate from "@/components/documentations/DocWarehouseGate";
import { DOC_FORMS } from "@/config/doc-forms";
import { TUBE_LIGHT_DOC as DOC } from "@/config/tubeLightAreas";
import {
  tlDates,
  tlFmtDate,
  tlGroup,
  tlIsYearly,
  tlMonthLabel,
  tlPeriodTitle,
  tlPeriods,
  tlPrintLabel,
  tlRows,
  tlSignoffAt,
  tlSignoffs,
} from "@/lib/tube-light";

const config = DOC_FORMS["tube-light-monitoring"];
const LIST_PATH = "/documentations/tube-light-monitoring";

/** Sr. No. | Location | Description | Number/Date ahead of the week (or month) columns. */
const FIXED_COLS = 4;

/**
 * Printed Tube light Monitoring Record — CFPLA.C4.F.69, A4 landscape, laid out
 * like the issued docx, with the month's weeks as the columns (the twelve months
 * on a record filed before the weekly check). In Word the controlled header and the Prepare/Approved
 * line are the page header and footer, so they repeat on every sheet; here they
 * sit in the <thead> / <tfoot> of one outer table, which browsers repeat on each
 * printed page the same way.
 */
function TubeLightPrint() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recordId = searchParams.get("id");
  const [record, setRecord] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!recordId) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const res = await docsApi.get("tube-light-monitoring", Number(recordId));
        setRecord(res.data);
      } catch (e) {
        console.error("Failed to load record:", e);
      } finally {
        setLoading(false);
      }
    };
    load();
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
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(LIST_PATH)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {DOC.docNo} · {record ? tlPeriodTitle(record) : "No record"}
          </span>
          {record?.status === "draft" && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
              Draft — not yet submitted
            </span>
          )}
        </div>
        <button
          onClick={() => window.print()}
          disabled={!record}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md disabled:opacity-40"
        >
          <Printer size={15} /> Print
        </button>
      </div>

      {!record ? (
        <div className="text-center text-gray-500 py-20">No record found to print.</div>
      ) : (
        <div
          className="tl-sheet bg-white mx-auto my-6 print:my-0"
          style={{
            width: "297mm",
            maxWidth: "100%",
            fontFamily: "'Calibri', 'Arial', sans-serif",
            color: "#000",
            boxShadow: "0 2px 20px rgba(0,0,0,.15)",
            padding: "8mm",
          }}
        >
          <Sheet record={record} />
        </div>
      )}

      <style>{`
        .tl-sheet thead { display: table-header-group; }
        .tl-sheet tfoot { display: table-footer-group; }
        .tl-sheet tr { break-inside: avoid; page-break-inside: avoid; }
        .tl-tail { break-inside: avoid; page-break-inside: avoid; }
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 8mm; }
          .tl-sheet { width: 100% !important; max-width: 100% !important; margin: 0 !important; box-shadow: none !important; padding: 0 !important; }
        }
      `}</style>
    </div>
  );
}

function DocHeader() {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
      <tbody>
        <tr>
          <td rowSpan={4} style={{ ...tdHead, width: "150px", textAlign: "center" }}>
            <img src="/candor-logo.jpg" alt="Candor" style={{ width: "95px" }} />
          </td>
          <td rowSpan={2} style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "15px" }}>
            CANDOR FOODS PRIVATE LIMITED
          </td>
          <td style={{ ...tdHead, width: "130px" }}>Issue Date:</td>
          <td style={{ ...tdHead, width: "130px" }}>{DOC.issueDate}</td>
        </tr>
        <tr>
          <td style={tdHead}>Issue No:</td>
          <td style={tdHead}>{DOC.issueNo}</td>
        </tr>
        <tr>
          <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>Format: {DOC.title}</td>
          <td style={tdHead}>Revision Date:</td>
          <td style={tdHead}>{DOC.revDate}</td>
        </tr>
        <tr>
          <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center" }}>Document No: {DOC.docNo}</td>
          <td style={tdHead}>Revision No.:</td>
          <td style={tdHead}>{DOC.revNo}</td>
        </tr>
      </tbody>
    </table>
  );
}

function Sheet({ record }: { record: Record<string, any> }) {
  const periods = tlPeriods(record);
  const yearly = tlIsYearly(record);
  const groups = tlGroup(tlRows(record));
  const dates = tlDates(record);
  const signoffs = tlSignoffs(record);
  const ALL_COLS = FIXED_COLS + periods.length;

  return (
    <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
      <colgroup>
        <col style={{ width: "4%" }} />
        <col style={{ width: "10%" }} />
        <col style={{ width: "17%" }} />
        <col style={{ width: "13%" }} />
        {periods.map((p) => (
          <col key={p.key} style={{ width: `${56 / Math.max(periods.length, 1)}%` }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <td colSpan={ALL_COLS} style={{ padding: "0 0 8px", border: "none" }}>
            <DocHeader />
          </td>
        </tr>
        <tr>
          <th rowSpan={2} style={th}>Sr. No.</th>
          <th rowSpan={2} style={th}>Location</th>
          <th rowSpan={2} style={th}>Description</th>
          <th rowSpan={2} style={th}>Number/Date</th>
          <th colSpan={periods.length} style={{ ...th, textAlign: "left", paddingLeft: "8px" }}>
            {yearly ? `Year: ${record.year ?? ""}` : `Month: ${tlMonthLabel(record.month)}`}
          </th>
        </tr>
        <tr>
          {periods.map((p) => (
            <th key={p.key} style={th}>
              {tlPrintLabel(p)}
              {p.range && <div style={{ fontWeight: "normal", fontSize: "9px" }}>{p.range}</div>}
            </th>
          ))}
        </tr>
      </thead>
      <tfoot>
        <tr>
          <td colSpan={ALL_COLS} style={{ border: "none", padding: "10px 0 0", fontSize: "11px", fontWeight: "bold" }}>
            Prepare By: {DOC.preparedBy}
            <span style={{ display: "inline-block", width: "48px" }} />
            Approved By: {DOC.approvedBy}
          </td>
        </tr>
      </tfoot>
      <tbody>
        {groups.map((g, gi) => (
          <Fragment key={g.location || gi}>
            {g.rows.map((r, i) => (
              <tr key={r.id}>
                {i === 0 && (
                  <>
                    <td rowSpan={g.rows.length} style={td}>{gi + 1}</td>
                    <td rowSpan={g.rows.length} style={{ ...td, fontWeight: "bold" }}>{g.location}</td>
                  </>
                )}
                <td style={{ ...td, textAlign: "left", paddingLeft: "4px" }}>{r.description}</td>
                <td style={td}>{r.numbers}</td>
                {periods.map((p) => (
                  <td key={p.key} style={{ ...td, fontSize: "11px", fontWeight: "bold" }}>{r.marks[p.key]}</td>
                ))}
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>

      {/* Sign-off and notes stay together rather than splitting across sheets. */}
      <tbody className="tl-tail">
        {/* The issued yearly sheet has no date row; a weekly sheet shows each week's check date. */}
        {!yearly && (
          <tr>
            <td colSpan={FIXED_COLS} style={{ ...td, textAlign: "left", fontWeight: "bold", paddingLeft: "6px" }}>
              Date
            </td>
            {periods.map((p) => (
              <td key={p.key} style={td}>{tlFmtDate(dates[p.key])}</td>
            ))}
          </tr>
        )}
        {(["checkedBy", "verifiedBy"] as const).map((which) => (
          <tr key={which}>
            <td colSpan={FIXED_COLS} style={{ ...td, textAlign: "left", fontWeight: "bold", paddingLeft: "6px" }}>
              {which === "checkedBy" ? "Checked By" : "Verified By"}
            </td>
            {periods.map((p) => (
              <td key={p.key} style={{ ...td, height: "26px", fontSize: "7px", padding: "1px" }}>
                <SignatureCell name={tlSignoffAt(signoffs, p.key)[which]} warehouse="W202" maxHeight={22} maxWidth={yearly ? 40 : 80} showName={false} />
              </td>
            ))}
          </tr>
        ))}
        <tr>
          <td colSpan={2} style={{ ...td, textAlign: "left", fontWeight: "bold", paddingLeft: "6px" }}>
            Observations/Remarks
          </td>
          <td colSpan={ALL_COLS - 2} style={noteCell}>{record.observations}</td>
        </tr>
        <tr>
          <td colSpan={2} style={{ ...td, textAlign: "left", fontWeight: "bold", paddingLeft: "6px" }}>
            Corrective/Preventive Actions
          </td>
          <td colSpan={ALL_COLS - 2} style={noteCell}>{record.corrective_action}</td>
        </tr>
      </tbody>
    </table>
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
  padding: "4px 2px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "10px",
  verticalAlign: "middle",
  background: "#fff",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "2px 3px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "9px",
  lineHeight: 1.2,
  height: "17px",
  overflowWrap: "anywhere",
};

const noteCell: React.CSSProperties = {
  ...td,
  textAlign: "left",
  verticalAlign: "top",
  padding: "4px 6px",
  height: "48px",
  whiteSpace: "pre-wrap",
};

export default function Page() {
  return (
    <DocWarehouseGate warehouses={config.warehouses} label={config.label} bare>
      <Suspense fallback={null}>
        <TubeLightPrint />
      </Suspense>
    </DocWarehouseGate>
  );
}
