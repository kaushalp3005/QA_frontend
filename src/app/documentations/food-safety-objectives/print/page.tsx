"use client";

import { Fragment, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import SignatureCell from "@/components/ui/SignatureCell";
import {
  CONCLUSIONS, EMPTY_KPI, FSO_BASE, FSO_FORM_TYPE, MONTH_NAMES, QUARTERS, fmtDate, normalizeRecord, targetText,
  type FsoObjective, type FsoRecord, type KpiValues,
} from "@/components/documentations/food-safety-objectives/fso";

// Header block of the per-objective tracking sheet ("Objective 1-2026"), CFPLA.C1.F.11a.
const DOC = {
  company: "CANDOR FOODS PVT LTD",
  address: "W202 TTC, Industrial area, MIDC, Khairne, Navi Mumbai, 400710, Maharashtra, India.",
  docName: "Food Safety Objectives",
  docNo: "CFPLA.C1.F.11a",
  issueDate: "12/01/2023",
  issueNo: "03",
  revDate: "01/02/2025",
  revNo: "02",
};

/**
 * Prints each objective in the layout of the "Objective 1" sheet: header block,
 * department / owner / objective / target date, then the quarter-by-quarter
 * monthly monitoring table and the conclusion. One objective per page;
 * `?objective=N` (1-based) prints just that one.
 *
 * "Monitoring Frequency and result" is not taken from the record: each month's
 * values are counted from the records filed on the objective's KPI / Tracking
 * Method pages (docsApi.fsoKpiValues), followed by the objective's Target.
 */
function FsoPrint() {
  const router = useRouter();
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const [rec, setRec] = useState<FsoRecord | null>(null);
  const [kpis, setKpis] = useState<KpiValues[]>([]);
  const [kpiError, setKpiError] = useState("");
  const [loading, setLoading] = useState(true);
  const [only, setOnly] = useState<number>(() => Number(params.get("objective")) || 0);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    docsApi.get(FSO_FORM_TYPE, id)
      .then(async (res) => {
        const r = normalizeRecord(res.data);
        setRec(r);
        const fetched = await Promise.all(
          r.objectives.map((o) =>
            o.kpi_docs.length
              ? docsApi.fsoKpiValues(r.year, o.kpi_docs, r.warehouse).then((x) => x.data).catch((e) => {
                  console.error("Failed to load KPI values:", e);
                  setKpiError("Some monitoring values could not be loaded from the records.");
                  return EMPTY_KPI;
                })
              : Promise.resolve(EMPTY_KPI),
          ),
        );
        setKpis(fetched);
      })
      .catch((e) => console.error("Failed to load record:", e))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center gap-3 text-gray-600 text-sm">
        <Loader2 className="animate-spin" size={28} /> Loading record…
      </div>
    );
  }

  const list = rec ? rec.objectives.map((o, i) => ({ o, n: i + 1 })).filter(({ n }) => !only || n === only) : [];

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(id ? `${FSO_BASE}/${id}` : FSO_BASE)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          {rec && (
            <select
              value={only}
              onChange={(e) => setOnly(Number(e.target.value))}
              className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
              aria-label="Objective to print"
            >
              <option value={0}>All objectives ({rec.objectives.length} pages)</option>
              {rec.objectives.map((o, i) => (
                <option key={i} value={i + 1}>Objective {i + 1}{o.department ? ` — ${o.department}` : ""}</option>
              ))}
            </select>
          )}
          <span className="text-sm text-gray-500">{rec?.period_label}</span>
          {kpiError && <span className="text-sm text-red-600">{kpiError}</span>}
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md"
        >
          <Printer size={15} /> Print
        </button>
      </div>

      {!rec ? (
        <div className="text-center text-gray-500 py-20">No record found to print.</div>
      ) : (
        list.map(({ o, n }, k) => (
          <ObjectiveSheet key={n} o={o} n={n} rec={rec} kpi={kpis[n - 1] ?? EMPTY_KPI} last={k === list.length - 1} />
        ))
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 7mm; }
          .fso-page { width: 100% !important; max-width: 100% !important; margin: 0 !important; box-shadow: none !important; padding: 0 !important; }
          .fso-break { break-after: page; page-break-after: always; }
          .fso-main tr { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

function ObjectiveSheet({ o, n, rec, kpi, last }: { o: FsoObjective; n: number; rec: FsoRecord; kpi: KpiValues; last: boolean }) {
  const t = o.tracking;
  const TARGET = "Target";
  const rows = [...kpi.metrics, TARGET]; // fetched values, then the objective's target
  const R = Math.max(rows.length, CONCLUSIONS.length); // rows under each "Month:" row
  const block = 1 + R;

  return (
    <div
      className={`fso-page bg-white mx-auto my-6 ${last ? "" : "fso-break"}`}
      style={{ width: "297mm", maxWidth: "100%", padding: "8mm", fontFamily: "'Calibri', 'Arial', sans-serif", color: "#000", boxShadow: "0 2px 20px rgba(0,0,0,.15)" }}
    >
      {/* Header */}
      <table style={{ ...tbl, fontSize: "11px" }}>
        <colgroup><col style={{ width: "13%" }} /><col /><col style={{ width: "11%" }} /><col style={{ width: "11%" }} /></colgroup>
        <tbody>
          <tr>
            <td rowSpan={4} style={{ ...cell, textAlign: "center" }}><img src="/candor-logo.jpg" alt="Candor" style={{ width: "80px" }} /></td>
            <td style={{ ...cell, textAlign: "center", fontWeight: "bold", fontSize: "14px" }}>{DOC.company}</td>
            <td style={cell}>Issue Date:</td><td style={cell}>{DOC.issueDate}</td>
          </tr>
          <tr>
            <td style={{ ...cell, textAlign: "center" }}>{DOC.address}</td>
            <td style={cell}>Issue No.:</td><td style={cell}>{DOC.issueNo}</td>
          </tr>
          <tr>
            <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>Document Name: {DOC.docName}</td>
            <td style={cell}>Revision Date:</td><td style={cell}>{DOC.revDate}</td>
          </tr>
          <tr>
            <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>Document No.: {DOC.docNo}</td>
            <td style={cell}>Revision Number:</td><td style={cell}>{DOC.revNo}</td>
          </tr>
        </tbody>
      </table>

      {/* Objective details */}
      <table style={{ ...tbl, marginTop: "6px", fontSize: "11px" }}>
        <colgroup><col style={{ width: "17%" }} /><col /><col style={{ width: "13%" }} /><col style={{ width: "25%" }} /></colgroup>
        <tbody>
          <tr>
            <td style={{ ...cell, fontWeight: "bold" }}>Department / Process</td>
            <td style={cell}>{t.department_process}</td>
            <td style={{ ...cell, fontWeight: "bold" }}>Objective Owner</td>
            <td style={cell}>{t.objective_owner}</td>
          </tr>
          <tr>
            <td style={{ ...cell, fontWeight: "bold" }}>Objective {n}</td>
            <td colSpan={3} style={{ ...cell, fontWeight: "bold" }}>{o.objective}</td>
          </tr>
          <tr>
            <td style={{ ...cell, fontWeight: "bold" }}>Target date of completion</td>
            <td colSpan={3} style={cell}>{fmtDate(t.target_date)}</td>
          </tr>
        </tbody>
      </table>

      {/* Monthly monitoring */}
      <table className="fso-main" style={{ ...tbl, marginTop: "6px", fontSize: "10px" }}>
        <colgroup>
          <col style={{ width: "5%" }} /><col style={{ width: "14%" }} /><col style={{ width: "9%" }} />
          <col style={{ width: "13%" }} /><col style={{ width: "10%" }} /><col style={{ width: "8%" }} />
          <col style={{ width: "8%" }} /><col style={{ width: "6%" }} /><col style={{ width: "13%" }} />
          <col style={{ width: "7%" }} /><col style={{ width: "7%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={th}>MONTH</th>
            <th style={th}>Action Plan</th>
            <th style={th}>Responsibility</th>
            <th colSpan={2} style={th}>Monitoring Frequency and result</th>
            <th style={th}>Planned Completion</th>
            <th colSpan={2} style={th}>Monitoring / Completion Remarks by Process Owner</th>
            <th style={th}>{t.action_label || "Action Plan"}</th>
            <th style={th}>Signature with Date</th>
            <th style={th}>Reviewed By MR</th>
          </tr>
        </thead>
        <tbody>
          {QUARTERS.map((q, qi) => (
            <Fragment key={q}>
              {[0, 1, 2].map((k) => {
                const mi = qi * 3 + k;
                const m = t.months[mi];
                const fetched = kpi.months[mi] ?? { date: "", values: {} };
                const monthLabel = fetched.date ? fmtDate(fetched.date) : `${MONTH_NAMES[mi]} ${rec.year}`;
                return (
                  <Fragment key={mi}>
                    <tr>
                      {k === 0 && (
                        <>
                          <td rowSpan={block * 3} style={{ ...cell, textAlign: "center", fontWeight: "bold", fontSize: "12px" }}>{q}</td>
                          <td rowSpan={block * 3} style={{ ...cell, whiteSpace: "pre-line" }}>{t.quarters[q].action_plan}</td>
                          <td rowSpan={block * 3} style={{ ...cell, textAlign: "center" }}>{t.quarters[q].responsibility}</td>
                        </>
                      )}
                      <td colSpan={2} style={{ ...cell, fontWeight: "bold", background: "#f3f3f3" }}>Month: {monthLabel}</td>
                      <td rowSpan={block} style={{ ...cell, textAlign: "center" }}>{fmtDate(m.planned_completion)}</td>
                      <td colSpan={2} style={{ ...cell, textAlign: "center", fontWeight: "bold", background: "#f3f3f3" }}>Conclusion</td>
                      <td rowSpan={block} style={{ ...cell, whiteSpace: "pre-line" }}>
                        {m.action_status}
                        {m.remarks && <div style={{ marginTop: m.action_status ? "4px" : 0, fontStyle: "italic" }}>{m.remarks}</div>}
                      </td>
                      <td rowSpan={block} style={{ ...cell, textAlign: "center" }}>
                        <SignatureCell name={m.signature} warehouse={rec.warehouse as any} maxHeight={26} maxWidth={70} />
                      </td>
                      <td rowSpan={block} style={{ ...cell, textAlign: "center" }}>
                        <SignatureCell name={m.reviewed_by} warehouse={rec.warehouse as any} maxHeight={26} maxWidth={70} />
                      </td>
                    </tr>
                    {Array.from({ length: R }).map((_, r) => {
                      const label = rows[r];
                      const value = !label ? "" : label === TARGET ? targetText(o) : fetched.values[label] ?? "";
                      const concl = CONCLUSIONS[r];
                      return (
                        <tr key={r}>
                          <td style={cell}>{label ?? ""}</td>
                          <td style={{ ...cell, textAlign: "center" }}>{value}</td>
                          <td style={cell}>{concl ?? ""}</td>
                          <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>{concl && m.conclusion === concl ? "✓" : ""}</td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
          <tr>
            <td colSpan={2} style={{ ...cell, fontWeight: "bold" }}>Conclusion</td>
            <td colSpan={9} style={{ ...cell, height: "34px", whiteSpace: "pre-line" }}>{t.conclusion}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "14px", fontSize: "11px", fontWeight: "bold" }}>
        <span>Prepared By: {t.prepared_by}</span>
        <span>Verified By: {t.verified_by}</span>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <FsoPrint />
    </Suspense>
  );
}

const tbl: React.CSSProperties = { width: "100%", borderCollapse: "collapse", tableLayout: "fixed" };
const cell: React.CSSProperties = { border: "1px solid #000", padding: "3px 5px", verticalAlign: "middle", wordBreak: "break-word" };
const th: React.CSSProperties = { ...cell, textAlign: "center", fontWeight: "bold", background: "#e8e8e8" };
