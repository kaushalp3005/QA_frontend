"use client";
/*
 * IPQC record — read-only view, one tab per item (article).
 *
 * The tab bar and the swipeable card strip stay in sync: tap a tab, press
 * ‹ / ›, or swipe the card sideways to move to the next item. Each item has a
 * Copy button that puts a WhatsApp-ready text summary of that item on the
 * clipboard. Editing lives at /documentations/ipqc/edit.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Download,
  Loader2,
  Pencil,
  Printer,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import Navbar from "@/components/Navbar";
import { ipqc } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { useDocEditBlocked } from "@/lib/useFormRestrictions";
import { downloadRecord, printRecord } from "@/lib/printRecord";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import { LABEL_CHECK_PARAMS, SENSORY_PARAMS, getPhysicalParams, type Parameter } from "@/lib/constant";
import type { IPQCCheckItem, IPQCRecord, Session } from "@/types";

// Same keys as IPQCForm's chemical section.
const CHEMICAL_PARAMS: Parameter[] = [
  { key: "moisture", label: "Moisture" },
  { key: "salt", label: "Salt" },
];

const CATEGORY_LABELS: Record<string, string> = { dates: "Dates", seeds: "Seeds", nuts: "Nuts", other: "Other" };

/** One item of the record, normalised (old single-item records included). */
interface Item {
  check_time: string;
  floor: string;
  item_description: string;
  customer: string;
  batch_number: string;
  /** dates | seeds | nuts | other — picks the physical parameter labels. */
  raw_category: string;
  category: string;
  sensory: IPQCCheckItem[];
  physical: IPQCCheckItem[];
  labels: IPQCCheckItem[];
  chemical: IPQCCheckItem[];
  seal_ok: boolean;
  verdict: "accept" | "reject" | "";
  remark: string;
  checked_by: string;
  verified_by: string;
}

/** A checked parameter, ready to show: its label, value and remark. */
interface Line {
  label: string;
  value?: string;
  remark?: string;
}

function itemsOf(record: IPQCRecord): Item[] {
  const base = (a: any): Item => ({
    check_time: a.check_time || record.check_time || "",
    floor: a.floor || record.floor || "",
    item_description: a.item_description || "",
    customer: a.customer || "",
    batch_number: a.batch_number || "",
    raw_category: a.physical_category || "other",
    category:
      a.physical_category === "other" && a.physical_category_other
        ? a.physical_category_other
        : CATEGORY_LABELS[a.physical_category] || a.physical_category || "",
    sensory: a.sensory_evaluation || [],
    physical: a.physical_parameters || [],
    labels: a.label_check || [],
    chemical: a.chemical_parameter || [],
    seal_ok: a.seal_check ?? true,
    verdict: a.verdict === "reject" || a.verdict === "" ? a.verdict : "accept",
    remark: a.overall_remark || "",
    checked_by: a.checked_by || record.checked_by || "",
    verified_by: a.verified_by || record.verified_by || record.approved_by || "",
  });
  if (record.articles?.length) return record.articles.map(base);
  return [base(record)];
}

const labelFor = (params: Parameter[], key: string) => params.find((p) => p.key === key)?.label || key;

/** "OK" is the form's default remark, so it adds nothing when shown. */
const usefulRemark = (r?: string) => (r && r.trim() && r.trim().toUpperCase() !== "OK" ? r.trim() : undefined);

function sensoryLines(item: Item): Line[] {
  return item.sensory
    .filter((i) => i.checked)
    .map((i) => {
      // "Other" stores its own name in the remark as "Name: remark".
      if (i.parameter === "other" && i.remark) {
        const at = i.remark.indexOf(": ");
        return at > -1
          ? { label: i.remark.slice(0, at), remark: usefulRemark(i.remark.slice(at + 2)) }
          : { label: i.remark };
      }
      return { label: labelFor(SENSORY_PARAMS, i.parameter), remark: usefulRemark(i.remark) };
    });
}

