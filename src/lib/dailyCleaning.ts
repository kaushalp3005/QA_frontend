// Shared model for the Daily Cleaning Checklist (CFPLA.C4.F.54).
//
// One saved record = one MONTH at one plant, holding every checklist section
// (tab: Floor, Toilet (Male), …) of that month — grid version 3. Each section
// holds one or more FLOORS; each floor has its own day-grid, per-day
// Checked/Verified signatures and notes — IPQC-style. Everything is persisted
// inside the `grid` JSONB column so per-day signatures and floor data survive the
// generic doc API (the table only has single checked_by / verified_by columns).
//
// Records saved before 2026-12-14 hold ONE section each (grid version 2, or the
// older flat grid). normalizeDCCRecord reads all three formats.

export type CellStatus = "✓" | "✕" | "";

export const DCC_DAYS = 31;

export interface DCCFloor {
  area: string;
  grid: Record<string, Record<number, CellStatus>>;
  checkedByPerDay: Record<number, string>;
  verifiedByPerDay: Record<number, string>;
  observations: string;
  correctiveAction: string;
}

export interface DCCTabDef {
  key: string;
  label: string;
  title: string;
  documentNo: string;
  issueDate: string;
  issueNo: string;
  revDate: string;
  revNo: string;
  defaultArea?: string;
  /**
   * Whether one record of this type can hold several floors / areas. Only the
   * Floor checklist is filled in per-floor; every other section covers a single
   * area, so its form offers no "Add Floor".
   */
  multiFloor?: boolean;
  parameters: string[];
}

export interface NormalizedDCC {
  month: string;
  tabCode: string;
  title: string;
  documentNo: string;
  issueDate: string;
  issueNo: string;
  revDate: string;
  revNo: string;
  parameters: string[];
  floors: DCCFloor[];
}

// Fallback floor list — used by any plant that has no fixed list in
// FLOOR_OPTIONS_BY_WAREHOUSE below.
export const AREA_OPTIONS = [
  "First Floor",
  "Lower Basement",
  "Upper Basement",
  "First Floor Mezzanine",
  "Second Floor",
  "Service Floor",
];

// Fixed, plant-specific floor lists for the "Floor" dropdown. Add a plant here
// to pin its floors; anything not listed falls back to AREA_OPTIONS.
//
// The form still offers an "Other…" free-text escape, so a floor missing from
// this map can always be typed in — and floors saved under an older list keep
// rendering after that list changes.
export const FLOOR_OPTIONS_BY_WAREHOUSE: Record<string, string[]> = {
  A185: ["Packing", "Production", "Mezzanine floor", "Section 1", "Section 2"],
  W202: [...AREA_OPTIONS, "Terrace"],
};

/** Floor dropdown options for `warehouse`, falling back to AREA_OPTIONS. */
export function floorOptionsForWarehouse(warehouse: string | null | undefined): string[] {
  return (warehouse && FLOOR_OPTIONS_BY_WAREHOUSE[warehouse]) || AREA_OPTIONS;
}

// Toilet checklist shares one parameter set across the Male and Female tabs so the
// two stay identical ("same fields"). Also reused by the legacy "toilet" def below.
const TOILET_PARAMETERS = [
  "Floor Cleaned", "Walls Cleaned", "Wash Basin & mirror Cleaned", "Hand dryer working/Tissue placed",
  "No Cob-webs", "Cleaning chemicals used", "Efficient Water & no leakage", "Liquid Soap Filled",
  "Windows /Mesh", "Properly cleaned", "Free from odor", "Dustbin Empty & Cleaned",
];

