"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, XAxis, YAxis,
} from "recharts";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { docsApi } from "@/lib/api/documentations";
import { EMPTY_KPI, MONTH_NAMES, type KpiValues } from "./fso";
import {
  INCOMPLETE, PERF_LEVELS, RISK_SCALE, fmtNum, lowPct, monthValue, scoreQuarter, toNumber,
  type DocHeader, type MonthValue, type PerfKpi, type PerfRecord, type PerfScheme, type QuarterScore,
} from "./performance";

// Print colours: the single-series blue of the on-screen charts, gray ink.
const SERIES = "#2a78d6";
const INK = { grid: "#d9d9d9", tick: "#333", ref: "#777" };

/**
 * Printable performance sheet for one yearly record, laid out like the
 * workbook's scoring sheets ("PERFORMANCE CHECK", "FOOD SAFETY CULTURE
 * EVALUATION"): the quarterly scoring tables, then (optionally) the score / KPI
 * trend charts and the scoring method. Values and scores come from the same
 * code as the Performance tab. Query: ?id=N[&quarter=1-4]
 */
function PerformancePrintInner({ scheme }: { scheme: PerfScheme }) {
  const router = useRouter();
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const [rec, setRec] = useState<PerfRecord | null>(null);
  const [fetched, setFetched] = useState<KpiValues[]>([]);
  const [kpiError, setKpiError] = useState("");
  const [loading, setLoading] = useState(true);
  const [only, setOnly] = useState<number>(() => {
    const q = Number(params.get("quarter"));
    return q >= 1 && q <= 4 ? q : 0;
  });
  const [withTrend, setWithTrend] = useState(true);
  const [withMethod, setWithMethod] = useState(true);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    docsApi.get(scheme.formType, id)
      .then(async (res) => {
        const { rec: r, docLists } = scheme.load(res.data);
        const all = await Promise.all(
          docLists.map((docs) =>
            docs.length
              ? docsApi.fsoKpiValues(r.year, docs, r.warehouse).then((x) => x.data).catch((e) => {
                  console.error("Failed to load KPI values:", e);
                  setKpiError("Some values could not be loaded from the records.");
                  return EMPTY_KPI;
                })
              : Promise.resolve(EMPTY_KPI),
          ),
        );
        setRec(r);
        setFetched(all);
      })
      .catch((e) => console.error("Failed to load record:", e))
      .finally(() => setLoading(false));
  }, [id, scheme]);

  const quarters = useMemo(
    () => (rec ? [0, 1, 2, 3].map((q) => scoreQuarter(q, fetched, rec.performance.entered, scheme.kpis, rec.year)) : []),
    [rec, fetched, scheme.kpis],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center gap-3 text-gray-600 text-sm">
        <Loader2 className="animate-spin" size={28} /> Loading performance…
      </div>
    );
  }

  const shown = quarters.filter((_, i) => !only || i + 1 === only);
  const pages = ["scoring", ...(withTrend ? ["trend"] : []), ...(withMethod ? ["method"] : [])];

  return (
    <div className="min-h-screen bg-gray-300 print:bg-white">
      <div className="print:hidden sticky top-0 z-20 bg-white shadow-md px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => (window.history.length > 1 ? router.back() : router.push(scheme.base))}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={15} /> Back
          </button>
          {rec && (
            <>
              <select
                value={only}
                onChange={(e) => setOnly(Number(e.target.value))}
                className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
                aria-label="Quarter to print"
              >
                <option value={0}>All quarters</option>
                {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q} only</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-sm text-gray-700">
                <input type="checkbox" checked={withTrend} onChange={(e) => setWithTrend(e.target.checked)} /> Trend charts
              </label>
              <label className="flex items-center gap-1.5 text-sm text-gray-700">
                <input type="checkbox" checked={withMethod} onChange={(e) => setWithMethod(e.target.checked)} /> Scoring method
              </label>
              <span className="text-sm text-gray-500">{rec.year} · {rec.warehouse}</span>
            </>
          )}
          {kpiError && <span className="text-sm text-red-600">{kpiError}</span>}
        </div>
        <button
          onClick={() => window.print()}
          disabled={!rec}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-md disabled:opacity-50"
        >
          <Printer size={15} /> Print
        </button>
      </div>

      {!rec ? (
        <div className="text-center text-gray-500 py-20">No record found to print.</div>
      ) : (
        pages.map((p, k) => (
          <Sheet key={p} doc={scheme.header(rec.warehouse)} last={k === pages.length - 1}>
            {p === "scoring" && <ScoringPage title={scheme.scoringTitle} rec={rec} quarters={shown} />}
            {p === "trend" && <TrendPage kpis={scheme.kpis} rec={rec} fetched={fetched} quarters={quarters} />}
            {p === "method" && <MethodPage scheme={scheme} />}
          </Sheet>
        ))
      )}

      <style>{`
        @media print {
          html, body { background: white !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 7mm; }
          .fso-page { width: 100% !important; max-width: 100% !important; margin: 0 !important; box-shadow: none !important; padding: 0 !important; }
          .fso-break { break-after: page; page-break-after: always; }
          .fso-keep { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

function Sheet({ children, doc, last }: { children: React.ReactNode; doc: DocHeader; last: boolean }) {
  return (
    <div
      className={`fso-page bg-white mx-auto my-6 ${last ? "" : "fso-break"}`}
      style={{ width: "297mm", maxWidth: "100%", padding: "8mm", fontFamily: "'Calibri', 'Arial', sans-serif", color: "#000", boxShadow: "0 2px 20px rgba(0,0,0,.15)" }}
    >
      <Header doc={doc} />
      {children}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "14px", fontSize: "11px", fontWeight: "bold" }}>
        <span>Prepared By: QC Ex.</span>
        <span>Approved By: FSTL</span>
      </div>
    </div>
  );
}

function Header({ doc: DOC }: { doc: DocHeader }) {
  return (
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
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ ...cell, marginTop: "6px", textAlign: "center", fontWeight: "bold", fontSize: "12px", background: "#e8e8e8" }}>{children}</div>
  );
}

/* ───────────── Page 1 · quarterly scoring tables (the sheet itself) ───────────── */

function ScoringPage({ title, rec, quarters }: { title: string; rec: PerfRecord; quarters: QuarterScore[] }) {
  const anyEntered = quarters.some((q) => q.rows.some((r) => r.months.some((m) => m.source === "entered")));
  return (
    <>
      <Title>{title} — {rec.year}{rec.warehouse ? ` (${rec.warehouse})` : ""}</Title>
      {quarters.map((q) => <QuarterTable key={q.quarter} q={q} year={rec.year} />)}
      <p style={{ marginTop: "6px", fontSize: "9.5px", color: "#333" }}>
        Monthly values are counted from the filed records{anyEntered ? "; values marked * were entered on the record because no record supplies them" : ""}.
        Avg = average of the months that have a value. Weighted score = rating × weight.
        {quarters.some((q) => !q.complete) && " A quarter where some KPI has no data yet is shown as Incomplete; its total counts only the KPIs that have data."}
      </p>
    </>
  );
}

function QuarterTable({ q, year }: { q: QuarterScore; year: number | string }) {
  const n = q.rows.length;
  const c: React.CSSProperties = { ...cell, padding: "2px 5px" };
  const h: React.CSSProperties = { ...th, padding: "3px 4px" };
  return (
    <table className="fso-keep" style={{ ...tbl, marginTop: "6px", fontSize: "10px", lineHeight: 1.15 }}>
      <colgroup>
        <col style={{ width: "4.5%" }} /><col style={{ width: "3.5%" }} /><col style={{ width: "9%" }} /><col style={{ width: "17%" }} />
        <col style={{ width: "5.5%" }} /><col style={{ width: "7.5%" }} /><col style={{ width: "7.5%" }} /><col style={{ width: "7.5%" }} />
        <col style={{ width: "7.5%" }} /><col style={{ width: "5.5%" }} /><col style={{ width: "6%" }} /><col style={{ width: "7%" }} />
        <col style={{ width: "12%" }} />
      </colgroup>
      <thead>
        <tr>
          <th style={h}>Quarter</th>
          <th style={h}>Sr.</th>
          <th style={h}>Department</th>
          <th style={h}>Objective</th>
          <th style={h}>Target</th>
          {q.monthNumbers.map((m) => <th key={m} style={h}>{MONTH_NAMES[m - 1].slice(0, 3)} {year}</th>)}
          <th style={h}>Avg (Qtr)</th>
          <th style={h}>Rating</th>
          <th style={h}>Weight %</th>
          <th style={h}>Weighted</th>
          <th style={h}>Final Rating</th>
        </tr>
      </thead>
      <tbody>
        {q.rows.map((r, i) => (
          <tr key={r.kpi.key}>
            {i === 0 && <td rowSpan={n + 1} style={{ ...c, textAlign: "center", fontWeight: "bold", fontSize: "13px" }}>{q.quarter}</td>}
            <td style={{ ...c, textAlign: "center" }}>{i + 1}</td>
            <td style={c}>{r.kpi.department.toUpperCase()}</td>
            <td style={{ ...c, fontWeight: "bold" }}>
              {r.kpi.label.toUpperCase()}
              {r.kpi.also && <div style={{ fontWeight: "normal", fontSize: "8.5px" }}>& {r.kpi.also.label.toLowerCase()} ({r.kpi.also.rate ? "rated on the lower" : "recorded, not rated"})</div>}
            </td>
            <td style={{ ...c, textAlign: "center" }}>
              {r.kpi.target}
              {r.kpi.also?.target && <div style={{ fontSize: "8.5px" }}>{r.kpi.also.short} {r.kpi.also.target}</div>}
            </td>
            {r.months.map((mv, j) => (
              <td key={j} style={{ ...c, textAlign: "center" }}>
                <Val mv={mv} unit={r.kpi.unit} />
                {r.also && r.also.months[j].value != null && <div style={{ fontSize: "8.5px" }}>{r.kpi.also!.short} <Val mv={r.also.months[j]} unit={r.kpi.also!.unit} /></div>}
              </td>
            ))}
            <td style={{ ...c, textAlign: "center", fontWeight: "bold" }}>
              {fmtNum(r.avg, r.kpi.quarterUnit ?? r.kpi.unit)}
              {r.also && r.also.avg != null && <div style={{ fontSize: "8.5px", fontWeight: "normal" }}>{r.kpi.also!.short} {fmtNum(r.also.avg, r.kpi.also!.unit)}</div>}
            </td>
            <td style={{ ...c, textAlign: "center", fontWeight: "bold" }}>{r.rating ?? ""}</td>
            <td style={{ ...c, textAlign: "center" }}>{Math.round(r.kpi.weight * 100)}%</td>
            <td style={{ ...c, textAlign: "center" }}>{r.weighted == null ? "" : r.weighted.toFixed(2)}</td>
            {i === 0 && (
              <td rowSpan={n + 1} style={{ ...c, textAlign: "center", fontWeight: "bold", fontSize: "12px" }}>
                {q.rows.some((x) => x.avg != null) ? (
                  <>
                    <div style={{ fontSize: "16px" }}>{q.total.toFixed(2)}</div>
                    <div>{q.level}</div>
                    {q.level === INCOMPLETE && (
                      <div style={{ fontSize: "8.5px", fontWeight: "normal", marginTop: "2px" }}>No data: {q.missing.join(", ")}</div>
                    )}
                  </>
                ) : (
                  <span style={{ fontWeight: "normal" }}>No data yet</span>
                )}
              </td>
            )}
          </tr>
        ))}
        <tr>
          <td colSpan={9} style={{ ...c, fontWeight: "bold", textAlign: "right" }}>TOTAL</td>
          <td style={{ ...c, textAlign: "center", fontWeight: "bold" }}>100%</td>
          <td style={{ ...c, textAlign: "center", fontWeight: "bold" }}>{q.total.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  );
}

function Val({ mv, unit }: { mv: MonthValue; unit?: "%" }) {
  if (mv.value == null) return null;
  return <>{fmtNum(mv.value, unit)}{mv.source === "entered" && <sup style={{ lineHeight: 0, fontSize: "8px" }}>*</sup>}</>;
}

/* ───────────── Page 2 · trends ───────────── */

function TrendPage({ kpis, rec, fetched, quarters }: { kpis: PerfKpi[]; rec: PerfRecord; fetched: KpiValues[]; quarters: QuarterScore[] }) {
  const data = quarters.map((q) => {
    const any = q.rows.some((r) => r.avg != null);
    return { tick: any ? `${q.quarter} · ${q.level}` : `${q.quarter} · no data`, score: any ? q.total : null, complete: q.complete };
  });
  return (
    <>
      <Title>PERFORMANCE TREND — {rec.year}{rec.warehouse ? ` (${rec.warehouse})` : ""}</Title>

      <div className="fso-keep" style={{ border: "1px solid #000", borderTop: "none", padding: "6px 8px" }}>
        <div style={{ fontSize: "11px", fontWeight: "bold" }}>Final performance rating score per quarter (out of 5)</div>
        <div style={{ fontSize: "9px", color: "#444" }}>Dashed lines are the rating bands. A faded, dashed bar is an incomplete quarter.</div>
        <BarChart width={1000} height={190} data={data} margin={{ top: 16, right: 120, left: 0, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={INK.grid} />
          <XAxis dataKey="tick" tick={{ fill: INK.tick, fontSize: 11 }} axisLine={{ stroke: INK.grid }} tickLine={false} />
          <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: INK.tick, fontSize: 10 }} axisLine={false} tickLine={false} width={28} />
          {PERF_LEVELS.filter((l) => Number.isFinite(l.min)).map((l) => (
            <ReferenceLine key={l.label} y={l.min} stroke={INK.ref} strokeDasharray="4 4" label={{ value: l.label, position: "right", fill: INK.tick, fontSize: 10 }} />
          ))}
          <Bar dataKey="score" maxBarSize={70} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.tick} fill={SERIES} fillOpacity={d.complete ? 1 : 0.35} stroke={SERIES} strokeWidth={d.complete ? 0 : 1.5} strokeDasharray={d.complete ? undefined : "4 3"} />
            ))}
            <LabelList dataKey="score" position="top" formatter={(v: unknown) => (typeof v === "number" ? v.toFixed(2) : "")} style={{ fill: "#000", fontSize: 11, fontWeight: 700 }} />
          </Bar>
        </BarChart>
      </div>

      <div style={{ border: "1px solid #000", borderTop: "none", padding: "6px 8px" }}>
        <div style={{ fontSize: "11px", fontWeight: "bold" }}>KPI trends — monthly values against target</div>
        <div style={{ fontSize: "9px", color: "#444" }}>Filled points are counted from the records; hollow points were entered on the record. Dashed line: target.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "4px 10px", marginTop: "4px" }}>
          {kpis.map((k) => <KpiChart key={k.key} kpi={k} rec={rec} fetched={fetched} />)}
        </div>
      </div>
    </>
  );
}

function KpiChart({ kpi, rec, fetched }: { kpi: PerfKpi; rec: PerfRecord; fetched: KpiValues[] }) {
  const data = MONTH_NAMES.map((name, i) => {
    const mv = monthValue(kpi, i + 1, fetched, rec.performance.entered);
    return { month: name.slice(0, 3), value: mv.value, source: mv.source };
  });
  const target = kpi.targetValue ?? toNumber(kpi.target.replace(/[<>]/g, ""));
  const domain: [number, number | "auto"] = kpi.unit === "%" ? [lowPct(data), 100] : [0, "auto"];
  return (
    <div className="fso-keep">
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
        <b>{kpi.label}</b>
        <span style={{ color: "#444" }}>Target {kpi.target} · weight {Math.round(kpi.weight * 100)}%</span>
      </div>
      <LineChart width={320} height={130} data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={INK.grid} />
        <XAxis dataKey="month" tick={{ fill: INK.tick, fontSize: 9 }} axisLine={{ stroke: INK.grid }} tickLine={false} interval={1} />
        <YAxis tick={{ fill: INK.tick, fontSize: 9 }} axisLine={false} tickLine={false} width={kpi.unit === "%" ? 36 : 24} domain={domain} allowDecimals={false} allowDataOverflow={kpi.unit === "%"} tickFormatter={(v: number) => (kpi.unit === "%" ? `${v}%` : String(v))} />
        {target != null && <ReferenceLine y={target} stroke={INK.ref} strokeDasharray="4 4" ifOverflow="extendDomain" />}
        <Line
          type="linear"
          dataKey="value"
          stroke={SERIES}
          strokeWidth={2}
          connectNulls={false}
          isAnimationActive={false}
          dot={(p: any) => {
            const d = data[p.index];
            if (d?.value == null) return <g key={p.key} />;
            return <circle key={p.key} cx={p.cx} cy={p.cy} r={3.5} fill={d.source === "records" ? SERIES : "#fff"} stroke={SERIES} strokeWidth={1.5} />;
          }}
        />
      </LineChart>
    </div>
  );
}

/* ───────────── Page 3 · scoring method ───────────── */

function MethodPage({ scheme }: { scheme: PerfScheme }) {
  return (
    <>
      <Title>SCORING METHOD</Title>
      <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: "10px", marginTop: "8px", fontSize: "10px" }}>
        <div>
          <table style={tbl}>
            <colgroup>
              <col style={{ width: "6%" }} /><col style={{ width: "20%" }} />
              <col /><col /><col /><col /><col style={{ width: "7%" }} /><col style={{ width: "9%" }} /><col style={{ width: "9%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={th}>Sr.</th><th style={th}>KPI / Objective</th>
                <th style={th}>Food Safety</th><th style={th}>Compliance</th>
                <th style={th}>Operational</th><th style={th}>Brand</th>
                <th style={th}>Total</th><th style={th}>Calc. Weight</th><th style={th}>Final Weight</th>
              </tr>
            </thead>
            <tbody>
              {scheme.weightBasis.map((w, i) => (
                <tr key={w.kpi}>
                  <td style={{ ...cell, textAlign: "center" }}>{i + 1}</td>
                  <td style={cell}>{w.kpi}</td>
                  {w.risks.map((r, j) => <td key={j} style={{ ...cell, textAlign: "center" }}>{r}</td>)}
                  <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>{w.risks.reduce((a, b) => a + b, 0)}</td>
                  <td style={{ ...cell, textAlign: "center" }}>{w.calc}</td>
                  <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>{w.final}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: "9px", color: "#444", margin: "2px 0 8px" }}>Food safety risk, compliance risk, operational impact and brand impact are each scored 1–5 (scale below). Calculated weight = total ÷ {scheme.weightDivisor} × 100, rounded to the final weight.</div>

          <table style={tbl}>
            <colgroup><col style={{ width: "8%" }} /><col /><col /><col /><col /></colgroup>
            <thead>
              <tr><th style={th}>Score</th><th style={th}>Food Safety Risk</th><th style={th}>Compliance Risk</th><th style={th}>Operational Impact</th><th style={th}>Brand Impact</th></tr>
            </thead>
            <tbody>
              {RISK_SCALE.map((r) => (
                <tr key={r.s}>
                  <td style={{ ...cell, textAlign: "center", fontWeight: "bold" }}>{r.s}</td>
                  <td style={cell}>{r.food}</td><td style={cell}>{r.comp}</td><td style={cell}>{r.op}</td><td style={cell}>{r.brand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <table style={tbl}>
            <colgroup><col style={{ width: "34%" }} /><col /><col style={{ width: "14%" }} /></colgroup>
            <thead><tr><th style={th}>KPI</th><th style={th}>Rating on the quarter&apos;s average</th><th style={th}>Weight</th></tr></thead>
            <tbody>
              {scheme.kpis.map((k) => (
                <tr key={k.key}>
                  <td style={{ ...cell, fontWeight: "bold" }}>{k.label}</td>
                  <td style={cell}>{k.ruleText}</td>
                  <td style={{ ...cell, textAlign: "center" }}>{Math.round(k.weight * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table style={{ ...tbl, marginTop: "8px" }}>
            <thead><tr><th colSpan={2} style={th}>Final Performance Rating Scale</th></tr>
              <tr><th style={th}>Score Range</th><th style={th}>Performance Level</th></tr></thead>
            <tbody>
              {PERF_LEVELS.map((l) => (
                <tr key={l.label}><td style={{ ...cell, textAlign: "center" }}>{l.range}</td><td style={{ ...cell, fontWeight: "bold" }}>{l.label}</td></tr>
              ))}
            </tbody>
          </table>

          <table style={{ ...tbl, marginTop: "8px" }}>
            <colgroup><col style={{ width: "18%" }} /><col /></colgroup>
            <tbody>
              <tr>
                <td colSpan={2} style={{ ...cell, fontWeight: "bold" }}>
                  {scheme.formulaText}
                </td>
              </tr>
              {[
                "Assign rating (1–5) for each KPI based on actual performance",
                "Multiply rating × weight",
                "Sum all weighted scores",
              ].map((s, i) => (
                <tr key={i}><td style={{ ...cell, fontWeight: "bold" }}>Step {i + 1}</td><td style={cell}>{s}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function PerformancePrint({ scheme }: { scheme: PerfScheme }) {
  return (
    <Suspense fallback={null}>
      <PerformancePrintInner scheme={scheme} />
    </Suspense>
  );
}

const tbl: React.CSSProperties = { width: "100%", borderCollapse: "collapse", tableLayout: "fixed" };
const cell: React.CSSProperties = { border: "1px solid #000", padding: "3px 5px", verticalAlign: "middle", wordBreak: "break-word" };
const th: React.CSSProperties = { ...cell, textAlign: "center", fontWeight: "bold", background: "#e8e8e8" };
