"use client";
import { useState, useEffect } from "react";
import { dropdown as dropdownApi, sku as skuApi } from "@/lib/api";
import {
  SENSORY_PARAMS,
  LABEL_CHECK_PARAMS,
  getPhysicalParams,
} from "@/lib/constant";
import { DropdownData, IPQCRecord, IPQCCheckItem } from "@/types";
import {
  Plus, Trash2, ChevronDown, ChevronUp, Search, Save, Loader2, Copy
} from "lucide-react";
import { getStoredWarehouse } from "@/components/ui/WarehouseSelector";
import SignaturePicker from "@/components/ui/SignaturePicker";
import Time12Picker from "@/components/Time12Picker";
import { useFormShortcutsBlocked } from "@/lib/useFormRestrictions";
import { CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS } from "@/lib/signatures";

const CHEMICAL_PARAMS = [
  { key: "moisture", label: "Moisture" },
  { key: "salt",     label: "Salt" },
];

interface ArticleForm {
  floor: string;
  check_time: string;
  item_description: string;
  customer: string;
  batch_number: string;
  physical_category: string;
  physical_category_other?: string;
  sensory_evaluation: IPQCCheckItem[];
  physical_parameters: IPQCCheckItem[];
  label_check: IPQCCheckItem[];
  chemical_parameter: IPQCCheckItem[];
  seal_check: boolean;
  /** "" = not decided yet; saving must not turn it into a pass. */
  verdict: "accept" | "reject" | "";
  overall_remark: string;
  checked_by: string;
  verified_by: string;
}

/** "HH:MM" for right now — the default time a freshly added article gets. */
function nowHHMM(): string {
  return new Date().toTimeString().slice(0, 5);
}

function makeDefaultArticle(floor = ""): ArticleForm {
  return {
    floor,
    check_time: nowHHMM(),
    item_description: "",
    customer: "",
    batch_number: "",
    physical_category: "other",
    sensory_evaluation: SENSORY_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
    physical_parameters: getPhysicalParams("other").map((p) => ({ parameter: p.key, checked: false, value: "", remark: "" })),
    label_check: LABEL_CHECK_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
    chemical_parameter: CHEMICAL_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
    seal_check: true,
    verdict: "accept",
    overall_remark: "",
    checked_by: "",
    verified_by: "",
  };
}

/** A section nobody has touched yet: nothing ticked, nothing written. */
function isBlankSection(items: IPQCCheckItem[]): boolean {
  return items.every((i) => !i.checked && !i.remark);
}

/** Same product from the same batch. Articles without a batch never match. */
function isSameItemAndBatch(a: ArticleForm, b: ArticleForm): boolean {
  const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
  const batch = norm(a.batch_number);
  return (
    /[a-z0-9]/.test(batch) &&
    norm(a.item_description) !== "" &&
    batch === norm(b.batch_number) &&
    norm(a.item_description) === norm(b.item_description)
  );
}

/**
 * `target` with the sensory and label sections of `src`, where `target` has not
 * been filled in yet — a section someone has already recorded is never replaced.
 * Physical parameters, seal and verdict are measured at each check, so they are
 * never copied. Returns the same object when there is nothing to copy.
 */
function withSensoryAndLabel(src: ArticleForm, target: ArticleForm): ArticleForm {
  if (src === target || !isSameItemAndBatch(src, target)) return target;
  const patch: Partial<ArticleForm> = {};
  for (const field of ["sensory_evaluation", "label_check"] as const) {
    if (!isBlankSection(src[field]) && isBlankSection(target[field])) {
      patch[field] = src[field].map((i) => ({ ...i }));
    }
  }
  return Object.keys(patch).length ? { ...target, ...patch } : target;
}

/**
 * The most recent earlier reading of one physical parameter for the same item
 * and batch on this sheet, by check time (list order breaks a tie).
 */
function earlierReading(
  articles: ArticleForm[],
  idx: number,
  param: string
): { value: string; time: string } | null {
  const cur = articles[idx];
  let best: { value: string; time: string } | null = null;
  articles.forEach((a, i) => {
    if (i === idx || !isSameItemAndBatch(a, cur)) return;
    const t = a.check_time || "";
    if (t > cur.check_time || (t === cur.check_time && i > idx)) return;
    const value = a.physical_parameters.find((p) => p.parameter === param && p.checked)?.value?.trim();
    if (value && (!best || t >= best.time)) best = { value, time: t };
  });
  return best;
}

/**
 * Whether a reading is further from the earlier one than expected: count by more
 * than 1, anything else by more than 0.5 percentage points. Readings that cannot
 * be compared (free text, or counts on different sample sizes) are never flagged.
 */
