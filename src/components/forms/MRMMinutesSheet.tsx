"use client";

import { MRM_MINUTES_DOC as DOC, type MinutesItem, type MinutesOutput } from "@/components/forms/MRMMinutesForm";
import { PrintFooter, fmtDate, tbl, cell, th, td } from "@/components/print/ControlledPrint";

/**
 * The MRM Minutes (CFPLA.C1.F.12) laid out like the issued docx: controlled
 * header and "Dated" line, the minutes table (a bold title row per agenda
 * section, then its points, responsibility, deadline and follow up), the
 * circulation lines, the "Output of the MRM" table and Read & Accepted.
 * Column widths follow the docx tables. Used by the print page and the record
 * view page, so both look like the paper form.
 */

const body: React.CSSProperties = { ...td, lineHeight: 1.35 };
const center: React.CSSProperties = { ...td, textAlign: "center" };

export default function MRMMinutesSheet({ record }: { record: Record<string, any> }) {
  const items: MinutesItem[] = Array.isArray(record?.minutes_items) ? record.minutes_items : [];
  const outputs: MinutesOutput[] = Array.isArray(record?.outputs) ? record.outputs : [];
  return (
    <>
      {/* ── Controlled header ── */}
      <table style={tbl}>
        <colgroup>
          <col style={{ width: "15%" }} />
          <col style={{ width: "59.5%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "12.5%" }} />
        </colgroup>
        <tbody>
          <tr>
            <td rowSpan={4} style={{ ...cell, textAlign: "center" }}>
              <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "95px", maxWidth: "100%" }} />
            </td>
            <td rowSpan={2} style={{ ...cell, textAlign: "center", fontWeight: "bold", fontSize: "16px" }}>
              CANDOR FOODS PRIVATE LIMITED
            </td>
            <td style={cell}>Issue Date:</td>
            <td style={{ ...cell, textAlign: "center" }}>{DOC.issueDate}</td>
          </tr>
          <tr>
            <td style={cell}>Issue No:</td>
            <td style={{ ...cell, textAlign: "center" }}>{DOC.issueNo}</td>
          </tr>
          <tr>
            <td style={cell}>Format: {DOC.format}</td>
            <td style={cell}>Revision Date:</td>
            <td style={{ ...cell, textAlign: "center" }}>{DOC.revisionDate}</td>
          </tr>
          <tr>
            <td style={{ ...cell, fontWeight: "bold" }}>Document No: {DOC.no}</td>
            <td style={cell}>Revision No.:</td>
            <td style={{ ...cell, textAlign: "center" }}>{DOC.revisionNo}</td>
          </tr>
        </tbody>
      </table>
      <p style={{ fontSize: "11px", margin: "6px 2px 10px" }}>Dated: {fmtDate(record.meeting_date)}</p>

      {/* ── Minutes ── */}
      <table style={tbl}>
        <colgroup>
          <col style={{ width: "5%" }} />
          <col style={{ width: "39.5%" }} />
          <col style={{ width: "11.5%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "32%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={th}>SR. NO.</th>
            <th style={th}>AGENDA ITEM</th>
            <th style={th}>RESPONSIBILITY</th>
            <th style={th}>DEADLINE</th>
            <th style={th}>FOLLOW UP AND REMARKS</th>
          </tr>
        </thead>
        {/* One tbody per section, so its title row is not left alone at the foot of a page. */}
        {items.map((m, i) => (
          <tbody key={i}>
            <tr style={{ breakAfter: "avoid", pageBreakAfter: "avoid" }}>
              <td style={{ ...center, fontWeight: "bold" }}>{i + 1}.</td>
              <td colSpan={4} style={{ ...body, fontWeight: "bold" }}>{m.topic}</td>
            </tr>
            {/* This row can be longer than a page, so it is allowed to split. */}
            <tr style={{ breakInside: "auto", pageBreakInside: "auto" }}>
              <td style={center} />
              <td style={body}>{m.points}</td>
              <td style={center}>{m.responsibility}</td>
              <td style={center}>{m.deadline}</td>
              <td style={body}>{m.remarks}</td>
            </tr>
          </tbody>
        ))}
      </table>

      {/* ── Circulation ── */}
      <div style={{ fontSize: "11px", marginTop: "12px", lineHeight: 1.6 }}>
        <p>Sent to: {record.sent_to || ""}</p>
        <p>Sent By: {record.sent_by || ""}</p>
      </div>

      {/* ── Output of the MRM ── */}
      <table style={{ ...tbl, marginTop: "12px" }}>
        <colgroup>
          <col style={{ width: "8%" }} />
          <col style={{ width: "42%" }} />
          <col style={{ width: "11.5%" }} />
          <col style={{ width: "12.5%" }} />
          <col style={{ width: "26%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={th}>SR.NO</th>
            <th colSpan={4} style={th}>OUTPUT OF THE MRM</th>
          </tr>
          <tr>
            <th style={th} />
            <th style={th}>Particulars</th>
            <th style={th}>Responsibility</th>
            <th style={th}>Deadline</th>
            <th style={th}>Status/Follow-up</th>
          </tr>
        </thead>
        <tbody>
          {outputs.map((o, i) => (
            <tr key={i}>
              <td style={center}>{i + 1}</td>
              <td style={body}>{o.particulars}</td>
              <td style={center}>{o.responsibility}</td>
              <td style={center}>{o.deadline}</td>
              <td style={body}>{o.status}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ── Read & Accepted ── */}
      <div style={{ fontSize: "11px", marginTop: "16px", lineHeight: 1.9, breakInside: "avoid", pageBreakInside: "avoid" }}>
        <p>Read &amp; Accepted: {record.accepted_by || ""}</p>
        <p>Date: {fmtDate(record.accepted_date)}</p>
      </div>

      <PrintFooter preparedBy="FSTL" approvedBy="Managing Director" />
    </>
  );
}
