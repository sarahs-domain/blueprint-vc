import type { ReactNode } from "react";

/**
 * Top-down line-art furniture symbols, drawn in a 100×100 box and stretched to
 * the item's footprint (strokes stay hairline via the `.sym` CSS rule).
 * Symbols are drawn in the unrotated orientation: "back"/headboard at the top.
 */

/** Every symbol, with the label shown in the admin picker. Keep in sync with the
 *  furniture_symbol_check constraint (a unit test compares the two). */
export const SYMBOLS = [
  ["bed", "Double bed"],
  ["single-bed", "Single bed"],
  ["crib", "Crib"],
  ["nightstand", "Nightstand"],
  ["dresser", "Dresser"],
  ["wardrobe", "Wardrobe"],
  ["sofa", "Sofa"],
  ["armchair", "Armchair"],
  ["bench", "Bench / ottoman"],
  ["coffee-table", "Coffee table"],
  ["tv", "TV unit"],
  ["desk", "Desk"],
  ["chair", "Chair"],
  ["dining-table", "Table"],
  ["sideboard", "Sideboard"],
  ["bookshelf", "Bookshelf"],
  ["cabinet", "Cabinet"],
  ["piano", "Piano"],
  ["rug", "Rug"],
  ["plant", "Plant"],
  ["lamp", "Lamp"],
  ["sink", "Bathroom sink"],
  ["toilet", "Toilet"],
  ["shower", "Shower"],
  ["bathtub", "Bathtub"],
  ["kitchen-sink", "Kitchen sink"],
  ["stove", "Stove / cooktop"],
  ["fridge", "Fridge"],
  ["dishwasher", "Dishwasher"],
  ["washing-machine", "Washing machine"],
  ["counter", "Counter"],
  ["generic", "Plain box with initials"],
] as const satisfies readonly (readonly [string, string])[];

export type SymbolKind = (typeof SYMBOLS)[number][0];

export const SYMBOL_LABELS = Object.fromEntries(SYMBOLS) as Record<SymbolKind, string>;

export function isSymbolKind(v: unknown): v is SymbolKind {
  return typeof v === "string" && Object.hasOwn(SYMBOL_LABELS, v);
}

const rules: [RegExp, SymbolKind][] = [
  [/dish ?washer/, "dishwasher"],
  [/washing machine|washer|dryer|laundry/, "washing-machine"],
  [/kitchen sink|double sink/, "kitchen-sink"],
  [/sink|basin|vanity/, "sink"],
  [/toilet|\bwc\b|commode/, "toilet"],
  [/shower/, "shower"],
  [/bath ?tub|\bbath\b|\btub\b/, "bathtub"],
  [/stove|cooktop|\bhob\b|oven|\brange\b/, "stove"],
  [/fridge|refrigerator|freezer/, "fridge"],
  [/counter|kitchen island|worktop/, "counter"],
  [/crib|cradle|\bcot\b/, "crib"],
  [/single bed|bunk|day ?bed/, "single-bed"],
  [/bed(?!side)/, "bed"],
  [/night ?stand|bedside/, "nightstand"],
  [/dresser|chest of drawers/, "dresser"],
  [/wardrobe|closet|armoire/, "wardrobe"],
  [/sofa|couch|settee|loveseat/, "sofa"],
  [/armchair|lounge chair|recliner/, "armchair"],
  [/bench|ottoman|pouf|footstool/, "bench"],
  [/coffee table|side table|end table/, "coffee-table"],
  [/\btv\b|media|television/, "tv"],
  [/desk/, "desk"],
  [/chair|stool/, "chair"],
  [/table/, "dining-table"],
  [/sideboard|credenza|buffet|console/, "sideboard"],
  [/shelf|shelves|bookcase/, "bookshelf"],
  [/cabinet|drawer/, "cabinet"],
  [/piano/, "piano"],
  [/\brug\b|carpet/, "rug"],
  [/plant|tree|planter/, "plant"],
  [/lamp|light/, "lamp"],
];

/** Pick a symbol from the catalog name. */
export function symbolFor(name: string): SymbolKind {
  const n = name.toLowerCase();
  return rules.find(([re]) => re.test(n))?.[1] ?? "generic";
}

