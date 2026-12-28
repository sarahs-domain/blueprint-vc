import type { Furniture, Opening, PlacedItem } from "../../types";
import type { Issue } from "../editor/issues";
import { facingGap, footprint, rectsOverlap, type LayoutAnalysis, type Rect, type RoomSize } from "../../lib/geometry";

/** The open strip between two facing rectangles. */
function gapStrip(a: Rect, b: Rect): Rect {
  const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w);
  const y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 - x0 > 0) return { x: x0, y: Math.min(a.y + a.h, b.y + b.h), w: x1 - x0, h: Math.abs(Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)) };
  return { x: Math.min(a.x + a.w, b.x + b.w), y: y0, w: Math.abs(Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)), h: y1 - y0 };
}

/**
 * PROTOTYPE ONLY. Stands in for the server-side AI call (Phase 6) so the
 * panel's states can be reviewed. It is rule-based, reads the same data the
 * real request will send (dimensions, footprints, metrics, issues), and never
 * modifies the layout.
 */
export interface Recommendation {
  title: string;
  body: string;
}

const storage = /wardrobe|shelf|bookcase|sideboard|dresser|cabinet|tv/i;

export function mockRecommendations(
  room: RoomSize,
  items: PlacedItem[],
  analysis: LayoutAnalysis,
  issues: Issue[],
  labels: Map<string, string>,
  furnitureById: Map<string, Furniture>,
  openings: Opening[] = [],
  doorLabels: Map<string, string> = new Map(),
): Recommendation[] {
  const recs: Recommendation[] = [];
  const problems = issues.filter((i) => i.severity === "problem");

  if (!analysis.isValid) {
    recs.push({
      title: "Fix the placement first",
      body: `${problems.slice(0, 2).map((i) => i.text).join("; ")}${problems.length > 2 ? `; and ${problems.length - 2} more` : ""}. The space figures will be reliable once these are sorted.`,
    });
  } else if (analysis.occupancyPercent !== null) {
    const p = analysis.occupancyPercent;
    if (p > 45)
      recs.push({
        title: "The room is quite full",
        body: `Furniture covers ${p.toFixed(0)}% of the floor. Above roughly 40–45% rooms tend to feel cramped; consider removing or downsizing one larger piece.`,
      });
    else if (p < 18)
      recs.push({
        title: "There's room to spare",
        body: `Only ${p.toFixed(0)}% of the floor is used, leaving ${analysis.freeArea!.toFixed(1)} m² free. You could add storage or seating without crowding the space.`,
      });
    else
      recs.push({
        title: "Balanced use of space",
        body: `At ${p.toFixed(0)}% occupancy the room keeps ${analysis.freeArea!.toFixed(1)} m² of open floor, a comfortable range for everyday use.`,
      });
  }

  // Tight walkways between facing pieces
  const tight: { a: string; b: string; gap: number }[] = [];
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const ra = footprint(items[i]!);
      const rb = footprint(items[j]!);
      const g = facingGap(ra, rb);
      // < 20 cm reads as a deliberate placement (e.g. nightstand by a bed), not a walkway
      if (g === null || g < 0.2 || g >= 0.6) continue;
      const strip = gapStrip(ra, rb);
      const blocked = items.some((k, idx) => idx !== i && idx !== j && rectsOverlap(footprint(k), strip));
      if (!blocked) tight.push({ a: items[i]!.id, b: items[j]!.id, gap: g });
    }
  tight.sort((x, y) => x.gap - y.gap);
  for (const t of tight.slice(0, 2)) {
    recs.push({
      title: `Tight gap: ${labels.get(t.a)} ↔ ${labels.get(t.b)}`,
      body: `Only ${(t.gap * 100).toFixed(0)} cm separates them. A comfortable walkway is usually 60–90 cm; nudge one piece if this is a path you use.`,
    });
  }

  // Storage pieces not against a wall
  const floating = items.filter((i) => {
    const name = furnitureById.get(i.furnitureId)?.name ?? "";
    if (!storage.test(name)) return false;
    const r = footprint(i);
    const d = Math.min(r.x, r.y, room.width - (r.x + r.w), room.length - (r.y + r.h));
    return d > 0.15;
  });
  if (floating[0]) {
    recs.push({
      title: `Move ${labels.get(floating[0].id)} to a wall`,
      body: "Storage and media pieces usually work best along a wall, freeing the centre of the room for movement.",
    });
  }

  // Doors: furniture in the swing
  for (const [doorId, itemId] of analysis.clearancePairs.slice(0, 1)) {
    const door = (doorLabels.get(doorId) ?? "door").toLowerCase();
    recs.push({
      title: `Keep the ${door} swing clear`,
      body: `${labels.get(itemId)} sits where the ${door} opens, so it won't open fully. Slide it out of the shaded area or flip the door's hinge side.`,
    });
  }

  // Tall storage in front of a window
  const windows = openings.filter((o) => o.kind === "window");
  const blocksWindow = items.find((i) => {
    const name = furnitureById.get(i.furnitureId)?.name ?? "";
    if (!/wardrobe|shelf|bookcase|cabinet/i.test(name)) return false;
    const r = footprint(i);
    return windows.some((w) => {
      const near = { top: r.y, bottom: room.length - (r.y + r.h), left: r.x, right: room.width - (r.x + r.w) }[w.wall];
      const [a0, a1] = w.wall === "top" || w.wall === "bottom" ? [r.x, r.x + r.w] : [r.y, r.y + r.h];
      return near < 0.3 && a0 < w.offset + w.width && a1 > w.offset;
    });
  });
  if (blocksWindow) {
    recs.push({
      title: `${labels.get(blocksWindow.id)} covers a window`,
      body: "Tall pieces in front of a window block daylight. A lower piece fits there better, or move this one to a solid wall.",
    });
  }

  if (openings.length === 0) {
    recs.push({
      title: "Mark your doors and windows",
      body: "The plan has no doors or windows yet, so I can't check whether anything blocks them. Add them in the editor; it takes a few seconds.",
    });
  } else if (!openings.some((o) => o.kind === "door")) {
    recs.push({
      title: "Mark the door",
      body: "Windows are marked but no door. Add it so the swing space (about 80–90 cm) can be kept clear.",
    });
  }

  return recs.slice(0, 5);
}