export const DCC_TABS: DCCTabDef[] = [
  {
    key: "floor",
    label: "Floor",
    title: "Daily Cleaning Checklist - Floor",
    documentNo: "CFPLA.C4.F.54",
    issueDate: "01/11/2017",
    issueNo: "04",
    revDate: "13/12/2025",
    revNo: "03",
    multiFloor: true,
    parameters: [
      "Floor cleaned", "Walls cleaned", "Strip Curtains Cleaned", "Gaps cleaned floor/door/machines",
      "Window / Mesh cleaned", "Racks & pallets are cleaned & dust free", "Stairs are cleaned",
      "No dust on stored product / No Rat droppings", "Rodent Boxes Cleaned", "Sanitization area cleaned",
      "IPA Stations filled", "Dustbins Empty & Cleaned", "No Cob-webs",
    ],
  },
  {
    key: "toilet_male",
    label: "Toilet (Male)",
    title: "Daily Cleaning Checklist - Toilet (Male)",
    documentNo: "CFPLA.C4.F.54a",
    issueDate: "01/11/2017",
    issueNo: "03",
    revDate: "01/11/2025",
    revNo: "02",
    parameters: TOILET_PARAMETERS,
  },
  {
    key: "toilet_female",
    label: "Toilet (Female)",
    title: "Daily Cleaning Checklist - Toilet (Female)",
    documentNo: "CFPLA.C4.F.54a",
    issueDate: "01/11/2017",
    issueNo: "03",
    revDate: "01/11/2025",
    revNo: "02",
    parameters: TOILET_PARAMETERS,
  },
  {
    key: "facility",
    label: "Facility Periphery",
    title: "Daily Housekeeping Cleaning Checklist - Facility Periphery & Security Room",
    documentNo: "CFPLA.C4.F.54b",
    issueDate: "01/11/2017",
    issueNo: "02",
    revDate: "02/01/2025",
    revNo: "01",
    parameters: [
      "Cleaned security cabin and staircase", "Dock area well cleaned & free from scrap",
      "Empty the dustbins & liners changed", "Cleaning of wall & are cob-web free", "Floors are cleaned",
      "Gate/shutters/windows mesh are cleaned", "No gaps between shutter, doors and walls",
      "Nitrogen cylinder/compressed air cylinders area", "Rodaboxes are in places & baited",
      "All area are free from cob-webs", "Fire Box & extinguishers are in place",
    ],
  },
  {
    key: "changing",
    label: "Changing Room",
    title: "Daily Housekeeping Cleaning Checklist - Changing Room",
    documentNo: "CFPLA.C4.F.54c",
    issueDate: "01/11/2017",
    issueNo: "02",
    revDate: "01/10/2025",
    revNo: "01",
    parameters: ["Floor", "Wall", "Ceiling", "No Cobwebs", "No personal belongings"],
  },
  {
    key: "storage",
    label: "Storage",
    title: "Daily Cleaning Checklist - Inward/Outward/Storage Area",
    documentNo: "CFPLA.C4.F.54d",
    issueDate: "01/11/2017",
    issueNo: "03",
    revDate: "01/11/2025",
    revNo: "02",
    parameters: [
      "Floor Cleaned", "Walls Cleaned", "No cob-webs", "Shutter/doors/window cleaned & gap free",
      "No Dust on Bags", "No pest activity", "Rodent Boxes cleaned", "Strip Curtains Cleaned",
      "Pallet cleaned & cob-web free", "IPA stations filled",
      "Material Stacked on clean Pallets and away from wall", "Sample Inspection Room Cleaned",
      "Lifts/Forklift Cleaned & Cob-Web free",
    ],
  },
  {
    key: "rack",
    label: "Rack Area",
    title: "Daily Cleaning Checklist - Rack Area",
    // A185-only section, so it carries the CFPLB number directly rather than a
    // CFPLA.C4.F.54x number that gets mapped. It reuses the 49e slot, freed up
    // when Service Floor was dropped at A185.
    documentNo: "CFPLB.C4.F.49e",
    issueDate: "29/07/2026",
    issueNo: "01",
    revDate: "29/07/2026",
    revNo: "00",
    parameters: [
      "Rack structure free from damage Rack", "lots identification available",
      "Aisles free from obstruction", "No cobwebs on racks", "Rack cleaned & dust free",
      "RM & PM segregated", "Fire exits accessible", "Empty pallets stored separately",
      "No damaged/leaking packs", "Floor & wall clearance maintained",
      "No overhanging/unstable stacking", "No water leakage above racks",
      "No pest activity or droppings", "Rodent boxes cleaned",
    ],
  },
  {
    key: "service",
    label: "Service Floor",
    title: "Daily Cleaning Checklist - FLOOR Service",
    documentNo: "CFPLA.C4.F.54e",
    issueDate: "01/11/2017",
    issueNo: "04",
    revDate: "13/12/2025",
    revNo: "03",
    defaultArea: "Service Floor",
    parameters: [
      "Floor Cleaned", "Walls Cleaned", "Strip Curtains Cleaned", "Gaps cleaned floor/door/machines",
      "Window / Mesh Cleaned", "Racks & pallets are cleaned & dust free", "Stairs are cleaned",
      "No dust on stored product / No Rat droppings", "Rodent Boxes Cleaned", "Sanitization area cleaned",
      "Dustbins Empty & Cleaned", "No Cob-webs", "Diesel drums are stored in designated place.",
    ],
  },
];

