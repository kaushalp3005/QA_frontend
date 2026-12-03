// Short codes for floor names, for tight spots like the IPQC item list.
//
// Stored floor names are free text and inconsistent ("Upper Basement",
// "UPPER", "UB", "First  floor mezz", "First Floor Mezzanine"...), so they are
// normalised before matching. Anything not recognised falls back to initials.

const KNOWN: [RegExp, string][] = [
  [/^(ub|upper|upper basement)$/, "UB"],
  [/^(lb|lower|lower basement)$/, "LB"],
  [/^(ffm|fm|first mezz|first floor mezz|first floor mezzanine|first mezzanine)$/, "FM"],
  [/^(ff|first|first floor)$/, "FF"],
  [/^(sf|second|second floor)$/, "SF"],
  [/^(gf|ground|ground floor)$/, "GF"],
  [/^(terrace)$/, "TR"],
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** "Upper Basement" → "UB", "First Floor Mezz" → "FM"; "" for no floor. */
export function floorShort(name?: string | null): string {
  const n = norm(name || "");
  if (!n || n === "-") return "";
  for (const [re, code] of KNOWN) if (re.test(n)) return code;
  const words = n.split(" ").filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  const initials = words.map((w) => w[0]).join("").toUpperCase().slice(0, 3);
  // Initials must not pose as a real floor ("FFS machine" is not First Mezz).
  return KNOWN.some(([, code]) => code === initials) ? words[0].slice(0, 3).toUpperCase() : initials;
}

/** Badge colours per floor code, so floors are told apart at a glance. */
export function floorBadgeCls(code: string): string {
  switch (code) {
    case "UB": return "bg-sky-50 text-sky-700 ring-sky-200";
    case "LB": return "bg-violet-50 text-violet-700 ring-violet-200";
    case "FF": return "bg-amber-50 text-amber-700 ring-amber-200";
    case "FM": return "bg-rose-50 text-rose-700 ring-rose-200";
    case "SF": return "bg-teal-50 text-teal-700 ring-teal-200";
    default:   return "bg-gray-50 text-gray-600 ring-gray-200";
  }
}
