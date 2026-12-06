"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Gauge, Inbox, RefreshCw, Search, Users, X, ClipboardList } from "lucide-react";
import { QUESTIONNAIRES } from "@/config/questionnaires";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { lockedWarehouse } from "@/lib/warehouseAccess";
import { questionnaireResponsesApi, type QuestionnaireResponse } from "@/lib/api/training";

// Responses tab of /training/questionnaire: what people submitted through the
// public fill links (table qc_questionnaire_responses, read through
// GET /api/training/questionnaire-responses).
//
// Questionnaire, warehouse and dates are filtered on the server; name/ID and
// stage are filtered here so typing is instant.

/** Scored questionnaires (Q1–Q4) answer every question 1–4. */
const SCALE_MAX = 4;

/** "पूर्व-प्रशिक्षण मूल्यांकन (Before Training)" → "Before Training". */
const stageLabel = (s: string) => s.match(/\(([^)]+)\)\s*$/)?.[1]?.trim() || s;

const fmtIST = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const configOf = (no: number) => QUESTIONNAIRES.find((q) => q.no === no);

/** Score as % of the maximum, for scored questionnaires only. */
const scorePct = (r: QuestionnaireResponse): number | null => {
  if (!configOf(r.questionnaire_no)?.scored) return null;
  if (typeof r.total_score !== "number" || !r.answer_count) return null;
  return Math.round((r.total_score / (r.answer_count * SCALE_MAX)) * 100);
};

const pctTone = (p: number) =>
  p >= 80 ? "bg-emerald-100 text-emerald-700" : p >= 60 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700";

// Every stage name used by any questionnaire, by its short label.
const ALL_STAGES = Array.from(
  new Set(QUESTIONNAIRES.flatMap((q) => q.stages ?? []).map(stageLabel))
);

interface Props {
  /** Open with this questionnaire selected (from a questionnaire box's "View responses"). */
  initialQuestionnaire?: number | null;
}

