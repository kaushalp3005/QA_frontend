"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";

/**
 * Printed Food Safety Meeting minutes — CFPLA.C.F.09, reproduced from the
 * paper: landscape; the "Food Safety Meeting Minutes" block (Date / Time From /
 * Time To, Venue, eleven-line Attendees list), then the Sr. No / Topic / Type /
 * Responsible table where each topic is followed by a row holding its
 * discussion points, closing with Date of Next Meeting and Meeting Adjourned At.
 *
 * The format's sub-row under each topic lists the areas to cover (FOOD SAFETY:,
 * HACCP & RISK ASSESSMENT …). Those are part of the paper, so they print under
 * the matching standard topic; the record's discussion text fills the cell
 * beside them, which the paper uses for the minutes.
 *
 * A185 records print CFPLB.C1.F.04 instead, chosen by the record's own
 * `warehouse`. Same layout; it differs only in the header values, a
 * nine-line Attendees list, and two area labels ("COMPLAINCE" in place of
 * "REGULATORY COMPLAINCE", "CONTINUOUS IMPROVEMENT & DOCUMENTATION" in place of
 * "CONTINUOUS IMPR OVEMENT & DOCUMENTATION").
 */

const FORM_TYPE = "safety-meeting";
/** Ruled lines in the paper's Attendees block, per plant. */
const MIN_ATTENDEE_ROWS: Record<string, number> = { W202: 11, A185: 9 };

type DocMeta = {
  company: string;
  docName: string;
  docNo: string;
  issueDate: string;
  issueNo: string;
  revisionDate: string;
  revisionNo: string;
};

/** Controlled-document header, per plant, as written in each plant's format file. */
const DOC_META: Record<string, DocMeta> = {
  W202: {
    company: "Candor Foods Pvt Ltd",
    docName: "Food Safety Meeting",
    docNo: "CFPLA.C.F.09",
    issueDate: "15/02/2018",
    issueNo: "03",
    revisionDate: "10/01/2025",
    revisionNo: "02",
  },
  A185: {
    company: "Candor Foods Pvt Ltd",
    docName: "Food Safety Meeting",
    docNo: "CFPLB.C1.F.04",
    issueDate: "08/01/2024",
    issueNo: "02",
    revisionDate: "14/10/2025",
    revisionNo: "01",
  },
};

/**
 * The areas listed under each standard topic on the format, matched by how the
 * topic starts so a re-ordered or added topic doesn't borrow another's list.
 */
const TOPIC_AREAS: { startsWith: string; areas: string[] }[] = [
  {
    startsWith: "food safety",
    areas: [
      "FOOD SAFETY:", "HACCP & RISK ASSESSMENT", "SOP", "TRAINING , MONITORING & VERIFICATION",
      "NEW PRODUCT AWARENESS", "MARKET RESEARCH", "RESEARCH & DEVELOPMENT", "CONTINUOUS IMPROVEMENT",
      "FEEDBACKS", "REGULATORY UPDATES", "TREND MONITORING",
    ],
  },
  {
    startsWith: "legal",
    areas: [
      "REGULATORY COMPLAINCE", "RECORD KEEPING", "FOOD SAFETY PLANS", "TRAININGS", "TRAININGS",
      "CONTINUOUS EDUCATION", "SPECIALIZED TRAINING", "CERTIFICATION PROGRAM", "EMERGENCY PREPARDENESS",
    ],
  },
  {
    startsWith: "quality",
    areas: [
      "QUALITY  ISSUES IN FOOD SAFETY", "INCONSITENT FOOD QUALITY", "SHELF LIFE", "NON CONFORMING PRODUCTS",
      "CHANGE IN QUALITY & PROCESS PARAMETERS", "PROCESS OPTIMIZATION", "RAW MMATERIAL VARIABILITY & AVAILABILITY",
      "TECHNOLOGICAL  ADVANCEMENTS", "CONSUMERS PREFERENCE", "FEEDBACK & MONITORING", "REGULATORY  CHANGES",
      "MANAGING QUALITY ISSUES", "AUDITS", "& CAPA", "TRAINING", "CONTINUOUS IMPR OVEMENT & DOCUMENTATION",
    ],
  },
  { startsWith: "other issues", areas: ["Process area:", "Stacking& storage", "Manpower requirement"] },
  { startsWith: "any other", areas: ["Suggestion box:"] },
];

