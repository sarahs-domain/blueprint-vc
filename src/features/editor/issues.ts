import type { Furniture, Opening, PlacedItem, Wall } from "../../types";
import { boundsOverflow, footprint, type LayoutAnalysis, type RoomSize } from "../../lib/geometry";

/**
 * "problem": overlap / outside the room. Blocks the metrics (SPEC §7).
 * "heads-up": furniture in a door's swing. Advisory, metrics still shown.
 */
export interface Issue {
  key: string;
  kind: "overlap" | "bounds" | "door";
  severity: "problem" | "heads-up";
  itemIds: string[];
  openingId?: string;
  text: string;
}

/** Human labels; duplicates get a number ("Nightstand 2"). */
export function itemLabels(items: PlacedItem[], furnitureById: Map<string, Furniture>) {
  const total = new Map<string, number>();
  for (const i of items) total.set(i.furnitureId, (total.get(i.furnitureId) ?? 0) + 1);
  const seen = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const i of items) {
    const name = furnitureById.get(i.furnitureId)?.name ?? "Item";
    const n = (seen.get(i.furnitureId) ?? 0) + 1;
    seen.set(i.furnitureId, n);
    labels.set(i.id, (total.get(i.furnitureId) ?? 0) > 1 ? `${name} ${n}` : name);
  }
  return labels;
}

export function openingLabels(openings: Opening[]) {
  const total = { door: 0, window: 0 };
  for (const o of openings) total[o.kind]++;
  const seen = { door: 0, window: 0 };
  const labels = new Map<string, string>();
  for (const o of openings) {
    seen[o.kind]++;
    const base = o.kind === "door" ? "Door" : "Window";
    labels.set(o.id, total[o.kind] > 1 ? `${base} ${seen[o.kind]}` : base);
  }
  return labels;
}

/** Friendly distance: "11 cm", "1.20 m". */
export const friendlyLength = (m: number) => (m < 1 ? `${Math.max(1, Math.round(m * 100))} cm` : `${m.toFixed(2)} m`);

export const wallName = (w: Wall) => w;

export function describeIssues(
  items: PlacedItem[],
  analysis: LayoutAnalysis,
  labels: Map<string, string>,
  room: RoomSize,
  doorLabels: Map<string, string> = new Map(),
): Issue[] {
  const out: Issue[] = [];
  for (const [a, b] of analysis.overlapPairs) {
    out.push({ key: `o-${a}-${b}`, kind: "overlap", severity: "problem", itemIds: [a, b], text: `${labels.get(a)} and ${labels.get(b)} overlap` });
  }
  for (const i of items) {
    if (!analysis.outOfBoundsIds.has(i.id)) continue;
    const o = boundsOverflow(footprint(i), room);
    const sides = (["left", "top", "right", "bottom"] as const).filter((s) => o[s] > 0);
    const worst = Math.max(...sides.map((s) => o[s]));
    out.push({
      key: `b-${i.id}`,
      kind: "bounds",
      severity: "problem",
      itemIds: [i.id],
      text: `${labels.get(i.id)} pokes ${friendlyLength(worst)} through the ${sides.join(" and ")} wall${sides.length > 1 ? "s" : ""}`,
    });
  }
  for (const [doorId, itemId] of analysis.clearancePairs) {
    out.push({
      key: `d-${doorId}-${itemId}`,
      kind: "door",
      severity: "heads-up",
      itemIds: [itemId],
      openingId: doorId,
      text: `${labels.get(itemId)} is in the way of the ${(doorLabels.get(doorId) ?? "door").toLowerCase()}`,
    });
  }
  return out;
}