function physicalLines(item: Item): Line[] {
  const params = getPhysicalParams(item.raw_category);
  return item.physical
    .filter((i) => i.checked)
    .map((i) => {
      const v = (i.value || "").trim();
      // Values are percentages, except Count, which is a number of pieces.
      const value = v ? (i.parameter === "count" || v.endsWith("%") ? v : `${v}%`) : undefined;
      return { label: labelFor(params, i.parameter), value, remark: usefulRemark(i.remark) };
    });
}

const simpleLines = (items: IPQCCheckItem[], params: Parameter[]): Line[] =>
  items
    .filter((i) => i.checked)
    .map((i) => ({ label: labelFor(params, i.parameter), value: i.value?.trim() || undefined, remark: usefulRemark(i.remark) }));

function fmtDate(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso || "";
}

function fmtTime(hhmm?: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
  if (!m) return hhmm || "";
  const h = Number(m[1]);
  return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

const lineText = (l: Line) => `${l.label}${l.value ? `: ${l.value}` : ""}${l.remark ? ` (${l.remark})` : ""}`;

/** The item as one WhatsApp-ready message (*bold* is WhatsApp's own markup). */
function itemMessage(record: IPQCRecord, item: Item, index: number, total: number): string {
  const out: string[] = [];
  out.push(`*IPQC ${record.ipqc_no}*${total > 1 ? ` · Item ${index + 1} of ${total}` : ""}`);
  const when = [fmtDate(record.check_date), fmtTime(item.check_time)].filter(Boolean).join(", ");
  if (when) out.push(`Date: ${when}`);
  if (item.floor) out.push(`Floor: ${item.floor}`);
  out.push("");
  out.push(`*Item:* ${item.item_description || "—"}`);
  if (item.customer) out.push(`*Customer:* ${item.customer}`);
  if (item.batch_number) out.push(`*Batch No:* ${item.batch_number}`);
  if (item.category) out.push(`*Category:* ${item.category}`);

  const block = (title: string, lines: Line[]) => {
    if (!lines.length) return;
    out.push("");
    out.push(`*${title}*`);
    lines.forEach((l) => out.push(`✅ ${lineText(l)}`));
  };
  block("Sensory Evaluation", sensoryLines(item));
  block("Physical Parameters", physicalLines(item));
  block("Label Check", simpleLines(item.labels, LABEL_CHECK_PARAMS));
  block("Chemical Parameters", simpleLines(item.chemical, CHEMICAL_PARAMS));

  out.push("");
  out.push(`*Seal Check:* ${item.seal_ok ? "OK" : "NOT OK"}`);
  out.push(`*Verdict:* ${item.verdict === "accept" ? "✅ ACCEPT" : item.verdict === "reject" ? "❌ REJECT" : "⏳ PENDING"}`);
  if (item.remark) out.push(`*Remark:* ${item.remark}`);
  const people = [
    item.checked_by && `Checked by: ${item.checked_by}`,
    item.verified_by && `Verified by: ${item.verified_by}`,
  ].filter(Boolean);
  if (people.length) {
    out.push("");
    out.push(people.join(" | "));
  }
  return out.join("\n");
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / plain-http pages: fall back to a hidden textarea.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function CheckBlock({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">
        {title} <span className="font-semibold text-ink-300">· {lines.length}</span>
      </h3>
      {lines.length ? (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {lines.map((l, i) => (
            <li
              key={`${l.label}-${i}`}
              className="flex items-start gap-2 rounded-lg border border-success-200 bg-success-50/60 px-2.5 py-1.5 text-sm"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-600" />
              <span className="min-w-0">
                <span className="font-medium text-ink-600">{l.label}</span>
                {l.value && <span className="ml-1 font-semibold text-ink-600">: {l.value}</span>}
                {l.remark && <span className="block text-xs text-ink-400">{l.remark}</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-300">Nothing checked</p>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{label}</dt>
      <dd className="truncate text-sm font-semibold text-ink-600" title={value}>
        {value || "—"}
      </dd>
    </div>
  );
}

function ItemCard({ record, item, index, total }: { record: IPQCRecord; item: Item; index: number; total: number }) {
  const [copied, setCopied] = useState(false);
  const accept = item.verdict === "accept";
  const pending = item.verdict === "";

  const copy = async () => {
    const ok = await copyText(itemMessage(record, item, index, total));
    if (ok) {
      setCopied(true);
      toast.success(`Item ${index + 1} copied — paste it in WhatsApp`);
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Could not copy. Select the text and copy it manually.");
    }
  };

  return (
    <article className="surface-card overflow-hidden">
      {/* Item header */}
      <div className="flex flex-col gap-3 border-b border-cream-300 bg-cream-100/60 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            Item {index + 1} of {total}
            {item.check_time && ` · ${fmtTime(item.check_time)}`}
          </p>
          <h2 className="text-base font-bold leading-snug text-ink-600 sm:text-lg">{item.item_description || "—"}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-white ${
              pending ? "bg-warning-600" : accept ? "bg-success-600" : "bg-danger-600"
            }`}
          >
            {accept ? <Check className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
            {pending ? "PENDING" : accept ? "ACCEPT" : "REJECT"}
          </span>
          <button
            type="button"
            onClick={copy}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${
              copied ? "bg-success-600" : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="space-y-5 p-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          <Fact label="Customer" value={item.customer} />
          <Fact label="Batch No" value={item.batch_number} />
          <Fact label="Category" value={item.category} />
          <Fact label="Floor" value={item.floor} />
        </dl>

        <CheckBlock title="Sensory Evaluation" lines={sensoryLines(item)} />
        <CheckBlock title="Physical Parameters" lines={physicalLines(item)} />
        <CheckBlock title="Label Check" lines={simpleLines(item.labels, LABEL_CHECK_PARAMS)} />
        {item.chemical.some((c) => c.checked) && (
          <CheckBlock title="Chemical Parameters" lines={simpleLines(item.chemical, CHEMICAL_PARAMS)} />
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
              item.seal_ok ? "border-success-200 bg-success-50 text-success-700" : "border-danger-200 bg-danger-50 text-danger-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4" /> Seal Check: {item.seal_ok ? "OK" : "NOT OK"}
          </div>
          <div className="rounded-lg border border-cream-300 bg-cream-50 px-3 py-2 text-sm">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Remark</span>
            <p className="text-ink-600">{item.remark || "—"}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-t border-cream-200 pt-3">
          <Fact label="Checked by" value={item.checked_by} />
          <Fact label="Verified by" value={item.verified_by} />
        </dl>
      </div>
    </article>
  );
}

function ViewContent() {
  const router = useRouter();
  // Editing saved Documentation records is for admins (qc_users.is_super_admin).
  const editBlocked = useDocEditBlocked("ipqc");
  const searchParams = useSearchParams();
  const ipqcNo = searchParams.get("id");

  const [record, setRecord] = useState<IPQCRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const session = getSession() as Session | null;
    if (!session) {
      router.push("/");
      return;
    }
    if (!ipqcNo) {
      setLoading(false);
      return;
    }
    ipqc
      .get(ipqcNo, getStoredWarehouse())
      .then(setRecord)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [ipqcNo, router]);

  const items = useMemo(() => (record ? itemsOf(record) : []), [record]);

  /** Move to item `i`: scroll the card strip there and select its tab. */
  const goTo = useCallback((i: number) => {
    const strip = stripRef.current;
    if (!strip) return;
    const clamped = Math.max(0, Math.min(i, strip.children.length - 1));
    strip.scrollTo({ left: clamped * strip.clientWidth, behavior: "smooth" });
    setActive(clamped);
  }, []);

  // Swiping the strip selects the item it lands on.
  const onScroll = () => {
    const strip = stripRef.current;
    if (!strip || !strip.clientWidth) return;
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    if (i !== active) setActive(i);
  };

  // Keep the active tab visible in the tab bar.
  useEffect(() => {
    tabsRef.current
      ?.querySelector<HTMLElement>(`[data-tab="${active}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  // ← / → keys move between items.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") goTo(active + 1);
      if (e.key === "ArrowLeft") goTo(active - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, goTo]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-ink-400">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  if (!ipqcNo || !record) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">Record not found</div>
      </div>
    );
  }

  const accepted = items.filter((i) => i.verdict === "accept").length;
  const undecided = items.filter((i) => i.verdict === "").length;

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Record header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => router.push("/documentations/ipqc")}
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-ink-400 hover:text-brand-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> IPQC records
          </button>
          <h1 className="text-lg font-bold text-ink-600 sm:text-xl">IPQC {record.ipqc_no}</h1>
          <p className="text-sm text-ink-400">
            {fmtDate(record.check_date)}
            {record.floor && ` · ${record.floor}`}
            {record.factory_code && ` · ${record.factory_code}`}
            {` · ${items.length} item${items.length === 1 ? "" : "s"}`}
            {items.length > 1 && ` · ${accepted} accepted, ${items.length - accepted - undecided} rejected`}
            {undecided > 0 && ` · ${undecided} pending`}
          </p>
          {record.approved_by && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success-700">
              <Check className="h-3.5 w-3.5" /> Approved by {record.approved_by}
              {record.approved_at && ` on ${fmtDate(record.approved_at)}`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!editBlocked && (
            <button
              type="button"
              onClick={() => router.push(`/documentations/ipqc/edit?id=${encodeURIComponent(record.ipqc_no)}`)}
              className="btn-outline !px-3 !py-2 text-sm"
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
          )}
          <button type="button" onClick={() => printRecord(record as any)} className="btn-outline !px-3 !py-2 text-sm">
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" onClick={() => downloadRecord(record as any)} className="btn-outline !px-3 !py-2 text-sm">
            <Download className="h-4 w-4" /> Download
          </button>
        </div>
      </div>

      {/* Item tabs */}
      {items.length > 1 && (
        <div className="sticky top-0 z-10 -mx-3 mb-3 flex items-center gap-1.5 bg-slate-50/95 px-3 py-2 backdrop-blur sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => goTo(active - 1)}
            disabled={active === 0}
            aria-label="Previous item"
            className="shrink-0 rounded-lg border border-cream-300 bg-white p-2 text-ink-500 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div ref={tabsRef} role="tablist" className="flex flex-1 gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]">
            {items.map((it, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                data-tab={i}
                aria-selected={i === active}
                onClick={() => goTo(i)}
                className={`flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                  i === active
                    ? "border-brand-500 bg-brand-500 text-white"
                    : "border-cream-300 bg-white text-ink-600 hover:border-brand-400"
                }`}
                title={it.item_description}
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    it.verdict === "accept" ? (i === active ? "bg-white" : "bg-success-500") : it.verdict === "reject" ? "bg-danger-500" : "bg-warning-500"
                  }`}
                />
                <span className="truncate">
                  {i + 1}. {it.item_description || "Item"}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            disabled={active === items.length - 1}
            aria-label="Next item"
            className="shrink-0 rounded-lg border border-cream-300 bg-white p-2 text-ink-500 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Swipeable item cards: one per screen width, snapping into place. */}
      <div
        ref={stripRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory items-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((it, i) => (
          <div key={i} className="w-full shrink-0 snap-start snap-always px-0.5" aria-hidden={i !== active}>
            <ItemCard record={record} item={it} index={i} total={items.length} />
          </div>
        ))}
      </div>

      {items.length > 1 && (
        <p className="mt-3 text-center text-xs text-ink-400">
          Swipe sideways or use ‹ › to see the next item · {active + 1} / {items.length}
        </p>
      )}
    </div>
  );
}

export default function ViewIPQCPage() {
  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Navbar />
      <Suspense
        fallback={
          <div className="flex items-center justify-center gap-2 py-16 text-ink-400">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading…
          </div>
        }
      >
        <ViewContent />
      </Suspense>
    </div>
  );
}