/** Where the A185 format words an area differently from W202. */
const A185_AREA_WORDING: Record<string, string> = {
  "REGULATORY COMPLAINCE": "COMPLAINCE",
  "CONTINUOUS IMPR OVEMENT & DOCUMENTATION": "CONTINUOUS IMPROVEMENT & DOCUMENTATION",
};

function areasFor(topic: string, plant: "W202" | "A185"): string[] {
  const t = (topic || "").trim().toLowerCase();
  const areas = TOPIC_AREAS.find((a) => t.startsWith(a.startsWith))?.areas ?? [];
  return plant === "A185" ? areas.map((line) => A185_AREA_WORDING[line] ?? line) : areas;
}

const show = (v: any) => (v === null || v === undefined ? "" : String(v));

/** "2026-12-03" → "03/12/2026". */
function fmtDate(v?: string) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

export default function SafetyMeetingPrintPage() {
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
  const warehouse = record?.warehouse === "A185" ? "A185" : "W202";
  const meta = DOC_META[warehouse];
  const attendees: Record<string, any>[] = Array.isArray(record?.attendees) ? record!.attendees : [];
  const topics: Record<string, any>[] = Array.isArray(record?.topics) ? record!.topics : [];
  const attendeeLines = Math.max(MIN_ATTENDEE_ROWS[warehouse], attendees.length);

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      {/* Toolbar — never printed */}
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/documentations/safety-meeting")}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <span className="text-sm text-gray-500">
            {record ? `${fmtDate(record.meeting_date) || "—"}${record.warehouse ? ` · ${record.warehouse}` : ""}` : "No record"}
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
                <td rowSpan={4} style={{ ...tdHead, width: "150px", textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "110px" }} />
                </td>
                <td style={{ ...tdHead, fontWeight: "bold", textAlign: "center", fontSize: "14px" }}>{meta.company}</td>
                <td style={{ ...tdHead, width: "110px" }}>Issue Date</td>
                <td style={{ ...tdHead, width: "110px" }}>{meta.issueDate}</td>
              </tr>
              <tr>
                <td rowSpan={2} style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>
                  Name of Document: {meta.docName}
                </td>
                <td style={tdHead}>Issue No</td>
                <td style={tdHead}>{meta.issueNo}</td>
              </tr>
              <tr>
                <td style={tdHead}>Rev. Date</td>
                <td style={tdHead}>{meta.revisionDate}</td>
              </tr>
              <tr>
                <td style={{ ...tdHead, textAlign: "center", fontWeight: "bold" }}>Document No. {meta.docNo}</td>
                <td style={tdHead}>Rev. No</td>
                <td style={tdHead}>{meta.revisionNo}</td>
              </tr>
            </tbody>
          </table>

          {/* Meeting minutes block: details + attendees */}
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "14px", tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: "8%" }} />
              <col style={{ width: "26%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "16%" }} />
            </colgroup>
            <tbody>
              <tr>
                <td colSpan={7} style={{ ...td, textAlign: "center", fontWeight: "bold", fontSize: "14px" }}>
                  Food Safety Meeting Minutes
                </td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Date</td>
                <td style={td}>{fmtDate(record.meeting_date)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Time From</td>
                <td colSpan={2} style={td}>{show(record.time_from)}</td>
                <td style={{ ...td, fontWeight: "bold" }}>Time To</td>
                <td style={td}>{show(record.time_to)}</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold" }}>Venue</td>
                <td colSpan={6} style={td}>{show(record.venue)}</td>
              </tr>
              <tr>
                <td colSpan={7} style={{ ...td, textAlign: "center", fontWeight: "bold" }}>Attendees</td>
              </tr>
              <tr>
                <td style={{ ...td, fontWeight: "bold", textAlign: "center" }}>Sr. No.</td>
                <td style={{ ...td, fontWeight: "bold" }}>Name</td>
                <td colSpan={2} style={{ ...td, fontWeight: "bold" }}>Designation</td>
                <td colSpan={3} style={{ ...td, fontWeight: "bold" }}>Signature</td>
              </tr>
              {Array.from({ length: attendeeLines }).map((_, i) => {
                const a = attendees[i];
                return (
                  <tr key={`att-${i}`}>
                    <td style={{ ...td, textAlign: "center" }}>{a ? i + 1 : ""}</td>
                    <td style={td}>{show(a?.name)}</td>
                    <td colSpan={2} style={td}>{show(a?.designation)}</td>
                    <td colSpan={3} style={{ ...td, padding: "1px 6px" }}>
                      <SignatureCell name={a?.signature} warehouse={warehouse} maxHeight={22} maxWidth={90} showName={false} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Topics */}
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "14px", tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: "7%" }} />
              <col style={{ width: "33%" }} />
              <col style={{ width: "42%" }} />
              <col style={{ width: "18%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>Sr. No</th>
                <th style={th}>Topic</th>
                <th style={th}>Type</th>
                <th style={th}>Responsible</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((t, i) => {
                const areas = areasFor(show(t.topic), warehouse);
                return (
                  <Fragment key={`topic-${i}`}>
                    <tr style={{ breakInside: "avoid" }}>
                      <td style={{ ...td, textAlign: "center" }}>{i + 1}</td>
                      <td style={{ ...td, fontWeight: "bold" }}>{show(t.topic)}</td>
                      <td style={td}>{show(t.type)}</td>
                      <td style={td}>{show(t.responsible)}</td>
                    </tr>
                    <tr style={{ breakInside: "avoid" }}>
                      <td style={td} />
                      <td style={{ ...td, verticalAlign: "top", fontSize: "10px" }}>
                        {areas.map((line, k) => <div key={k}>{line}</div>)}
                      </td>
                      <td style={{ ...td, verticalAlign: "top", whiteSpace: "pre-wrap", minHeight: "40px" }}>
                        {show(t.discussion)}
                      </td>
                      <td style={td} />
                    </tr>
                  </Fragment>
                );
              })}
              <tr>
                <td style={{ ...td, textAlign: "center" }}>{topics.length + 1}</td>
                <td style={{ ...td, fontWeight: "bold" }}>DATE OF NEXT MEETING</td>
                <td style={td}>{fmtDate(record.next_meeting_date)}</td>
                <td style={td} />
              </tr>
              <tr>
                <td style={{ ...td, textAlign: "center" }}>{topics.length + 2}</td>
                <td style={{ ...td, fontWeight: "bold" }}>MEETING ADJOURNED AT</td>
                <td style={td}>{show(record.adjourned_at)}</td>
                <td style={td} />
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div
            style={{
              marginTop: "24px",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "12px",
              fontWeight: "bold",
            }}
          >
            <span>Prepared By: FST</span>
            <span>Approve By: FSTL</span>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 8mm; }
          .print\\:w-full { width: 100% !important; max-width: 100% !important; margin: 0 !important; }
        }
      `}</style>
    </div>
  );
}

const tdHead: React.CSSProperties = {
  border: "1px solid #000",
  padding: "5px 6px",
  verticalAlign: "middle",
  fontSize: "12px",
};

const th: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 4px",
  textAlign: "center",
  fontWeight: "bold",
  fontSize: "12px",
  verticalAlign: "middle",
};

const td: React.CSSProperties = {
  border: "1px solid #000",
  padding: "4px 6px",
  textAlign: "left",
  verticalAlign: "middle",
  fontSize: "11px",
  height: "24px",
  wordBreak: "break-word",
};
