"use client";
/*
 * IPQC record — read-only view, one card per item (article).
 *
 * A record can hold hundreds of items across several floors, so they are
 * indexed floor → product → check time (a side panel on desktop, a fold-out
 * list on phones). Pick a check time, press ‹ / › (or the arrow keys), or
 * swipe the card sideways to move between items. Each item has a Copy button
 * that puts a WhatsApp-ready text summary of that item on the clipboard.
 * Editing lives at /documentations/ipqc/edit.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Clock,
  Download,
  Eye,
  FlaskConical,
  ListTree,
  Loader2,
  Pencil,
  Printer,
  Ruler,
  ShieldCheck,
  Tag,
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
      // Numeric values are percentages, except Count, which is a number of
      // pieces; text such as "NO" or "16/100GMS" is shown as entered.
      const value = v ? (i.parameter !== "count" && /^\d+(\.\d+)?$/.test(v) ? `${v}%` : v) : undefined;
      return { label: labelFor(params, i.parameter), value, remark: usefulRemark(i.remark) };
    });
}

const simpleLines = (items: IPQCCheckItem[], params: Parameter[]): Line[] =>
  items
    .filter((i) => i.checked)
    .map((i) => ({ label: labelFor(params, i.parameter), value: i.value?.trim() || undefined, remark: usefulRemark(i.remark) }));

function fmtDate(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || "";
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

/** Verdict as a coloured pill: ACCEPT green, REJECT red, PENDING amber. */
function VerdictBadge({ verdict, size = "md" }: { verdict: Item["verdict"]; size?: "sm" | "md" }) {
  const accept = verdict === "accept";
  const pending = verdict === "";
  const tone = pending
    ? "bg-warning-100 text-warning-800 border-warning-200"
    : accept
      ? "bg-success-100 text-success-700 border-success-200"
      : "bg-danger-100 text-danger-700 border-danger-200";
  const Icon = pending ? Clock : accept ? Check : XCircle;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-bold ${tone} ${
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {pending ? "PENDING" : accept ? "ACCEPT" : "REJECT"}
    </span>
  );
}

const verdictDot = (v: Item["verdict"]) => (v === "accept" ? "bg-success-500" : v === "reject" ? "bg-danger-500" : "bg-warning-500");