export default function QuestionnaireResponses({ initialQuestionnaire = null }: Props) {
  const locked = typeof window !== "undefined" ? lockedWarehouse() : null;

  const [qNo, setQNo] = useState<number | null>(initialQuestionnaire);
  const [warehouse, setWarehouse] = useState<string>(() =>
    typeof window === "undefined" ? "" : locked ?? getStoredWarehouse()
  );
  const [stage, setStage] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [records, setRecords] = useState<QuestionnaireResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const selectedQ = qNo ? configOf(qNo) : undefined;
  // Stage choices: the selected questionnaire's, or every stage when none is picked.
  const stageOptions = selectedQ ? (selectedQ.stages ?? []).map(stageLabel) : ALL_STAGES;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    questionnaireResponsesApi
      .list({
        questionnaire_no: qNo,
        warehouse: locked ?? (warehouse || null),
        date_from: dateFrom || null,
        date_to: dateTo || null,
      })
      .then((res) => {
        if (!cancelled) setRecords(res.records ?? []);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setRecords([]);
          setError(e instanceof Error ? e.message : "Could not load responses");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [qNo, warehouse, dateFrom, dateTo, reloadKey, locked]);

  // A stage the newly picked questionnaire does not have would hide everything.
  useEffect(() => {
    if (stage && !stageOptions.includes(stage)) setStage("");
  }, [stage, stageOptions]);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return records.filter((r) => {
      if (stage && (!r.stage || stageLabel(r.stage) !== stage)) return false;
      if (s && !r.username.toLowerCase().includes(s) && !r.unique_id.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [records, stage, search]);

  const people = useMemo(() => new Set(shown.map((r) => `${r.unique_id}|${r.warehouse}`)).size, [shown]);
  const avgPct = useMemo(() => {
    const ps = shown.map(scorePct).filter((p): p is number => p !== null);
    return ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : null;
  }, [shown]);

  const filtersOn = !!(qNo || stage || search || dateFrom || dateTo || (!locked && warehouse));
  const clearFilters = () => {
    setQNo(null);
    setStage("");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    if (!locked) setWarehouse("");
  };

  const rowKey = (r: QuestionnaireResponse) => `${r.row_id}-${r.questionnaire_no}-${r.stage ?? ""}`;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* ── Filters ── */}
      <div className="surface-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <label className="lg:col-span-2">
            <span className="block text-xs font-semibold text-ink-500 mb-1">Questionnaire</span>
            <select
              value={qNo ?? ""}
              onChange={(e) => setQNo(e.target.value ? Number(e.target.value) : null)}
              className="input-base text-sm"
            >
              <option value="">All questionnaires</option>
              {QUESTIONNAIRES.map((q) => (
                <option key={q.no} value={q.no}>
                  Q{q.no}. {q.title}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-xs font-semibold text-ink-500 mb-1">Stage</span>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              disabled={!stageOptions.length}
              className="input-base text-sm disabled:opacity-50"
              title={!stageOptions.length ? "This questionnaire is answered once — no before/after stage" : undefined}
            >
              <option value="">{stageOptions.length ? "All stages" : "No stages"}</option>
              {stageOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-xs font-semibold text-ink-500 mb-1">Warehouse</span>
            {locked ? (
              <div className="input-base text-sm bg-cream-200 cursor-not-allowed">{locked}</div>
            ) : (
              <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="input-base text-sm">
                <option value="">Both warehouses</option>
                <option value="A185">A185</option>
                <option value="W202">W202</option>
              </select>
            )}
          </label>

          <label>
            <span className="block text-xs font-semibold text-ink-500 mb-1">From</span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="input-base text-sm"
            />
          </label>

          <label>
            <span className="block text-xs font-semibold text-ink-500 mb-1">To</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="input-base text-sm"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or ID"
              className="input-base text-sm pl-9"
            />
          </div>
          <div className="flex gap-2">
            {filtersOn && (
              <button type="button" onClick={clearFilters} className="btn-ghost text-xs inline-flex items-center gap-1.5">
                <X className="w-3.5 h-3.5" /> Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              disabled={loading}
              className="btn-outline text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* ── Summary ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: ClipboardList, label: "Responses", value: loading ? "…" : String(shown.length) },
          { icon: Users, label: "People", value: loading ? "…" : String(people) },
          {
            icon: Gauge,
            label: "Average score",
            value: loading ? "…" : avgPct === null ? "—" : `${avgPct}%`,
            hint: "Scored questionnaires (Q1–Q4) only",
          },
        ].map(({ icon: Icon, label, value, hint }) => (
          <div key={label} className="surface-card p-3 sm:p-4 flex items-center gap-3" title={hint}>
            <span className="hidden sm:flex shrink-0 w-10 h-10 rounded-xl bg-cream-200 text-ink-500 items-center justify-center">
              <Icon className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-ink-400">{label}</span>
              <span className="block text-lg font-bold text-ink-600 tabular-nums">{value}</span>
            </span>
          </div>
        ))}
      </div>

      {/* ── List ── */}
      <div className="surface-card overflow-hidden">
        {error ? (
          <div className="p-6 text-sm text-rose-600">
            {error}{" "}
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="underline font-semibold">
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="p-4 space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-10" />
            ))}
          </div>
        ) : !shown.length ? (
          <div className="p-10 text-center text-ink-400">
            <Inbox className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm font-semibold">No responses</p>
            <p className="text-xs mt-1">
              {filtersOn ? "Nothing matches these filters." : "Nobody has filled a questionnaire yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream-200 text-ink-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="w-8" />
                  <th className="px-3 py-2.5 text-left font-semibold">Submitted (IST)</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Name</th>
                  <th className="px-3 py-2.5 text-left font-semibold">ID</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Warehouse</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Questionnaire</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Stage</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Score</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const key = rowKey(r);
                  const isOpen = open === key;
                  const pct = scorePct(r);
                  const title = configOf(r.questionnaire_no)?.title ?? r.questionnaire_title ?? "";
                  return (
                    <Fragment key={key}>
                      <tr
                        onClick={() => setOpen(isOpen ? null : key)}
                        className={`border-t border-cream-300 cursor-pointer hover:bg-cream-100 ${isOpen ? "bg-brand-50" : ""}`}
                        aria-expanded={isOpen}
                      >
                        <td className="pl-3 text-ink-400">
                          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap tabular-nums text-ink-500">{fmtIST(r.submitted_at)}</td>
                        <td className="px-3 py-2.5 font-semibold text-ink-600">{r.username}</td>
                        <td className="px-3 py-2.5 text-ink-500">{r.unique_id}</td>
                        <td className="px-3 py-2.5 text-ink-500">{r.warehouse}</td>
                        <td className="px-3 py-2.5 text-ink-600 max-w-xs">
                          <span className="line-clamp-1" title={title}>
                            <span className="text-brand-500 font-semibold mr-1">Q{r.questionnaire_no}.</span>
                            {title}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-500 whitespace-nowrap">{r.stage ? stageLabel(r.stage) : "—"}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {pct !== null ? (
                            <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${pctTone(pct)}`}>
                              {r.total_score}/{r.answer_count * SCALE_MAX} · {pct}%
                            </span>
                          ) : (
                            <span className="text-xs text-ink-400">{r.answer_count} answers</span>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-cream-50">
                          <td />
                          <td colSpan={7} className="px-3 pb-4 pt-1">
                            <ResponseAnswers response={r} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/** The answers of one submission, grouped under their section headings. */
function ResponseAnswers({ response }: { response: QuestionnaireResponse }) {
  if (!response.answers.length) return <p className="text-xs text-ink-400">No answers saved.</p>;
  let lastSection: string | undefined;
  return (
    <ol className="space-y-2 animate-fade-in">
      {response.answers.map((a, i) => {
        const heading = a.section && a.section !== lastSection ? a.section : null;
        lastSection = a.section;
        return (
          <li key={i}>
            {heading && <p className="text-xs font-bold text-ink-600 mt-3 mb-1.5">{heading}</p>}
            <div className="rounded-lg border border-cream-300 bg-white/60 px-3 py-2">
              <p className="text-xs text-ink-500">
                <span className="font-semibold text-brand-500 mr-1">{a.no}.</span>
                {a.question}
              </p>
              <p className="text-sm font-semibold text-ink-600 mt-1">{a.answer}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