/** The symbol to draw: the admin's choice if set, otherwise matched from the name. */
export function resolveSymbol(f: { name: string; symbol?: SymbolKind | null } | undefined): SymbolKind {
  return f?.symbol ?? symbolFor(f?.name ?? "");
}

/** Up to two initials from the item name, for the plain fallback box ("Corner unit" → "CU"). */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase())
    .join("");
}

const keys = (from: number, to: number, step: number) => {
  let d = "";
  for (let x = from; x <= to; x += step) d += `M${x} 62 V84 `;
  return d;
};
const fringe = (() => {
  let d = "";
  for (let y = 12; y <= 88; y += 8) d += `M2 ${y} H6 M94 ${y} H98 `;
  return d;
})();
const slats = (() => {
  let d = "";
  for (let x = 14; x <= 86; x += 8) d += `M${x} 2 V8 M${x} 92 V98 `;
  return d;
})();

const shapes: Record<SymbolKind, ReactNode> = {
  bed: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="3" />
      <rect x="2" y="2" width="96" height="7" />
      <rect x="10" y="13" width="36" height="15" rx="4" />
      <rect x="54" y="13" width="36" height="15" rx="4" />
      <path d="M2 36 H98" />
      <path d="M2 36 L30 50 L98 44" strokeOpacity="0.5" />
    </>
  ),
  "single-bed": (
    <>
      <rect x="2" y="2" width="96" height="96" rx="3" />
      <rect x="2" y="2" width="96" height="7" />
      <rect x="18" y="13" width="64" height="14" rx="4" />
      <path d="M2 34 H98" />
      <path d="M2 34 L40 50 L98 42" strokeOpacity="0.5" />
    </>
  ),
  nightstand: (
    <>
      <rect x="4" y="4" width="92" height="92" rx="4" />
      <circle cx="50" cy="50" r="20" />
      <circle cx="50" cy="50" r="7" />
    </>
  ),
  dresser: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <path d="M35 2 V98 M66 2 V98" />
      <path d="M2 86 H98" strokeOpacity="0.5" />
    </>
  ),
  wardrobe: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <path d="M50 2 V98" />
      <path d="M8 50 H92" strokeDasharray="4 4" strokeOpacity="0.6" />
      <path d="M2 98 L22 70 M98 98 L78 70" strokeOpacity="0.5" />
    </>
  ),
  sofa: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="6" />
      <rect x="2" y="2" width="96" height="24" rx="6" />
      <rect x="2" y="2" width="12" height="96" rx="5" />
      <rect x="86" y="2" width="12" height="96" rx="5" />
      <path d="M38 26 V94 M62 26 V94" />
    </>
  ),
  armchair: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="12" />
      <rect x="2" y="2" width="96" height="26" rx="10" />
      <rect x="2" y="2" width="18" height="96" rx="9" />
      <rect x="80" y="2" width="18" height="96" rx="9" />
    </>
  ),
  "coffee-table": (
    <>
      <rect x="3" y="3" width="94" height="94" rx="10" />
      <rect x="14" y="16" width="72" height="68" rx="6" strokeOpacity="0.5" />
    </>
  ),
  tv: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="12" y="40" width="76" height="16" rx="2" />
      <path d="M50 56 V70" />
    </>
  ),
  desk: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="30" y="12" width="40" height="10" rx="2" />
      <rect x="34" y="50" width="32" height="16" rx="3" strokeOpacity="0.6" />
      <path d="M78 12 H90 V24" strokeOpacity="0.5" />
    </>
  ),
  chair: (
    <>
      <rect x="10" y="26" width="80" height="70" rx="16" />
      <rect x="12" y="4" width="76" height="18" rx="8" />
      <path d="M30 24 V30 M70 24 V30" />
    </>
  ),
  "dining-table": (
    <>
      <rect x="2" y="2" width="96" height="96" rx="4" />
      <rect x="10" y="12" width="80" height="76" rx="2" strokeOpacity="0.4" />
    </>
  ),
  sideboard: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <path d="M26 2 V98 M50 2 V98 M74 2 V98" strokeOpacity="0.7" />
    </>
  ),
  bookshelf: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="1" />
      <path d="M6 30 H94" strokeOpacity="0.5" />
      <path d="M14 30 V94 M22 30 V94 M28 30 V94 M40 30 V94 M48 30 V94 M60 30 V94 M66 30 V94 M76 30 V94 M86 30 V94" strokeOpacity="0.6" />
    </>
  ),
  cabinet: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <path d="M2 34 H98 M2 66 H98" />
      <path d="M44 18 H56 M44 50 H56 M44 82 H56" />
    </>
  ),
  plant: (
    <>
      <circle cx="50" cy="50" r="46" strokeOpacity="0.5" />
      <path d="M50 50 Q30 18 50 6 Q70 18 50 50 Z" />
      <path d="M50 50 Q82 30 94 50 Q82 70 50 50 Z" />
      <path d="M50 50 Q70 82 50 94 Q30 82 50 50 Z" />
      <path d="M50 50 Q18 70 6 50 Q18 30 50 50 Z" />
      <circle cx="50" cy="50" r="5" />
    </>
  ),
  lamp: (
    <>
      <circle cx="50" cy="50" r="44" />
      <circle cx="50" cy="50" r="12" />
      <path d="M50 6 V38 M50 62 V94 M6 50 H38 M62 50 H94" strokeOpacity="0.5" />
    </>
  ),
  crib: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="8" y="8" width="84" height="84" rx="2" strokeOpacity="0.5" />
      <path d={slats} />
      <rect x="30" y="14" width="40" height="14" rx="5" strokeOpacity="0.6" />
    </>
  ),
  bench: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="12" />
      <rect x="10" y="10" width="80" height="80" rx="9" strokeOpacity="0.5" />
      <circle cx="35" cy="35" r="1.5" />
      <circle cx="65" cy="35" r="1.5" />
      <circle cx="35" cy="65" r="1.5" />
      <circle cx="65" cy="65" r="1.5" />
    </>
  ),
  piano: (
    <>
      <rect x="2" y="2" width="96" height="60" rx="2" />
      <rect x="2" y="62" width="96" height="22" />
      <path d={keys(10, 90, 8)} strokeOpacity="0.5" />
      <rect x="30" y="88" width="40" height="10" rx="2" strokeOpacity="0.6" />
    </>
  ),
  rug: (
    <>
      <rect x="6" y="6" width="88" height="88" rx="2" />
      <rect x="14" y="14" width="72" height="72" rx="2" strokeOpacity="0.5" />
      <path d={fringe} strokeOpacity="0.6" />
    </>
  ),
  sink: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="4" />
      <ellipse cx="50" cy="58" rx="36" ry="32" />
      <circle cx="50" cy="62" r="3" />
      <path d="M50 8 V22" />
      <circle cx="50" cy="8" r="3" strokeOpacity="0.6" />
    </>
  ),
  toilet: (
    <>
      <rect x="14" y="2" width="72" height="24" rx="4" />
      <path d="M22 26 C10 50 18 98 50 98 C82 98 90 50 78 26" />
      <ellipse cx="50" cy="62" rx="20" ry="24" strokeOpacity="0.5" />
    </>
  ),
  shower: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="9" y="9" width="82" height="82" rx="2" strokeOpacity="0.5" />
      <path d="M9 9 L91 91 M91 9 L9 91" strokeOpacity="0.25" />
      <circle cx="50" cy="50" r="6" />
      <circle cx="82" cy="18" r="5" strokeOpacity="0.7" />
    </>
  ),
  bathtub: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="6" />
      <rect x="10" y="10" width="80" height="82" rx="22" />
      <circle cx="50" cy="80" r="3" />
      <path d="M44 4 V10 M56 4 V10" strokeOpacity="0.6" />
    </>
  ),
  "kitchen-sink": (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="10" y="24" width="36" height="64" rx="6" />
      <rect x="54" y="24" width="36" height="64" rx="6" />
      <circle cx="28" cy="56" r="2.5" />
      <circle cx="72" cy="56" r="2.5" />
      <path d="M50 8 V18" />
      <circle cx="50" cy="8" r="3" strokeOpacity="0.6" />
    </>
  ),
  stove: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <circle cx="30" cy="30" r="14" />
      <circle cx="70" cy="30" r="14" />
      <circle cx="30" cy="68" r="14" />
      <circle cx="70" cy="68" r="14" />
      <circle cx="30" cy="30" r="6" strokeOpacity="0.5" />
      <circle cx="70" cy="30" r="6" strokeOpacity="0.5" />
      <circle cx="30" cy="68" r="6" strokeOpacity="0.5" />
      <circle cx="70" cy="68" r="6" strokeOpacity="0.5" />
      <path d="M2 88 H98" strokeOpacity="0.5" />
    </>
  ),
  fridge: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="3" />
      <rect x="8" y="8" width="84" height="76" rx="2" strokeOpacity="0.5" />
      <path d="M2 88 H98" />
      <path d="M68 93 H88" />
    </>
  ),
  dishwasher: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <rect x="10" y="10" width="80" height="68" rx="2" strokeOpacity="0.5" />
      <path d="M10 30 H90 M10 54 H90" strokeOpacity="0.3" />
      <path d="M2 86 H98" />
      <circle cx="20" cy="92" r="2" />
    </>
  ),
  "washing-machine": (
    <>
      <rect x="2" y="2" width="96" height="96" rx="4" />
      <path d="M2 18 H98" />
      <circle cx="80" cy="10" r="3" />
      <circle cx="50" cy="58" r="30" />
      <circle cx="50" cy="58" r="20" strokeOpacity="0.5" />
    </>
  ),
  counter: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="1" />
      <path d="M2 84 H98" strokeOpacity="0.5" />
      <path d="M20 2 L2 20 M40 2 L2 40 M60 2 L2 60" strokeOpacity="0.2" />
    </>
  ),
  generic: <rect x="2" y="2" width="96" height="96" rx="4" />,
};

