"use client";

import { Suspense } from "react";
import { ABSENCE_COVER_DOC as DOC, type AbsenceRow } from "@/components/forms/AbsenceCoverForm";
import { PrintFrame, PrintFooter, usePrintRecord, fmtDate, tbl, cell, th, td } from "@/components/print/ControlledPrint";

/**
 * Printed Absence Cover — CFPLA.C1.F.65, A4 landscape, laid out like the issued
 * docx: controlled header, then SR. NO. | NAME | DESIGNATION | RESPONSIBILITIES
 * | ABSENCE COVER (2) | ABSENCE COVER (3). Each responsibility line prints as
 * its own bullet, the way the paper lists them.
 */

const lines = (s?: string) => String(s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

function AbsenceCoverPrint() {
  const { record, loading } = usePrintRecord("absence-cover");
  const rows: AbsenceRow[] = Array.isArray(record?.rows) ? record!.rows : [];

  return (
    <PrintFrame
      loading={loading}
      record={record}
      backHref="/training/absence-cover"
      summary={record ? `Absence cover · effective ${fmtDate(record.effective_date)} · ${rows.length} people` : ""}
      landscape
    >
      {record && (
        <>
          {/* ── Controlled header ── */}
          <table style={tbl}>
            <colgroup>
              <col style={{ width: "13%" }} />
              <col style={{ width: "17%" }} />
              <col style={{ width: "40%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "15%" }} />
            </colgroup>
            <tbody>
              <tr>
                <td rowSpan={4} style={{ ...cell, textAlign: "center" }}>
                  <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: "100px", maxWidth: "100%" }} />
                </td>
                <td colSpan={2} style={{ ...cell, textAlign: "center", fontWeight: "bold", fontSize: "16px" }}>
                  CANDOR FOODS PRIVATE LIMITED
                </td>
                <td style={cell}>Issue Date</td>
                <td style={{ ...cell, textAlign: "center" }}>{DOC.issueDate}</td>
              </tr>
              <tr>
                <td style={{ ...cell, fontWeight: "bold" }}>Document Name:</td>
                <td style={{ ...cell, fontWeight: "bold", textAlign: "center" }}>{DOC.name}</td>
                <td style={cell}>Issue No</td>
                <td style={{ ...cell, textAlign: "center" }}>{DOC.issueNo}</td>
              </tr>
              <tr>
                <td rowSpan={2} style={{ ...cell, fontWeight: "bold" }}>Document Number:</td>
                <td rowSpan={2} style={{ ...cell, fontWeight: "bold", textAlign: "center" }}>{DOC.no}</td>
                <td style={cell}>Revision Date</td>
                <td style={{ ...cell, textAlign: "center" }}>{DOC.revisionDate}</td>
              </tr>
              <tr>
                <td style={cell}>Revision No</td>
                <td style={{ ...cell, textAlign: "center" }}>{DOC.revisionNo}</td>
              </tr>
            </tbody>
          </table>

          {/* ── People ── */}
          <table style={{ ...tbl, marginTop: "12px" }}>
            <colgroup>
              <col style={{ width: "5%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "36%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "15%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>SR. NO.</th>
                <th style={th}>NAME<br />(1)</th>
                <th style={th}>DESIGNATION</th>
                <th style={th}>RESPONSIBILITIES</th>
                <th style={th}>ABSENCE COVER/ DESIGNATION<br />(2)</th>
                <th style={th}>ABSENCE COVER/ DESIGNATION<br />(3)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ ...td, textAlign: "center" }}>{i + 1}</td>
                  <td style={{ ...td, fontWeight: "bold" }}>{r.name}</td>
                  <td style={td}>{r.designation}</td>
                  <td style={{ ...td, whiteSpace: "normal" }}>
                    <ul style={{ margin: 0, paddingLeft: "14px", listStyle: "disc" }}>
                      {lines(r.responsibilities).map((l, j) => <li key={j}>{l}</li>)}
                    </ul>
                  </td>
                  <td style={td}>{r.cover_1}</td>
                  <td style={td}>{r.cover_2}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {record.remarks && (
            <p style={{ fontSize: "11px", marginTop: "10px" }}><b>Remarks:</b> {record.remarks}</p>
          )}

          <PrintFooter preparedBy="HR" approvedBy="FSTL" />
        </>
      )}
    </PrintFrame>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AbsenceCoverPrint />
    </Suspense>
  );
}
