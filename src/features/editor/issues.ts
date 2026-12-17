import type { Furniture, PlacedItem } from "../../types";
import { boundsOverflow, footprint, type LayoutAnalysis, type RoomSize } from "../../lib/geometry";

export interface Issue {
  key: string;
  kind: "overlap" | "bounds";
  itemIds: string[];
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

export function describeIssues(
  items: PlacedItem[],
  analysis: LayoutAnalysis,
  labels: Map<string, string>,
  room: RoomSize,
): Issue[] {
  const out: Issue[] = [];
  for (const [a, b] of analysis.overlapPairs) {
    out.push({ key: `o-${a}-${b}`, kind: "overlap", itemIds: [a, b], text: `${labels.get(a)} overlaps ${labels.get(b)}` });
  }
  for (const i of items) {
    if (!analysis.outOfBoundsIds.has(i.id)) continue;
    const o = boundsOverflow(footprint(i), room);
    const sides = (["left", "top", "right", "bottom"] as const).filter((s) => o[s] > 0);
    const worst = Math.max(...sides.map((s) => o[s]));
    const where = sides.map((s) => (s === "top" ? "top" : s === "bottom" ? "bottom" : s)).join(" and ");
    out.push({
      key: `b-${i.id}`,
      kind: "bounds",
      itemIds: [i.id],
      text: `${labels.get(i.id)} extends ${worst.toFixed(2)} m past the ${where} wall${sides.length > 1 ? "s" : ""}`,
    });
  }
  return out;
}
