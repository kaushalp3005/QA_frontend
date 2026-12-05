"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, AlertTriangle, Loader2, Pencil, Plus, Search } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import WarehouseSelector, { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { docsApi } from "@/lib/api/documentations";
import CalendarEditor, { type CalendarItem, type CalendarRecord } from "@/components/training/CalendarEditor";

// Training Calendar (CFPLA.C7.F.03A): one record per warehouse per year
// (OCT–SEPT); the planned trainings are the record's `items` JSON array.

type Status = "done" | "overdue" | "current" | "planned";
type Filter = "all" | Status;

const MONTH_NAMES = ["JAN", "FEB", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCT", "NOV", "DEC"];

const fmtDate = (d?: string | null) => {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
};
const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
};
const periodLabel = (c: CalendarRecord) => {
  const s = new Date(c.period_start);
  const e = new Date(c.period_end);
  return `OCT ${s.getFullYear()} – SEPT ${e.getFullYear()}`;
};
const thisMonth = () => new Date().toISOString().slice(0, 7);

function statusOf(item: CalendarItem, now: string): Status {
  if (item.date_conducted) return "done";
  if (item.month < now) return "overdue";
  if (item.month === now) return "current";
  return "planned";
}

const STATUS_META: Record<Status, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  done: { label: "Conducted", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", Icon: CheckCircle2 },
  overdue: { label: "Not done", cls: "bg-red-50 text-red-700 ring-red-200", Icon: AlertTriangle },
  current: { label: "This month", cls: "bg-amber-50 text-amber-700 ring-amber-200", Icon: Clock },
  planned: { label: "Planned", cls: "bg-gray-50 text-gray-600 ring-gray-200", Icon: CalendarDays },
};

