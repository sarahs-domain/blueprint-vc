import type { ReactNode } from "react";

/**
 * Top-down line-art furniture symbols, drawn in a 100×100 box and stretched to
 * the item's footprint (strokes stay hairline via the `.sym` CSS rule).
 * Symbols are drawn in the unrotated orientation: "back"/headboard at the top.
 */

export type SymbolKind =
  | "bed"
  | "single-bed"
  | "nightstand"
  | "dresser"
  | "wardrobe"
  | "sofa"
  | "armchair"
  | "coffee-table"
  | "tv"
  | "desk"
  | "chair"
  | "dining-table"
  | "sideboard"
  | "bookshelf"
  | "cabinet"
  | "plant"
  | "lamp"
  | "generic";

const rules: [RegExp, SymbolKind][] = [
  [/single bed|bunk|day ?bed/, "single-bed"],
  [/bed(?!side)/, "bed"],
  [/night ?stand|bedside/, "nightstand"],
  [/dresser|chest of drawers/, "dresser"],
  [/wardrobe|closet|armoire/, "wardrobe"],
  [/sofa|couch|settee|loveseat/, "sofa"],
  [/armchair|lounge chair|recliner/, "armchair"],
  [/coffee table|side table|end table/, "coffee-table"],
  [/tv|media|television/, "tv"],
  [/desk/, "desk"],
  [/chair|stool/, "chair"],
  [/table/, "dining-table"],
  [/sideboard|credenza|buffet|console/, "sideboard"],
  [/shelf|bookcase/, "bookshelf"],
  [/cabinet|drawer/, "cabinet"],
  [/plant|tree|planter/, "plant"],
  [/lamp|light/, "lamp"],
];

/** Pick a symbol from the catalog name (no extra catalog field needed). */
export function symbolFor(name: string): SymbolKind {
  const n = name.toLowerCase();
  return rules.find(([re]) => re.test(n))?.[1] ?? "generic";
}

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
  generic: (
    <>
      <rect x="2" y="2" width="96" height="96" rx="2" />
      <path d="M2 2 L98 98 M98 2 L2 98" strokeDasharray="4 4" strokeOpacity="0.5" />
    </>
  ),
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
}: {
  kind: SymbolKind;
  x?: number;
  y?: number;
  width: number;
  height: number;
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
}) {
  return (
    <svg x={x} y={y} width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible" className="sym" aria-hidden>
      <g fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {shapes[kind]}
      </g>
    </svg>
  );
}

/** A furniture symbol scaled to fit a square icon box, keeping proportions. */
export function SymbolIcon({ name, w, l, size = 36, className }: { name: string; w: number; l: number; size?: number; className?: string }) {
  const pad = 4;
  const scale = (size - pad * 2) / Math.max(w, l);
  const sw = w * scale;
  const sh = l * scale;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden>
      <FurnitureSymbol kind={symbolFor(name)} x={(size - sw) / 2} y={(size - sh) / 2} width={sw} height={sh} />
    </svg>
  );
}