function isOutOfRange(param: string, value: string, earlier: string): boolean {
  const nums = (v: string) => (v.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const a = nums(value);
  const b = nums(earlier);
  if (!a.length || a.length !== b.length) return false;
  if (param === "count") {
    if (a.length > 2 || (a.length === 2 && a[1] !== b[1])) return false;
    return Math.abs(a[0] - b[0]) > 1;
  }
  return a.length === 1 && Math.abs(a[0] - b[0]) > 0.5 + 1e-9;
}

function mergePrams(defaults: IPQCCheckItem[], saved: IPQCCheckItem[]): IPQCCheckItem[] {
  return defaults.map((d) => {
    const s = saved.find((x) => x.parameter === d.parameter);
    return s ? { ...d, ...s } : d;
  });
}

function articleFromRecord(record: IPQCRecord): ArticleForm[] {
  if (record.articles?.length) {
    return record.articles.map((a) => ({
      floor: (a as any).floor || record.floor || "",
      // Falls back to the record's flat time (which mirrors article 1) and then
      // to now, so records saved before per-article times still open sensibly.
      check_time: (a as any).check_time || record.check_time || nowHHMM(),
      item_description: a.item_description || "",
      customer: a.customer || "",
      batch_number: a.batch_number || "",
      physical_category: a.physical_category || "other",
      sensory_evaluation: mergePrams(
        SENSORY_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
        a.sensory_evaluation || []
      ),
      physical_parameters: mergePrams(
        getPhysicalParams(a.physical_category || "other").map((p) => ({ parameter: p.key, checked: false, value: "", remark: "" })),
        a.physical_parameters || []
      ),
      label_check: mergePrams(
        LABEL_CHECK_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
        a.label_check || []
      ),
      chemical_parameter: mergePrams(
        CHEMICAL_PARAMS.map((p) => ({ parameter: p.key, checked: false, remark: "" })),
        (a as any).chemical_parameter || []
      ),
      seal_check: a.seal_check ?? true,
      verdict: a.verdict ?? "accept",
      overall_remark: a.overall_remark || "",
      checked_by: (a as any).checked_by || record.checked_by || "",
      verified_by: (a as any).verified_by || record.verified_by || record.approved_by || "",
    }));
  }
  const def = makeDefaultArticle(record.floor || "");
  return [{
    ...def,
    check_time: record.check_time || def.check_time,
    item_description: record.item_description || "",
    customer: record.customer || "",
    batch_number: record.batch_number || "",
    physical_category: record.physical_category || "other",
    sensory_evaluation: mergePrams(def.sensory_evaluation, record.sensory_evaluation || []),
    physical_parameters: mergePrams(
      getPhysicalParams(record.physical_category || "other").map((p) => ({ parameter: p.key, checked: false, value: "", remark: "" })),
      record.physical_parameters || []
    ),
    label_check: mergePrams(def.label_check, record.label_check || []),
    chemical_parameter: mergePrams(def.chemical_parameter, (record as any).chemical_parameter || []),
    seal_check: record.seal_check ?? true,
    verdict: (record.verdict as any) ?? "accept",
    overall_remark: record.overall_remark || "",
    checked_by: record.checked_by || "",
    verified_by: record.verified_by || record.approved_by || "",
  }];
}

interface Props {
  initialData?: IPQCRecord;
  onSubmit: (data: any) => void;
  loading: boolean;
  isAdmin?: boolean;
  useAllSkuDropdown?: boolean;
}

// text-base below sm: iOS Safari auto-zooms the viewport when a focused input's
// font is under 16px, which throws off the whole form on a phone.
const inputCls = "w-full border border-gray-300 bg-white rounded-lg px-3 py-2.5 text-base sm:text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition";
const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide";
const sectionTitleCls = "text-xs font-bold text-gray-700 uppercase tracking-widest mb-3 flex items-center gap-2";

export default function IPQCForm({ initialData, onSubmit, loading, isAdmin, useAllSkuDropdown }: Props) {
  // Recreate is hidden for NO_FORM_SHORTCUTS_EMAILS.
  const shortcutsBlocked = useFormShortcutsBlocked();
  const warehouse = getStoredWarehouse();
  const isA185 = warehouse === "A185";

  const [checkDate, setCheckDate] = useState(
    initialData?.check_date || new Date().toISOString().slice(0, 10)
  );
  const [dropdowns, setDropdowns] = useState<DropdownData>({ factories: [] });
  const [articles, setArticles] = useState<ArticleForm[]>(
    initialData ? articleFromRecord(initialData) : [makeDefaultArticle()]
  );
  const [skuResults, setSkuResults] = useState<Record<number, any[]>>({});

  // ── all_sku combobox state (only used when useAllSkuDropdown is true) ──
  const [allSkuList, setAllSkuList] = useState<string[]>([]);
  const [allSkuLoading, setAllSkuLoading] = useState(false);
  const [openSkuPanelFor, setOpenSkuPanelFor] = useState<number | null>(null);
  const [allSkuSearch, setAllSkuSearch] = useState("");

  useEffect(() => {
    if (!useAllSkuDropdown) return;
    console.log("[all-sku] effect fired, search=", JSON.stringify(allSkuSearch));
    let cancelled = false;
    setAllSkuLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await skuApi.searchAll(allSkuSearch);
        console.log("[all-sku] got", res?.items?.length ?? 0, "items");
        if (!cancelled) setAllSkuList(res.items || []);
      } catch (e) {
        console.error("[all-sku] load failed:", e);
        if (!cancelled) setAllSkuList([]);
      } finally {
        if (!cancelled) setAllSkuLoading(false);
      }
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [useAllSkuDropdown, allSkuSearch]);

  useEffect(() => {
    if (openSkuPanelFor === null) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-all-sku-combobox]")) {
        setOpenSkuPanelFor(null);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openSkuPanelFor]);
  const [expandedArticles, setExpandedArticles] = useState<Record<number, Record<string, boolean>>>({});

  useEffect(() => {
    dropdownApi.getFactoriesFloors().then(setDropdowns).catch(() => {});
    // Default all article sections expanded
    setExpandedArticles({ 0: { sensory: true, physical: true, label: true, chemical: true } });
  }, []);

  // Get floors for the current warehouse
  const matchedFactory = dropdowns.factories?.find((f) => f.factory_code === warehouse);
  const availableFloors = matchedFactory?.floors || [];

  function toggleSection(artIdx: number, section: string) {
    setExpandedArticles((prev) => ({
      ...prev,
      [artIdx]: { ...(prev[artIdx] || {}), [section]: !(prev[artIdx]?.[section] ?? true) },
    }));
  }

  function isSectionOpen(artIdx: number, section: string) {
    return prev => (prev[artIdx]?.[section] ?? true);
  }

  function updateArticle(idx: number, patch: Partial<ArticleForm>) {
    setArticles((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  }

  function toggleCheck(
    artIdx: number,
    field: "sensory_evaluation" | "physical_parameters" | "label_check" | "chemical_parameter",
    paramKey: string
  ) {
    setArticles((prev) =>
      prev.map((a, i) =>
        i !== artIdx ? a : {
          ...a,
          [field]: (a[field as keyof ArticleForm] as IPQCCheckItem[]).map((item) =>
            item.parameter === paramKey ? { ...item, checked: !item.checked } : item
          ),
        }
      )
    );
  }

  function selectAll(
    artIdx: number,
    field: "sensory_evaluation" | "physical_parameters" | "label_check" | "chemical_parameter"
  ) {
    setArticles((prev) =>
      prev.map((a, i) => {
        if (i !== artIdx) return a;
        const items = a[field as keyof ArticleForm] as IPQCCheckItem[];
        const allChecked = items.every((item) => item.checked);
        return {
          ...a,
          [field]: items.map((item) => ({ ...item, checked: !allChecked })),
        };
      })
    );
  }

  function updateCheckField(
    artIdx: number,
    field: "sensory_evaluation" | "physical_parameters" | "label_check",
    paramKey: string,
    key: "remark" | "value",
    val: string
  ) {
    setArticles((prev) =>
      prev.map((a, i) =>
        i !== artIdx ? a : {
          ...a,
          [field]: a[field].map((item) =>
            item.parameter === paramKey ? { ...item, [key]: val } : item
          ),
        }
      )
    );
  }

  function changePhysicalCategory(artIdx: number, category: string) {
    setArticles((prev) =>
      prev.map((a, i) =>
        i !== artIdx ? a : {
          ...a,
          physical_category: category,
          physical_parameters: getPhysicalParams(category).map((p) => ({
            parameter: p.key, checked: false, value: "", remark: "",
          })),
        }
      )
    );
  }

  async function handleSkuSearch(artIdx: number, val: string) {
    updateArticle(artIdx, { item_description: val });
    if (val.length < 2) { setSkuResults((s) => ({ ...s, [artIdx]: [] })); return; }
    try {
      const res = await skuApi.search(val);
      setSkuResults((s) => ({ ...s, [artIdx]: res }));
    } catch { setSkuResults((s) => ({ ...s, [artIdx]: [] })); }
  }

  function addArticle() {
    const idx = articles.length;
    setArticles((a) => [...a, makeDefaultArticle()]);
    setExpandedArticles((prev) => ({
      ...prev,
      [idx]: { sensory: true, physical: true, label: true, chemical: true },
    }));
  }

  // Duplicate an existing article into a fresh section at the end of the list.
  function recreateArticle(idx: number) {
    const newIdx = articles.length;
    setArticles((prev) => {
      const src = prev[idx];
      if (!src) return prev;
      const clone: ArticleForm = {
        ...src,
        // A re-check of the same product happens at a new time, so the copy
        // starts from now rather than inheriting the original's hour.
        check_time: nowHHMM(),
        sensory_evaluation: src.sensory_evaluation.map((i) => ({ ...i })),
        physical_parameters: src.physical_parameters.map((i) => ({ ...i })),
        label_check: src.label_check.map((i) => ({ ...i })),
        chemical_parameter: src.chemical_parameter.map((i) => ({ ...i })),
      };
      return [...prev, clone];
    });
    setExpandedArticles((prev) => ({
      ...prev,
      [newIdx]: { sensory: true, physical: true, label: true, chemical: true },
    }));
    setTimeout(() => {
      document.getElementById(`article-${newIdx}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  // Copy sensory + label into the other articles of the same item and batch.
  function copyToSameBatch(idx: number) {
    setArticles((prev) => {
      const src = prev[idx];
      return src ? prev.map((a) => withSensoryAndLabel(src, a)) : prev;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = articles.map((a) => ({
      ...a,
      chemical_parameter: isA185 ? a.chemical_parameter : [],
    }));
    // Use the first article's floor/signatories as the record-level values for
    // backward compatibility (flat columns + list/view headers).
    const recordFloor = articles[0]?.floor || "";
    // Article 1's time doubles as the record-level one the list sorts by. The
    // server derives the same value; sending it keeps older read paths happy.
    const recordCheckTime = articles[0]?.check_time || "";
    const recordCheckedBy = articles[0]?.checked_by || "";
    const recordVerifiedBy = articles[0]?.verified_by || "";
    onSubmit({
      check_date: checkDate,
      check_time: recordCheckTime,
      warehouse,
      floor: recordFloor,
      articles: payload,
      checked_by: recordCheckedBy || undefined,
      verified_by: recordVerifiedBy || undefined,
      approved_by: recordVerifiedBy || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit}>

      <div className="flex gap-4 items-start">
        {/* ── Left SKU sidebar ─────────────────────── */}
        <div className="hidden lg:block w-44 shrink-0 sticky top-4 self-start">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 px-1">Items</p>
            <ol className="space-y-0.5 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
              {articles.map((art, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => document.getElementById(`article-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-emerald-50 transition-colors group text-left"
                  >
                    <span className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center text-[10px] font-bold text-emerald-700 shrink-0 group-hover:bg-emerald-200">
                      {idx + 1}
                    </span>
                    <span className="text-gray-600 truncate group-hover:text-emerald-700 leading-tight">
                      {art.item_description || `Article ${idx + 1}`}
                    </span>
                  </button>
                  {!shortcutsBlocked && (
                  <button
                    type="button"
                    onClick={() => recreateArticle(idx)}
                    title="Duplicate this item as a new article at the end"
                    className="ml-7 mb-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                  >
                    <Copy className="w-3 h-3" /> Recreate
                  </button>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* ── Main content ─────────────────────────── */}
        <div className="flex-1 min-w-0">

      {/* Mobile stand-in for the sidebar: a horizontally scrollable chip strip
          so multi-article entries stay navigable below lg. */}
      {articles.length > 1 && (
        <div className="lg:hidden -mx-4 sm:-mx-6 px-4 sm:px-6 mb-3 overflow-x-auto">
          <div className="flex gap-2 w-max pb-1">
            {articles.map((art, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => document.getElementById(`article-${idx}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="flex items-center gap-1.5 max-w-[60vw] px-2.5 py-1.5 rounded-full border border-gray-200 bg-white text-xs text-gray-600 active:bg-emerald-50 transition-colors"
              >
                <span className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center text-[10px] font-bold text-emerald-700 shrink-0">
                  {idx + 1}
                </span>
                <span className="truncate">{art.item_description || `Article ${idx + 1}`}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Header Card ───────────────────────────────── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5 mb-4">
        <h2 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
          <span className="w-1 h-4 rounded-full bg-emerald-500 inline-block" />
          Record Details
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Check Date</label>
            <input
              type="date"
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Warehouse</label>
            <input
              type="text"
              value={warehouse}
              disabled
              className={`${inputCls} disabled:opacity-60 bg-gray-50`}
            />
          </div>
        </div>
      </div>

      {/* ── Articles ─────────────────────────────────── */}
      {articles.map((art, artIdx) => {
        const physicalParams = getPhysicalParams(art.physical_category);
        const exp = expandedArticles[artIdx] || {};
        const copyTargets = articles.filter((a) => withSensoryAndLabel(art, a) !== a).length;

        return (
          <div key={artIdx} id={`article-${artIdx}`} className="bg-white rounded-xl border border-gray-200 shadow-sm mb-4 overflow-hidden">

            {/* Article Header */}
            <div className="flex items-center justify-between gap-2 px-4 py-3.5 bg-gray-50 border-b border-gray-200">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 shrink-0 rounded-lg bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700">
                  {artIdx + 1}
                </span>
                {/* Item names are long — truncate so they can't push the actions off-screen. */}
                <span className="text-sm font-semibold text-gray-800 truncate">
                  {art.item_description || `Article ${artIdx + 1}`}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!shortcutsBlocked && copyTargets > 0 && (
                <button
                  type="button"
                  onClick={() => copyToSameBatch(artIdx)}
                  title="Copy Sensory Evaluation and Label Check to the unfilled articles with the same item and batch number"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy sensory &amp; label to same batch ({copyTargets})
                </button>
                )}
                {/* Recreate lives in the sidebar on desktop, which is hidden below lg —
                    so it's surfaced here instead for small screens. */}
                {!shortcutsBlocked && (
                <button
                  type="button"
                  onClick={() => recreateArticle(artIdx)}
                  title="Duplicate this item as a new article at the end"
                  className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-emerald-600 active:bg-emerald-50 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" /> Recreate
                </button>
                )}
                {articles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setArticles((a) => a.filter((_, i) => i !== artIdx))}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-danger-600 hover:bg-danger-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-5">

              {/* Article identity fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 xl:grid-cols-5">
                {/* SKU search */}
                {useAllSkuDropdown ? (
                  <div
                    className="relative sm:col-span-2 lg:col-span-1"
                    data-all-sku-combobox
                  >
                    <label className={labelCls}>SKU / Item Name <span className="text-red-500">*</span></label>
                    <button
                      type="button"
                      onClick={() => {
                        console.log("[all-sku] button clicked, artIdx=", artIdx, "currentOpen=", openSkuPanelFor);
                        setOpenSkuPanelFor(openSkuPanelFor === artIdx ? null : artIdx);
                        setAllSkuSearch("");
                      }}
                      className={`${inputCls} pl-9 text-left flex items-center justify-between`}
                    >
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                      <span className={art.item_description ? "text-gray-800 truncate" : "text-gray-400"}>
                        {art.item_description || "Select item…"}
                      </span>
                      <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    </button>
                    {openSkuPanelFor === artIdx && (
                      <div className="absolute z-20 top-full left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg mt-1 overflow-hidden">
                        <div className="p-2 border-b border-gray-200 bg-gray-50">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                            <input
                              autoFocus
                              type="text"
                              value={allSkuSearch}
                              onChange={(e) => setAllSkuSearch(e.target.value)}
                              placeholder="Search particulars…"
                              className="w-full border border-gray-200 bg-white rounded-lg pl-8 pr-2 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            />
                          </div>
                        </div>
                        <div className="max-h-56 overflow-y-auto">
                          {allSkuLoading ? (
                            <div className="px-3 py-3 text-xs text-gray-400">Loading…</div>
                          ) : allSkuList.length === 0 ? (
                            <div className="px-3 py-3 text-xs text-gray-400">No items found</div>
                          ) : (
                            allSkuList.map((name, si) => (
                              <button
                                key={si}
                                type="button"
                                onClick={() => {
                                  updateArticle(artIdx, { item_description: name });
                                  setOpenSkuPanelFor(null);
                                  setAllSkuSearch("");
                                }}
                                className="w-full text-left px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                              >
                                {name}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                    {/* hidden input to preserve required-field validation */}
                    <input
                      type="text"
                      value={art.item_description}
                      onChange={() => {}}
                      required
                      tabIndex={-1}
                      aria-hidden="true"
                      className="sr-only"
                    />
                  </div>
                ) : (
                  <div className="relative sm:col-span-2 lg:col-span-1">
                    <label className={labelCls}>SKU / Item Name <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                      <input
                        type="text"
                        value={art.item_description}
                        onChange={(e) => handleSkuSearch(artIdx, e.target.value)}
                        placeholder="Search…"
                        required
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                    {(skuResults[artIdx]?.length ?? 0) > 0 && (
                      <div className="absolute z-10 top-full left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg mt-1 max-h-40 overflow-y-auto">
                        {skuResults[artIdx].map((s, si) => (
                          <button
                            key={si}
                            type="button"
                            onClick={() => {
                              updateArticle(artIdx, { item_description: s.description || s.sku_code });
                              setSkuResults((r) => ({ ...r, [artIdx]: [] }));
                            }}
                            className="w-full text-left px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            {s.description || s.sku_code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className={labelCls}>Customer <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={art.customer}
                    onChange={(e) => updateArticle(artIdx, { customer: e.target.value })}
                    placeholder="Customer name"
                    required
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Batch Number <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={art.batch_number}
                    onChange={(e) => updateArticle(artIdx, { batch_number: e.target.value })}
                    placeholder="Batch / Lot no."
                    required
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Physical Category</label>
                  <select
                    value={art.physical_category}
                    onChange={(e) => changePhysicalCategory(artIdx, e.target.value)}
                    className={inputCls}
                  >
                    <option value="dates">Dates</option>
                    <option value="seeds">Seeds</option>
                    <option value="nuts">Nuts</option>
                    <option value="other">Other</option>
                  </select>
                  {art.physical_category === "other" && (
                    <input
                      type="text"
                      placeholder="Specify category"
                      value={art.physical_category_other || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setArticles((prev) =>
                          prev.map((a, i) => i !== artIdx ? a : { ...a, physical_category_other: val })
                        );
                      }}
                      className={inputCls + " mt-2"}
                    />
                  )}
                </div>
                <div>
                  <label className={labelCls}>Floor <span className="text-red-500">*</span></label>
                  <select
                    value={art.floor}
                    onChange={(e) => updateArticle(artIdx, { floor: e.target.value })}
                    required
                    className={inputCls}
                  >
                    <option value="">Select floor…</option>
                    {availableFloors.map((fl) => (
                      <option key={fl.id} value={fl.floor_name}>{fl.floor_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  {/* Per article, not per record: a sheet's articles are checked
                      at different hours, the same way each metal detector entry
                      carries its own time. Article 1's time is what the records
                      list orders by. */}
                  <label className={labelCls}>Check Time</label>
                  <Time12Picker
                    value={art.check_time}
                    onChange={(v) => updateArticle(artIdx, { check_time: v })}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* ── Sensory Evaluation ────── */}
              <div>
                <div className="w-full flex items-center justify-between py-2 border-b border-gray-200 mb-3">
                  <button type="button" onClick={() => toggleSection(artIdx, "sensory")} className="flex items-center gap-2 flex-1">
                    <span className={sectionTitleCls + " mb-0"}>Sensory Evaluation</span>
                    {(exp.sensory ?? true) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>
                  <button type="button" onClick={() => selectAll(artIdx, "sensory_evaluation")}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 px-2.5 py-1 rounded-md hover:bg-emerald-50 transition-colors flex-shrink-0">
                    {art.sensory_evaluation.every(i => i.checked) ? "Deselect All" : "Select All"}
                  </button>
                </div>
                {(exp.sensory ?? true) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {SENSORY_PARAMS.map((param) => {
                      const item = art.sensory_evaluation.find((x) => x.parameter === param.key);
                      return (
                        <label key={param.key} className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-all duration-150 cursor-pointer ${item?.checked ? "bg-emerald-50 border-emerald-400 shadow-sm" : "bg-white border-gray-200 hover:border-gray-300"}`}>
                          <input
                            type="checkbox"
                            checked={item?.checked || false}
                            onChange={() => toggleCheck(artIdx, "sensory_evaluation", param.key)}
                            className="mt-0.5 w-4 h-4 rounded accent-emerald-600 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-medium text-gray-800 leading-snug">{param.label}</span>
                            {item?.checked && (
                              <input
                                type="text"
                                value={item.remark || ""}
                                onChange={(e) => updateCheckField(artIdx, "sensory_evaluation", param.key, "remark", e.target.value)}
                                placeholder="Remark (optional)"
                                className="mt-1.5 w-full border border-gray-300 bg-white rounded-md px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400"
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Physical Parameters ────── */}
              <div>
                <div className="w-full flex items-center justify-between py-2 border-b border-gray-200 mb-3">
                  <button type="button" onClick={() => toggleSection(artIdx, "physical")} className="flex items-center gap-2 flex-1">
                    <span className={sectionTitleCls + " mb-0"}>Physical Parameters</span>
                    {(exp.physical ?? true) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>
                  <button type="button" onClick={() => selectAll(artIdx, "physical_parameters")}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 px-2.5 py-1 rounded-md hover:bg-emerald-50 transition-colors flex-shrink-0">
                    {art.physical_parameters.every(i => i.checked) ? "Deselect All" : "Select All"}
                  </button>
                </div>
                {(exp.physical ?? true) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {physicalParams.map((param) => {
                      const item = art.physical_parameters.find((x) => x.parameter === param.key);
                      const earlier = item?.checked ? earlierReading(articles, artIdx, param.key) : null;
                      const outOfRange = !!earlier && isOutOfRange(param.key, item?.value || "", earlier.value);
                      return (
                        <label key={param.key} className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-all duration-150 cursor-pointer ${item?.checked ? "bg-emerald-50 border-emerald-400 shadow-sm" : "bg-white border-gray-200 hover:border-gray-300"}`}>
                          <input
                            type="checkbox"
                            checked={item?.checked || false}
                            onChange={() => toggleCheck(artIdx, "physical_parameters", param.key)}
                            className="mt-0.5 w-4 h-4 rounded accent-emerald-600 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-medium text-gray-800 leading-snug">{param.label}</span>
                            {item?.checked && (
                              <div className="mt-1.5 flex flex-col gap-1.5">
                                <input
                                  type="text"
                                  value={item.value || ""}
                                  onChange={(e) => updateCheckField(artIdx, "physical_parameters", param.key, "value", e.target.value)}
                                  placeholder="Value"
                                  className="w-full border border-gray-300 bg-white rounded-md px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400"
                                  onClick={(e) => e.stopPropagation()}
                                />
                                {earlier && (
                                  <span className={`text-[11px] leading-snug ${outOfRange ? "font-semibold text-warning-700" : "text-gray-500"}`}>
                                    Earlier{earlier.time ? ` (${earlier.time})` : ""}: {earlier.value}
                                    {outOfRange && ` — differs by more than ${param.key === "count" ? "±1" : "±0.5%"}, please re-check`}
                                  </span>
                                )}
                                <input
                                  type="text"
                                  value={item.remark || ""}
                                  onChange={(e) => updateCheckField(artIdx, "physical_parameters", param.key, "remark", e.target.value)}
                                  placeholder="Remark"
                                  className="w-full border border-gray-300 bg-white rounded-md px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400"
                                  onClick={(e) => e.stopPropagation()}
                                />
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Label Check ────────────── */}
              <div>
                <div className="w-full flex items-center justify-between py-2 border-b border-gray-200 mb-3">
                  <button type="button" onClick={() => toggleSection(artIdx, "label")} className="flex items-center gap-2 flex-1">
                    <span className={sectionTitleCls + " mb-0"}>Label Check</span>
                    {(exp.label ?? true) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>
                  <button type="button" onClick={() => selectAll(artIdx, "label_check")}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 px-2.5 py-1 rounded-md hover:bg-emerald-50 transition-colors flex-shrink-0">
                    {art.label_check.every(i => i.checked) ? "Deselect All" : "Select All"}
                  </button>
                </div>
                {(exp.label ?? true) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {LABEL_CHECK_PARAMS.map((param) => {
                      const item = art.label_check.find((x) => x.parameter === param.key);
                      return (
                        <label key={param.key} className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-all duration-150 cursor-pointer ${item?.checked ? "bg-emerald-50 border-emerald-400 shadow-sm" : "bg-white border-gray-200 hover:border-gray-300"}`}>
                          <input
                            type="checkbox"
                            checked={item?.checked || false}
                            onChange={() => toggleCheck(artIdx, "label_check", param.key)}
                            className="mt-0.5 w-4 h-4 rounded accent-emerald-600 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-medium text-gray-800 leading-snug">{param.label}</span>
                            {item?.checked && (
                              <input
                                type="text"
                                value={item.remark || ""}
                                onChange={(e) => updateCheckField(artIdx, "label_check", param.key, "remark", e.target.value)}
                                placeholder="Remark (optional)"
                                className="mt-1.5 w-full border border-gray-300 bg-white rounded-md px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400"
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Chemical Parameter (A185 only) ── */}
              {isA185 && (
                <div>
                  <div className="w-full flex items-center justify-between py-2 border-b border-gray-200 mb-3">
                    <button type="button" onClick={() => toggleSection(artIdx, "chemical")} className="flex items-center gap-2 flex-1">
                      <span className={sectionTitleCls + " mb-0"}>Chemical Parameter</span>
                      {(exp.chemical ?? true) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>
                    <button type="button" onClick={() => selectAll(artIdx, "chemical_parameter")}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 px-2.5 py-1 rounded-md hover:bg-emerald-50 transition-colors flex-shrink-0">
                      {art.chemical_parameter.every(i => i.checked) ? "Deselect All" : "Select All"}
                    </button>
                  </div>
                  {(exp.chemical ?? true) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {CHEMICAL_PARAMS.map((param) => {
                        const item = art.chemical_parameter.find((x) => x.parameter === param.key);
                        return (
                          <label key={param.key} className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-all duration-150 cursor-pointer ${item?.checked ? "bg-emerald-50 border-emerald-400 shadow-sm" : "bg-white border-gray-200 hover:border-gray-300"}`}>
                            <input
                              type="checkbox"
                              checked={item?.checked || false}
                              onChange={() => toggleCheck(artIdx, "chemical_parameter" as any, param.key)}
                              className="mt-0.5 w-4 h-4 rounded accent-emerald-600 flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-gray-800 leading-snug">{param.label}</span>
                              {item?.checked && (
                                <input
                                  type="text"
                                  value={item.remark || ""}
                                  onChange={(e) => updateCheckField(artIdx, "chemical_parameter" as any, param.key, "remark", e.target.value)}
                                  placeholder="Remark (optional)"
                                  className="mt-1.5 w-full border border-gray-300 bg-white rounded-md px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400"
                                  onClick={(e) => e.stopPropagation()}
                                />
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── Verdict + Seal + Remark ─ */}
              {/* Three across only from lg — at sm the seal/verdict/remark trio is too cramped. */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                {/* Seal Check */}
                <label className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${art.seal_check ? "bg-success-50 border-success-200" : "bg-danger-50 border-danger-200"}`}>
                  <input
                    type="checkbox"
                    checked={art.seal_check}
                    onChange={(e) => updateArticle(artIdx, { seal_check: e.target.checked })}
                    className="w-4 h-4 rounded accent-emerald-600 flex-shrink-0"
                  />
                  <span className="text-sm font-semibold text-gray-800">Seal Check OK</span>
                </label>

                {/* Verdict */}
                <div>
                  <label className={labelCls}>Verdict</label>
                  <div className="flex gap-2">
                    {(["accept", "reject"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => updateArticle(artIdx, { verdict: v })}
                        className={`flex-1 py-3 rounded-xl text-sm font-semibold border transition-all ${
                          art.verdict === v
                            ? v === "accept"
                              ? "bg-success-500 border-success-500 text-white shadow-sm"
                              : "bg-danger-500 border-danger-500 text-white shadow-sm"
                            : "bg-white border-gray-200 text-gray-500 hover:border-emerald-400"
                        }`}
                      >
                        {v === "accept" ? "Accept" : "Reject"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Overall Remark */}
                <div>
                  <label className={labelCls}>Overall Remark</label>
                  <input
                    type="text"
                    value={art.overall_remark}
                    onChange={(e) => updateArticle(artIdx, { overall_remark: e.target.value })}
                    placeholder="Optional remark…"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* ── Signatories (per article) ─ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                <SignaturePicker
                  label="Checked By"
                  value={art.checked_by}
                  onChange={(v) => updateArticle(artIdx, { checked_by: v })}
                  options={CHECKED_BY_OPTIONS}
                  roleHint="Quality Control Executive"
                  inputCls={inputCls}
                  labelCls={labelCls}
                />
                <SignaturePicker
                  label="Verified By"
                  value={art.verified_by}
                  onChange={(v) => updateArticle(artIdx, { verified_by: v })}
                  options={QC_VERIFIED_BY_OPTIONS}
                  roleHint="Quality Manager"
                  inputCls={inputCls}
                  labelCls={labelCls}
                />
              </div>

            </div>
          </div>
        );
      })}

      {/* ── Add Article ───────────────────────────────── */}
      <button
        type="button"
        onClick={addArticle}
        className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 hover:border-emerald-400 text-gray-500 hover:text-emerald-600 rounded-xl py-4 text-sm font-medium transition-colors mb-4"
      >
        <Plus className="w-4 h-4" />
        Add Another Article
      </button>

        </div>{/* end flex-1 main */}
      </div>{/* end flex sidebar+main */}

      {/* ── Sticky Save Bar ───────────────────────────── */}
      {/* pb accounts for the iOS home-indicator inset so the button isn't half-covered. */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-sm border-t border-gray-200 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:static sm:bg-transparent sm:backdrop-blur-none sm:border-0 sm:p-0">
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white py-3.5 rounded-xl text-sm font-bold shadow-sm transition-all active:scale-[0.98]"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
          ) : (
            <><Save className="w-4 h-4" /> Save Record</>
          )}
        </button>
      </div>

    </form>
  );
}