// Checklist types that don't exist at a given plant, hidden from the create
// page's tab strip. getTabDef still resolves them, so any record already saved
// under one of these keys keeps rendering in view/edit/print.
const TABS_HIDDEN_BY_WAREHOUSE: Record<string, string[]> = {
  A185: ["service"], // A185 has no service floor
  W202: ["rack"],    // Rack Area is an A185-only section
};

/** Checklist type tabs offered when creating a record at `warehouse`. */
export function tabsForWarehouse(warehouse: string): DCCTabDef[] {
  const hidden = TABS_HIDDEN_BY_WAREHOUSE[warehouse] || [];
  return DCC_TABS.filter((t) => !hidden.includes(t.key));
}

// Retired tab codes kept only so previously-saved records still resolve their
// document metadata (issue/revision numbers). Not shown on the create page.
const LEGACY_DCC_TABS: DCCTabDef[] = [
  {
    key: "toilet",
    label: "Toilet",
    title: "Daily Cleaning Checklist - Toilet",
    documentNo: "CFPLA.C4.F.54a",
    issueDate: "01/11/2017",
    issueNo: "03",
    revDate: "01/11/2025",
    revNo: "02",
    parameters: TOILET_PARAMETERS,
  },
];

export function getTabDef(tabCode: string): DCCTabDef | undefined {
  return DCC_TABS.find((t) => t.key === tabCode) || LEGACY_DCC_TABS.find((t) => t.key === tabCode);
}

export function emptyFloor(parameters: string[], defaultArea = ""): DCCFloor {
  const grid: Record<string, Record<number, CellStatus>> = {};
  parameters.forEach((p) => {
    grid[p] = {};
    for (let d = 1; d <= DCC_DAYS; d++) grid[p][d] = "";
  });
  return { area: defaultArea, grid, checkedByPerDay: {}, verifiedByPerDay: {}, observations: "", correctiveAction: "" };
}

function normCell(v: unknown): CellStatus {
  return v === "✓" || v === "✕" ? v : "";
}

function parseGrid(raw: any, parameters: string[]): Record<string, Record<number, CellStatus>> {
  const out: Record<string, Record<number, CellStatus>> = {};
  const params = parameters.length ? parameters : raw && typeof raw === "object" ? Object.keys(raw) : [];
  params.forEach((p) => {
    out[p] = {};
    for (let d = 1; d <= DCC_DAYS; d++) {
      out[p][d] = normCell(raw?.[p]?.[d] ?? raw?.[p]?.[String(d)]);
    }
  });
  return out;
}

function parsePerDay(raw: any): Record<number, string> {
  const out: Record<number, string> = {};
  for (let d = 1; d <= DCC_DAYS; d++) out[d] = String(raw?.[d] ?? raw?.[String(d)] ?? "");
  return out;
}