function StatusBadge({ item, now }: { item: CalendarItem; now: string }) {
  const s = statusOf(item, now);
  const { label, cls, Icon } = STATUS_META[s];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${cls}`}>
      <Icon className="w-3 h-3" />
      {s === "done" ? fmtDate(item.date_conducted) : label}
    </span>
  );
}

export default function TrainingCalendarPage() {
  const router = useRouter();
  const [warehouse, setWarehouse] = useState<string>("");
  const [calendars, setCalendars] = useState<CalendarRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  /** "new" = adding a calendar, "edit" = changing the selected one, null = viewing. */
  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const now = thisMonth();

  useEffect(() => {
    setWarehouse(getStoredWarehouse());
    const h = (e: Event) => {
      const w = (e as CustomEvent).detail?.warehouse;
      if (w) setWarehouse(w);
    };
    window.addEventListener("warehouseChanged", h);
    return () => window.removeEventListener("warehouseChanged", h);
  }, []);

  /** Load this warehouse's calendars; open `selectId`, else the year containing today, else the latest. */
  const load = useCallback(
    async (selectId?: number) => {
      if (!warehouse) return;
      setLoading(true);
      setError("");
      try {
        const rows = await docsApi.listAll("training-calendar", { warehouse });
        const list = (rows as CalendarRecord[])
          .map((r) => ({ ...r, items: Array.isArray(r.items) ? r.items : [] }))
          .sort((a, b) => b.period_start.localeCompare(a.period_start));
        setCalendars(list);
        const today = new Date().toISOString().slice(0, 10);
        const cur = list.find((c) => c.period_start.slice(0, 10) <= today && today <= c.period_end.slice(0, 10));
        const pick = list.find((c) => c.id === selectId) ?? cur ?? list[0];
        setSelectedId(pick?.id ?? null);
      } catch (e: any) {
        setError(e?.message || "Could not load the training calendar");
      } finally {
        setLoading(false);
      }
    },
    [warehouse]
  );

  useEffect(() => {
    setMode(null);
    load();
  }, [load]);

  const cal = calendars.find((c) => c.id === selectedId) ?? null;

  const stats = useMemo(() => {
    const s = { total: 0, done: 0, overdue: 0, current: 0, planned: 0 };
    for (const it of cal?.items ?? []) {
      s.total++;
      s[statusOf(it, now)]++;
    }
    return s;
  }, [cal, now]);

  // Items grouped by month, in calendar order, after filter + search.
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const items = (cal?.items ?? [])
      .filter((it) => filter === "all" || statusOf(it, now) === filter)
      .filter(
        (it) =>
          !q ||
          [it.topic, it.trainer, it.trainee, it.reference].some((v) => (v || "").toLowerCase().includes(q))
      )
      .sort((a, b) => a.month.localeCompare(b.month) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) {
      if (!map.has(it.month)) map.set(it.month, []);
      map.get(it.month)!.push(it);
    }
    return Array.from(map.entries());
  }, [cal, filter, search, now]);

  const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;

  const FILTERS: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: stats.total },
    { key: "done", label: "Conducted", count: stats.done },
    { key: "overdue", label: "Not done", count: stats.overdue },
    { key: "current", label: "This month", count: stats.current },
    { key: "planned", label: "Planned", count: stats.planned },
  ];

  return (
    <DashboardLayout>
      <div>
        <button
          onClick={() => router.push("/training")}
          className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-ink-500 hover:text-ink-700 hover:bg-cream-200 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Training
        </button>

        <PageHeader
          title="Training Calendar"
          subtitle="CFPLA.C7.F.03A — yearly training plan (October to September)"
          icon={CalendarDays}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <WarehouseSelector />
              {!mode && !loading && !error && (
                <>
                  {cal && (
                    <button type="button" onClick={() => setMode("edit")} className="btn-outline inline-flex items-center gap-2">
                      <Pencil className="w-4 h-4" /> Edit
                    </button>
                  )}
                  <button type="button" onClick={() => setMode("new")} className="btn-primary inline-flex items-center gap-2">
                    <Plus className="w-4 h-4" /> New calendar
                  </button>
                </>
              )}
            </div>
          }
        />

        {mode ? (
          <CalendarEditor
            key={`${mode}-${mode === "edit" ? cal?.id : "new"}`}
            warehouse={warehouse}
            calendar={mode === "edit" ? cal : null}
            existing={calendars}
            onCancel={() => setMode(null)}
            onSaved={(saved) => {
              setMode(null);
              setFilter("all");
              load(saved.id);
            }}
          />
        ) : loading ? (
          <div className="surface-card p-12 flex flex-col items-center gap-3 text-ink-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-sm">Loading calendar…</span>
          </div>
        ) : error ? (
          <div className="surface-card p-4 text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
        ) : !cal ? (
          <div className="surface-card p-12 text-center">
            <CalendarDays className="w-8 h-8 mx-auto text-ink-300 mb-2" />
            <p className="text-sm font-semibold text-ink-500">No training calendar for {warehouse}</p>
            <button type="button" onClick={() => setMode("new")} className="btn-primary inline-flex items-center gap-2 mt-4">
              <Plus className="w-4 h-4" /> Create calendar
            </button>
          </div>
        ) : (
          <>
            {/* Year picker + document box */}
            <div className="surface-card p-4 sm:p-5 mb-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-ink-400 mb-2">For Year</p>
                  <div className="flex flex-wrap gap-2">
                    {calendars.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(c.id);
                          setFilter("all");
                        }}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition ${
                          c.id === cal.id
                            ? "bg-brand-500 text-white border-brand-500 shadow-soft"
                            : "bg-white text-ink-600 border-cream-300 hover:bg-cream-100"
                        }`}
                      >
                        {periodLabel(c)}
                      </button>
                    ))}
                  </div>
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-1.5 text-xs">
                  {[
                    ["Document No", cal.document_no],
                    ["Issue No", cal.issue_no],
                    ["Issue Date", fmtDate(cal.issue_date)],
                    ["Revision", `${cal.revision_no ?? "-"} · ${fmtDate(cal.revision_date) || "-"}`],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-ink-400">{k}</dt>
                      <dd className="font-semibold text-ink-600 font-mono">{v || "-"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Progress */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="surface-card p-4">
                <p className="text-xs text-ink-400 font-medium">Planned trainings</p>
                <p className="text-2xl font-bold text-ink-600 mt-1">{stats.total}</p>
              </div>
              <div className="surface-card p-4">
                <p className="text-xs text-ink-400 font-medium">Conducted</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">
                  {stats.done} <span className="text-sm font-semibold text-ink-400">({pct}%)</span>
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-cream-200 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="surface-card p-4">
                <p className="text-xs text-ink-400 font-medium">Not done (past months)</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{stats.overdue}</p>
              </div>
              <div className="surface-card p-4">
                <p className="text-xs text-ink-400 font-medium">Due this month</p>
                <p className="text-2xl font-bold text-amber-700 mt-1">{stats.current}</p>
              </div>
            </div>

            {/* Filters */}
            <div className="surface-card p-3 sm:p-4 mb-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      filter === f.key
                        ? "bg-ink-600 text-white border-ink-600"
                        : "bg-white text-ink-500 border-cream-300 hover:bg-cream-100"
                    }`}
                  >
                    {f.label} <span className="opacity-70">{f.count}</span>
                  </button>
                ))}
              </div>
              <div className="relative md:ml-auto md:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-300" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search topic, trainer, trainee…"
                  className="input-base pl-9 w-full"
                />
              </div>
            </div>

            {groups.length === 0 ? (
              <div className="surface-card p-10 text-center text-sm text-ink-400">No trainings match.</div>
            ) : (
              <>
                {/* Desktop: the paper table */}
                <div className="hidden md:block surface-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-sm">
                      <thead>
                        <tr className="bg-cream-100 text-left text-[11px] font-bold uppercase tracking-wider text-ink-500">
                          <th className="px-3 py-2.5 w-28">Month</th>
                          <th className="px-3 py-2.5">Topic</th>
                          <th className="px-3 py-2.5 w-44">Trainer</th>
                          <th className="px-3 py-2.5 w-48">Trainee</th>
                          <th className="px-3 py-2.5 w-48">Reference</th>
                          <th className="px-3 py-2.5 w-32">Date conducted</th>
                          <th className="px-3 py-2.5 w-28">Sign of FSTL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groups.map(([month, items]) =>
                          items.map((it, i) => (
                            <tr
                              key={`${month}-${i}`}
                              className={`align-top ${i === 0 ? "border-t-2 border-cream-300" : "border-t border-cream-200"} ${
                                month === now ? "bg-amber-50/40" : ""
                              }`}
                            >
                              {i === 0 && (
                                <td rowSpan={items.length} className="px-3 py-2.5 font-bold text-ink-600 bg-cream-50 border-r border-cream-200">
                                  {monthLabel(month)}
                                  {month === now && (
                                    <span className="block mt-1 text-[10px] font-semibold text-amber-700">Current</span>
                                  )}
                                </td>
                              )}
                              <td className="px-3 py-2.5 text-ink-700 font-medium">{it.topic}</td>
                              <td className="px-3 py-2.5 text-ink-500">{it.trainer || "-"}</td>
                              <td className="px-3 py-2.5 text-ink-500">{it.trainee || "-"}</td>
                              <td className="px-3 py-2.5 text-ink-500">{it.reference || "-"}</td>
                              <td className="px-3 py-2.5"><StatusBadge item={it} now={now} /></td>
                              <td className="px-3 py-2.5 text-ink-500">{it.fstl_sign || ""}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Phone: month sections with cards */}
                <div className="md:hidden space-y-4">
                  {groups.map(([month, items]) => (
                    <section key={month}>
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink-500 mb-2 px-1">
                        {monthLabel(month)}
                        {month === now && <span className="text-amber-700 normal-case tracking-normal">· current</span>}
                        <span className="ml-auto font-semibold text-ink-300">{items.length}</span>
                      </h3>
                      <div className="space-y-2">
                        {items.map((it, i) => (
                          <div key={i} className="surface-card p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-ink-700 leading-snug">{it.topic}</p>
                              <StatusBadge item={it} now={now} />
                            </div>
                            <dl className="mt-2 grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1 text-xs">
                              <dt className="text-ink-400">Trainer</dt>
                              <dd className="text-ink-600">{it.trainer || "-"}</dd>
                              <dt className="text-ink-400">Trainee</dt>
                              <dd className="text-ink-600">{it.trainee || "-"}</dd>
                              <dt className="text-ink-400">Reference</dt>
                              <dd className="text-ink-600">{it.reference || "-"}</dd>
                              {it.fstl_sign && (
                                <>
                                  <dt className="text-ink-400">FSTL sign</dt>
                                  <dd className="text-ink-600">{it.fstl_sign}</dd>
                                </>
                              )}
                            </dl>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </>
            )}

            {cal.footer_note && <p className="mt-4 text-xs text-ink-400 px-1">{cal.footer_note}</p>}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