function CheckBlock({ title, icon: Icon, lines }: { title: string; icon: typeof Check; lines: Line[] }) {
  return (
    <section className="rounded-xl border border-cream-300 bg-white/60">
      <h3 className="flex items-center gap-2 border-b border-cream-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-500">
        <Icon className="h-3.5 w-3.5 text-brand-500" />
        {title}
        <span className="ml-auto rounded-full bg-cream-100 px-2 py-0.5 text-[10px] font-semibold text-ink-400">
          {lines.length} checked
        </span>
      </h3>
      {lines.length ? (
        <ul className="grid gap-1.5 p-2.5 sm:grid-cols-2">
          {lines.map((l, i) => (
            <li
              key={`${l.label}-${i}`}
              className="flex items-start gap-2 rounded-lg border border-success-200 bg-success-50/60 px-2.5 py-1.5 text-sm"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-600" />
              <span className="min-w-0 flex-1">
                <span className="font-medium text-ink-600 break-words">{l.label}</span>
                {l.remark && <span className="block text-xs text-ink-400 break-words">{l.remark}</span>}
              </span>
              {l.value && (
                <span className="max-w-[45%] shrink-0 break-words rounded-md bg-white px-1.5 py-0.5 text-right text-xs font-bold text-ink-600 ring-1 ring-cream-300">
                  {l.value}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-3 text-sm text-ink-300">Nothing checked</p>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{label}</dt>
      <dd className="break-words text-sm font-semibold text-ink-600">{value || "—"}</dd>
    </div>
  );
}

function ItemCard({ record, item, index, total }: { record: IPQCRecord; item: Item; index: number; total: number }) {
  const [copied, setCopied] = useState(false);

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
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            <span>Item {index + 1} of {total}</span>
            {item.floor && <span>· {item.floor}</span>}
            {item.check_time && (
              <span className="inline-flex items-center gap-0.5">
                · <Clock className="h-3 w-3" /> {fmtTime(item.check_time)}
              </span>
            )}
          </p>
          <h2 className="break-words text-base font-bold leading-snug text-ink-600 sm:text-lg">{item.item_description || "—"}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <VerdictBadge verdict={item.verdict} />
          <button
            type="button"
            onClick={copy}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors ${
              copied ? "bg-success-600" : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-cream-100/50 p-3 md:grid-cols-4">
          <Fact label="Customer" value={item.customer} />
          <Fact label="Batch No" value={item.batch_number} />
          <Fact label="Category" value={item.category} />
          <Fact label="Floor" value={item.floor} />
        </dl>

        <CheckBlock title="Sensory Evaluation" icon={Eye} lines={sensoryLines(item)} />
        <CheckBlock title="Physical Parameters" icon={Ruler} lines={physicalLines(item)} />
        <CheckBlock title="Label Check" icon={Tag} lines={simpleLines(item.labels, LABEL_CHECK_PARAMS)} />
        {item.chemical.some((c) => c.checked) && (
          <CheckBlock title="Chemical Parameters" icon={FlaskConical} lines={simpleLines(item.chemical, CHEMICAL_PARAMS)} />
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
              item.seal_ok ? "border-success-200 bg-success-50 text-success-700" : "border-danger-200 bg-danger-50 text-danger-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" /> Seal Check:
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                item.seal_ok ? "bg-success-100 text-success-700" : "bg-danger-100 text-danger-700"
              }`}
            >
              {item.seal_ok ? "OK" : "NOT OK"}
            </span>
          </div>
          <div className="rounded-lg border border-cream-300 bg-cream-50 px-3 py-2 text-sm">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Remark</span>
            <p className="break-words text-ink-600">{item.remark || "—"}</p>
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

/** Items of one product on one floor, earliest check first. */
interface ProductGroup {
  name: string;
  entries: { item: Item; pos: number }[];
}

interface FloorGroup {
  floor: string;
  products: ProductGroup[];
  count: number;
  rejected: number;
  pending: number;
}

const timeKey = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number.MAX_SAFE_INTEGER;
};

/**
 * Items grouped floor → product → check time. Floors follow the record's own
 * floor list (then any others in the order met); products are alphabetical.
 * `ordered` is the same items flattened in that order — the order the ‹ ›
 * buttons, swipes and "Item n of N" numbering follow.
 */
function groupItems(record: IPQCRecord, items: Item[]): { floors: FloorGroup[]; ordered: Item[] } {
  const floorOrder = (record.floor || "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  const byFloor = new Map<string, Map<string, Item[]>>();
  for (const it of items) {
    const floor = it.floor.trim();
    if (!byFloor.has(floor)) byFloor.set(floor, new Map());
    const products = byFloor.get(floor)!;
    const name = it.item_description.trim();
    if (!products.has(name)) products.set(name, []);
    products.get(name)!.push(it);
  }
  const rank = (f: string) => {
    const i = floorOrder.findIndex((o) => o.toLowerCase() === f.toLowerCase());
    return f === "" ? Number.MAX_SAFE_INTEGER : i === -1 ? floorOrder.length : i;
  };
  const floorNames = Array.from(byFloor.keys()).sort((a, b) => rank(a) - rank(b));

  const ordered: Item[] = [];
  const floors: FloorGroup[] = floorNames.map((floor) => {
    const products = Array.from(byFloor.get(floor)!.entries())
      .sort(([a], [b]) => (a || "￿").localeCompare(b || "￿", undefined, { sensitivity: "base" }))
      .map(([name, list]) => ({
        name,
        entries: [...list]
          .sort((a, b) => timeKey(a.check_time) - timeKey(b.check_time))
          .map((item) => {
            ordered.push(item);
            return { item, pos: ordered.length - 1 };
          }),
      }));
    const all = products.flatMap((p) => p.entries);
    return {
      floor,
      products,
      count: all.length,
      rejected: all.filter((e) => e.item.verdict === "reject").length,
      pending: all.filter((e) => e.item.verdict === "").length,
    };
  });
  return { floors, ordered };
}

/** The floor → product → check-time index of a many-item record. */
function ItemNavigator({
  floors,
  active,
  onPick,
  navRef,
}: {
  floors: FloorGroup[];
  active: number;
  onPick: (pos: number) => void;
  navRef: React.RefObject<HTMLDivElement>;
}) {
  return (
    <div ref={navRef} className="max-h-[60vh] overflow-y-auto overscroll-contain lg:max-h-[calc(100dvh-9rem)]">
      {floors.map((f) => (
        <section key={f.floor || "—"} className="border-b border-cream-200 last:border-b-0">
          <h3 className="sticky top-0 z-[1] flex flex-wrap items-center gap-1.5 border-b border-cream-200 bg-cream-100 px-3 py-2 text-xs font-bold text-ink-600">
            <Building2 className="h-3.5 w-3.5 text-brand-500" />
            <span className="min-w-0 break-words">{f.floor || "No floor"}</span>
            <span className="font-semibold text-ink-400">· {f.count}</span>
            <span className="ml-auto flex gap-1">
              {f.rejected > 0 && (
                <span className="rounded-full bg-danger-100 px-1.5 py-0.5 text-[10px] font-bold text-danger-700">{f.rejected} rej</span>
              )}
              {f.pending > 0 && (
                <span className="rounded-full bg-warning-100 px-1.5 py-0.5 text-[10px] font-bold text-warning-800">{f.pending} pending</span>
              )}
            </span>
          </h3>
          <ul className="divide-y divide-cream-200">
            {f.products.map((p) => (
              <li key={p.name || "—"} className="px-3 py-2">
                <p className="mb-1.5 break-words text-xs font-semibold leading-snug text-ink-600">
                  {p.name || "Unnamed item"}
                  {p.entries.length > 1 && <span className="ml-1 font-normal text-ink-400">×{p.entries.length}</span>}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {p.entries.map(({ item, pos }) => {
                    const on = pos === active;
                    return (
                      <button
                        key={pos}
                        type="button"
                        data-pos={pos}
                        aria-current={on ? "true" : undefined}
                        onClick={() => onPick(pos)}
                        title={`Item ${pos + 1}${item.check_time ? ` · ${fmtTime(item.check_time)}` : ""}`}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          on ? "border-brand-500 bg-brand-500 text-white" : "border-cream-300 bg-white text-ink-600 hover:border-brand-400"
                        }`}
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${on && item.verdict === "accept" ? "bg-white" : verdictDot(item.verdict)}`} />
                        {item.check_time ? fmtTime(item.check_time) : `#${pos + 1}`}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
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
  // Phones: the floor/product index folds away above the card.
  const [navOpen, setNavOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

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

  const { floors, ordered } = useMemo(
    () => (record ? groupItems(record, itemsOf(record)) : { floors: [] as FloorGroup[], ordered: [] as Item[] }),
    [record],
  );
  const count = ordered.length;

  /** Select item `i`; bring the card's top back into view if it scrolled away. */
  const goTo = useCallback(
    (i: number, reveal = false) => {
      if (!count) return;
      const clamped = Math.max(0, Math.min(i, count - 1));
      setActive(clamped);
      const card = cardRef.current;
      if (card && (reveal || card.getBoundingClientRect().top < 0)) {
        card.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    },
    [count],
  );

  // Keep the active item visible inside the index (without scrolling the page).
  useEffect(() => {
    const box = navRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-pos="${active}"]`);
    if (!box || !el || !box.clientHeight) return;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < b.top + 40 || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 2;
  }, [active, navOpen, count]);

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

  // Swiping the card sideways moves to the next / previous item.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || count < 2) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(active + (dx < 0 ? 1 : -1));
  };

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

  const accepted = ordered.filter((i) => i.verdict === "accept").length;
  const rejected = ordered.filter((i) => i.verdict === "reject").length;
  const undecided = count - accepted - rejected;
  const current = ordered[Math.min(active, count - 1)];
  const many = count > 1;

  return (
    <div className={`mx-auto px-3 py-4 sm:px-6 sm:py-6 ${many ? "max-w-6xl" : "max-w-5xl"}`}>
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
          <h1 className="break-words text-lg font-bold text-ink-600 sm:text-xl">IPQC {record.ipqc_no}</h1>
          <p className="text-sm text-ink-400">
            {fmtDate(record.check_date)}
            {record.factory_code && ` · ${record.factory_code}`}
            {floors.length > 0 && ` · ${floors.length} floor${floors.length === 1 ? "" : "s"}`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full border border-cream-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-600">
              {count} item{count === 1 ? "" : "s"}
            </span>
            {accepted > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-100 px-2.5 py-0.5 text-xs font-semibold text-success-700">
                <Check className="h-3 w-3" /> {accepted} accepted
              </span>
            )}
            {rejected > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-danger-100 px-2.5 py-0.5 text-xs font-semibold text-danger-700">
                <XCircle className="h-3 w-3" /> {rejected} rejected
              </span>
            )}
            {undecided > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-100 px-2.5 py-0.5 text-xs font-semibold text-warning-800">
                <Clock className="h-3 w-3" /> {undecided} pending
              </span>
            )}
            {record.approved_by && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success-700 ring-1 ring-success-200">
                <ShieldCheck className="h-3.5 w-3.5" /> Approved by {record.approved_by}
                {record.approved_at && ` on ${fmtDate(record.approved_at)}`}
              </span>
            )}
          </div>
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

      {count === 0 ? (
        <div className="surface-card p-8 text-center text-sm text-ink-400">This record has no items.</div>
      ) : !many ? (
        <ItemCard record={record} item={current} index={0} total={1} />
      ) : (
        <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-5">
          {/* Floor → product → check-time index */}
          <aside className={`surface-card mb-3 overflow-hidden lg:sticky lg:top-4 lg:mb-0 lg:block ${navOpen ? "block" : "hidden"}`}>
            <div className="flex items-center justify-between gap-2 border-b border-cream-300 px-3 py-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-500">Items by floor</p>
              <p className="flex items-center gap-2 text-[10px] text-ink-400">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-success-500" /> Accept</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger-500" /> Reject</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning-500" /> Pending</span>
              </p>
            </div>
            <ItemNavigator
              floors={floors}
              active={active}
              navRef={navRef}
              onPick={(pos) => {
                setNavOpen(false);
                goTo(pos, typeof window !== "undefined" && window.innerWidth < 1024);
              }}
            />
          </aside>

          <div className="min-w-0">
            {/* Pager */}
            <div className="sticky top-0 z-10 -mx-3 mb-3 flex items-center gap-2 bg-slate-50/95 px-3 py-2 backdrop-blur sm:mx-0 sm:px-0">
              <button
                type="button"
                onClick={() => goTo(active - 1)}
                disabled={active === 0}
                aria-label="Previous item"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cream-300 bg-white text-ink-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setNavOpen((o) => !o)}
                aria-expanded={navOpen}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-cream-300 bg-white px-3 py-1.5 text-left lg:pointer-events-none"
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${verdictDot(current.verdict)}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-ink-600">{current.item_description || "Item"}</span>
                  <span className="block truncate text-[11px] text-ink-400">
                    {active + 1} / {count}
                    {current.floor && ` · ${current.floor}`}
                    {current.check_time && ` · ${fmtTime(current.check_time)}`}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-brand-600 lg:hidden">
                  <ListTree className="h-3.5 w-3.5" /> {navOpen ? "Hide" : "Browse"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => goTo(active + 1)}
                disabled={active === count - 1}
                aria-label="Next item"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cream-300 bg-white text-ink-500 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div ref={cardRef} className="scroll-mt-16" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
              <ItemCard key={active} record={record} item={current} index={active} total={count} />
            </div>

            <p className="mt-3 text-center text-xs text-ink-400">
              Swipe sideways, use ‹ › or pick a check time to see another item · {active + 1} / {count}
            </p>
          </div>
        </div>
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