/** One section from a version-2 or legacy flat record (or a version-3 section). Use normalizeDCCRecord for a record. */
export function normalizeDCC(data: any): NormalizedDCC {
  const g = data?.grid;
  const isNew = g && !Array.isArray(g) && g.version === 2 && Array.isArray(g.floors);

  if (isNew) {
    const tabCode: string = g.tab_code || data.tab_code || "";
    const def = getTabDef(tabCode);
    const parameters: string[] =
      g.parameters || (g.floors[0]?.grid ? Object.keys(g.floors[0].grid) : def?.parameters || []);
    return {
      month: data.month || "",
      tabCode,
      title: g.title || def?.title || "Daily Cleaning Checklist",
      documentNo: g.document_no || def?.documentNo || data.tab_code || "CFPLA.C4.F.54",
      issueDate: def?.issueDate || "01/11/2017",
      issueNo: def?.issueNo || "04",
      revDate: def?.revDate || "13/12/2025",
      revNo: def?.revNo || "03",
      parameters,
      floors: g.floors.map((f: any) => ({
        area: f.area || "",
        grid: parseGrid(f.grid, parameters),
        checkedByPerDay: parsePerDay(f.checkedByPerDay),
        verifiedByPerDay: parsePerDay(f.verifiedByPerDay),
        observations: f.observations || "",
        correctiveAction: f.correctiveAction || "",
      })),
    };
  }

  // Legacy flat format: grid = { param: { day: status } }; per-day signatures were
  // never persisted (dropped by the backend), so they come back empty.
  const parameters = g && typeof g === "object" && !Array.isArray(g) ? Object.keys(g) : [];
  const tabCode: string = data.tab_code || "";
  const def = getTabDef(tabCode);
  return {
    month: data.month || "",
    tabCode,
    title: data.title || def?.title || "Daily Cleaning Checklist",
    documentNo: data.document_no || def?.documentNo || "CFPLA.C4.F.54",
    issueDate: def?.issueDate || "01/11/2017",
    issueNo: def?.issueNo || "04",
    revDate: def?.revDate || "13/12/2025",
    revNo: def?.revNo || "03",
    parameters,
    floors: [
      {
        area: data.area || "",
        grid: parseGrid(g, parameters),
        checkedByPerDay: parsePerDay(data.checked_by_per_day),
        verifiedByPerDay: parsePerDay(data.verified_by_per_day),
        observations: data.observations || "",
        correctiveAction: data.corrective_action || "",
      },
    ],
  };
}

// ── Whole-month records (grid version 3) ─────────────────────────────────────

/** One checklist section of a record: a tab's document details plus its floors. */
export type DCCSection = Omit<NormalizedDCC, "month">;

export interface NormalizedDCCRecord {
  month: string;
  sections: DCCSection[];
}

/** Map a W202 daily-cleaning doc number (CFPLA.C4.F.54[x]) to the A185 one
 *  (CFPLB.C4.F.49[x]), keeping the section suffix. A number outside that series
 *  is already plant-specific (the A185-only Rack Area, CFPLB.C4.F.49e). */
export function docNoForWarehouse(w202Doc: string, warehouse: string | null | undefined): string {
  const match = w202Doc.match(/^CFPLA\.C4\.F\.54([a-z]?)$/i);
  if (!match) return w202Doc;
  return warehouse === "A185" ? `CFPLB.C4.F.49${match[1] || ""}` : w202Doc;
}

/** A record's sections, whichever format it was saved in. */
export function normalizeDCCRecord(data: any): NormalizedDCCRecord {
  const g = data?.grid;
  if (g && !Array.isArray(g) && g.version === 3 && Array.isArray(g.sections)) {
    const sections = g.sections
      .filter((sec: any) => sec && typeof sec === "object")
      .map((sec: any) => {
        // A section is stored exactly like a version-2 record's grid.
        const { month: _m, ...rest } = normalizeDCC({
          month: data.month,
          tab_code: sec.tab_code,
          grid: { ...sec, version: 2, floors: Array.isArray(sec.floors) ? sec.floors : [] },
        });
        return rest;
      });
    return { month: data?.month || "", sections };
  }
  const { month, ...section } = normalizeDCC(data);
  return { month, sections: [section] };
}

/** The section of `def`'s tab, with one empty floor. */
export function emptySection(def: DCCTabDef): DCCSection {
  const area = def.defaultArea || (def.multiFloor === true ? "" : def.label);
  return {
    tabCode: def.key,
    title: def.title,
    documentNo: def.documentNo,
    issueDate: def.issueDate,
    issueNo: def.issueNo,
    revDate: def.revDate,
    revNo: def.revNo,
    parameters: def.parameters,
    floors: [emptyFloor(def.parameters, area)],
  };
}

