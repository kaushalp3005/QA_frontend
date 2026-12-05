"use client";

import { Suspense } from "react";
import { MRM_AGENDA_DOC as DOC, type AgendaItem } from "@/components/forms/MRMAgendaForm";
import { PrintFrame, PrintFooter, usePrintRecord, fmtDate, tbl, cell, th, td } from "@/components/print/ControlledPrint";

/**
 * Printed MRM Agenda — CFPLA.C1.F.12.a, A4 portrait, laid out like the issued
 * docx: controlled header, meeting details box, numbered agenda (topic in bold,
 * then its details), circulation lines and the history card.
 */

const label: React.CSSProperties = { ...cell, fontWeight: "bold" };

function AgendaPrint() {
  const { record, loading } = usePrintRecord("mrm-agenda");
  const items: AgendaItem[] = Array.isArray(record?.agenda_items) ? record!.agenda_items : [];

  return (
    <PrintFrame
      loading={loading}
      record={record}
      backHref="/mrm/agenda"
      summary={record ? `MRM ${fmtDate(record.meeting_date)} · ${items.length} agenda items` : ""}
    >
      {record && (
        <>
          {/* ── Controlled header ── */}
          <table style={tbl}>
            <colgroup>
              <col style={{ width: "17%" }} />
              <col style={{ width: "49%" }} />
              <col style={{ width: "17%" }} />
              <col style={{ width: "17%" }} />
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
                <td style={{ ...cell, fontWeight: "bold" }}>Format: {DOC.format}</td>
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

          {/* ── Meeting details (8-column grid, as in the docx) ── */}
          <table style={{ ...tbl, marginTop: "14px" }}>
            <colgroup>
              {[17, 16, 7, 9, 12, 8, 9, 22].map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}
            </colgroup>
            <tbody>
              <tr>
                <td style={label}>Proposed date :</td>
                <td style={cell}>{fmtDate(record.meeting_date)}</td>
                <td colSpan={2} style={label}>Time from :</td>
                <td style={cell}>{record.time_from || ""}</td>
                <td colSpan={2} style={label}>Time To :</td>
                <td style={cell}>{record.time_to || ""}</td>
              </tr>
              <tr>
                <td style={label}>Location :</td>
                <td colSpan={7} style={cell}>{record.location || ""}</td>
              </tr>
              <tr>
                <td style={label}>To be Chaired By :</td>
                <td colSpan={2} style={cell}>{record.chaired_by || ""}</td>
                <td colSpan={3} style={label}>Proposed Note Taker :</td>
                <td colSpan={2} style={cell}>{record.note_taker || ""}</td>
              </tr>
              <tr>
                <td style={label}>Who MUST attend :</td>
                <td colSpan={7} style={cell}>{record.must_attend || ""}</td>
              </tr>
            </tbody>
          </table>

          {/* ── Agenda ── */}
          <table style={{ ...tbl, marginTop: "14px" }}>
            <colgroup>
              <col style={{ width: "9%" }} />
              <col style={{ width: "91%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>Sr. No.</th>
                <th style={th}>Agenda Item</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a, i) => (
                <tr key={i}>
                  <td style={{ ...td, textAlign: "center" }}>{i + 1}.</td>
                  <td style={{ ...td, lineHeight: 1.35 }}>
                    {a.topic && <b>{a.topic}{a.details ? ": " : ""}</b>}
                    {a.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* ── Circulation ── */}
          <div style={{ fontSize: "11px", marginTop: "12px", lineHeight: 1.6 }}>
            <p><b>Sent to:</b> {record.sent_to || ""}</p>
            <p><b>Sent By:</b> {record.sent_by || ""}</p>
          </div>

          {/* ── History card (from the issued format) ── */}
          <p style={{ fontSize: "11px", fontWeight: "bold", marginTop: "14px", marginBottom: "4px" }}>History card</p>
          <table style={tbl}>
            <thead>
              <tr>
                {["Sr. No.", "INITIAL DATE OF ISSUE", "DATE OF LAST ISSUE", "DATE OF REVISION", "VER.", "REASON FOR CHANGE", "CHANGED BY", "APPROVED BY"].map((h) => (
                  <th key={h} style={{ ...th, fontSize: "9px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {["1.", "01/10/2025", "--", "--", "1.00", "NEW", "FSTL", "MD"].map((v, i) => (
                  <td key={i} style={{ ...cell, textAlign: "center", fontSize: "10px" }}>{v}</td>
                ))}
              </tr>
            </tbody>
          </table>

          <PrintFooter preparedBy="FST" approvedBy="FSTL" />
        </>
      )}
    </PrintFrame>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AgendaPrint />
    </Suspense>
  );
}