export function FurnitureSymbol({
  kind,
  x = 0,
  y = 0,
  width,
  height,
  stroke = "currentColor",
  strokeWidth = 1.25,
  fill = "none",
  label,
}: {
  kind: SymbolKind;
  /** Item name; the plain "generic" box shows its initials. */
  label?: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
}) {
  const shape = (
    <svg x={x} y={y} width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible" className="sym" aria-hidden>
      <g fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {shapes[kind]}
      </g>
    </svg>
  );
  if (kind !== "generic" || !label) return shape;
  return (
    <g aria-hidden>
      {shape}
      <SymbolInitials name={label} x={x} y={y} width={width} height={height} color={stroke} />
    </g>
  );
}

/**
 * The initials drawn on a plain "generic" box. Drawn outside the stretched viewBox so the letters keep
 * their proportions. The editor draws these in a separate, non-interactive layer.
 */
export function SymbolInitials({ name, x, y, width, height, color }: { name: string; x: number; y: number; width: number; height: number; color: string }) {
  const text = initials(name);
  if (!text) return null;
  const fontSize = Math.min(width, height) * (text.length > 1 ? 0.28 : 0.34);
  return (
    <text
      aria-hidden
      x={x + width / 2}
      y={y + height / 2}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fontWeight={600}
      fill={color}
      fillOpacity={0.6}
      style={{ letterSpacing: "0.02em", userSelect: "none" }}
    >
      {text}
    </text>
  );
}

/** A furniture symbol scaled to fit a square icon box, keeping proportions. */
export function SymbolIcon({
  name,
  symbol,
  w,
  l,
  size = 36,
  className,
}: {
  name: string;
  /** The admin's choice; empty means "automatic from the name". */
  symbol?: SymbolKind | null;
  w: number;
  l: number;
  size?: number;
  className?: string;
}) {
  const pad = 4;
  const scale = (size - pad * 2) / Math.max(w, l);
  const sw = w * scale;
  const sh = l * scale;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden>
      <FurnitureSymbol kind={resolveSymbol({ name, symbol })} label={name} x={(size - sw) / 2} y={(size - sh) / 2} width={sw} height={sh} />
    </svg>
  );
}