/** The tab definition a saved section is edited with (its own saved parameters). */
export function sectionDef(section: DCCSection): DCCTabDef {
  const def = getTabDef(section.tabCode);
  return {
    key: section.tabCode,
    label: def?.label || section.title,
    title: section.title,
    documentNo: section.documentNo,
    issueDate: section.issueDate,
    issueNo: section.issueNo,
    revDate: section.revDate,
    revNo: section.revNo,
    defaultArea: def?.defaultArea,
    multiFloor: def?.multiFloor,
    parameters: section.parameters.length ? section.parameters : def?.parameters || [],
  };
}

/** True when a floor holds anything: a mark, a signature or a note. */
export function floorHasEntries(f: DCCFloor): boolean {
  return (
    Object.values(f.grid).some((days) => Object.values(days || {}).some(Boolean)) ||
    Object.values(f.checkedByPerDay).some(Boolean) ||
    Object.values(f.verifiedByPerDay).some(Boolean) ||
    !!f.observations.trim() ||
    !!f.correctiveAction.trim()
  );
}

export function sectionHasEntries(section: DCCSection): boolean {
  return section.floors.some(floorHasEntries);
}

/** Sections to show on view / print: those with entries, or all of them if none has any. */
export function sectionsToShow(sections: DCCSection[]): DCCSection[] {
  const filled = sections.filter(sectionHasEntries);
  return filled.length ? filled : sections;
}

/** Short label of a section for lists and the record's `area` column. */
function sectionSummary(section: DCCSection): string {
  const def = getTabDef(section.tabCode);
  const label = def?.label || section.title;
  if (def?.multiFloor !== true) return label;
  const areas = section.floors.filter(floorHasEntries).map((f) => f.area.trim()).filter(Boolean);
  return areas.length ? `${label} (${areas.join(", ")})` : label;
}

/** Build the create/update payload of a whole-month record (grid version 3). */
export function buildDCCRecordPayload(opts: {
  month: string;
  sections: DCCSection[];
  warehouse: string | null;
}): Record<string, unknown> {
  const filled = opts.sections.filter(sectionHasEntries);
  const join = (parts: string[], sep: string, max: number) => {
    const out = parts.filter(Boolean).join(sep);
    return out.length > max ? `${out.slice(0, max - 1)}…` : out;
  };
  // "Floor – First Floor: …", "Toilet (Male): …"
  const notes = (pick: (f: DCCFloor) => string) =>
    filled.flatMap((sec) => {
      const def = getTabDef(sec.tabCode);
      const label = def?.label || sec.title;
      return sec.floors
        .filter((f) => pick(f).trim())
        .map((f) => `${def?.multiFloor === true && f.area.trim() ? `${label} – ${f.area.trim()}` : label}: ${pick(f).trim()}`);
    });
  return {
    month: opts.month,
    // One section keeps its own code (so old single-section records stay as they were); several say "all".
    tab_code: opts.sections.length === 1 ? opts.sections[0].tabCode : "all",
    area: join(filled.map(sectionSummary), ", ", 255),
    observations: notes((f) => f.observations).join(" | "),
    corrective_action: notes((f) => f.correctiveAction).join(" | "),
    warehouse: opts.warehouse,
    grid: {
      version: 3,
      sections: opts.sections.map((sec) => ({
        tab_code: sec.tabCode,
        title: sec.title,
        document_no: sec.documentNo,
        parameters: sec.parameters,
        floors: sec.floors.map((f) => ({
          area: f.area,
          grid: f.grid,
          checkedByPerDay: f.checkedByPerDay,
          verifiedByPerDay: f.verifiedByPerDay,
          observations: f.observations,
          correctiveAction: f.correctiveAction,
        })),
      })),
    },
  };
}

/**
 * The plant's tabs in order, each taken from `saved` when it holds that tab, else
 * empty. A saved section whose tab this plant no longer offers stays, at the end.
 */
export function withAllTabs(warehouse: string, saved: DCCSection[] = []): DCCSection[] {
  const tabs = tabsForWarehouse(warehouse);
  const byCode = new Map(saved.map((s) => [s.tabCode, s]));
  const ordered = tabs.map((t) => byCode.get(t.key) ?? emptySection(t));
  const extra = saved.filter((s) => !tabs.some((t) => t.key === s.tabCode));
  return [...ordered, ...extra];
}
