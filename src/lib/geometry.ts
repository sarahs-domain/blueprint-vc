import type { PlacedItem, Rotation } from "../types";

/** Floating-point tolerance shared by client and (later) server checks. */
export const EPS = 1e-6;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomSize {
  width: number;
  length: number;
}

export function effectiveSize(width: number, length: number, rotation: Rotation) {
  return rotation === 90 || rotation === 270 ? { w: length, h: width } : { w: width, h: length };
}

/** Axis-aligned footprint of a placed item on the plan. */
export function footprint(item: Pick<PlacedItem, "x" | "y" | "width" | "length" | "rotation">): Rect {
  const { w, h } = effectiveSize(item.width, item.length, item.rotation);
  return { x: item.x, y: item.y, w, h };
}

/** How far a footprint extends past each wall (0 when inside). Touching is valid. */
export function boundsOverflow(r: Rect, room: RoomSize) {
  const clean = (v: number) => (v > EPS ? v : 0);
  return {
    left: clean(-r.x),
    top: clean(-r.y),
    right: clean(r.x + r.w - room.width),
    bottom: clean(r.y + r.h - room.length),
  };
}

export function isOutOfBounds(r: Rect, room: RoomSize) {
  const o = boundsOverflow(r, room);
  return o.left > 0 || o.top > 0 || o.right > 0 || o.bottom > 0;
}

/** True only when the intersection has positive area; edge/corner contact is allowed. */
export function rectsOverlap(a: Rect, b: Rect) {
  const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ix > EPS && iy > EPS;
}

/**
 * Clear distance between two facing rectangles (they share a span on one axis),
 * or null when they don't face each other or overlap.
 */
export function facingGap(a: Rect, b: Rect): number | null {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (ox > EPS && oy > EPS) return null;
  if (ox > EPS) return Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  if (oy > EPS) return Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  return null;
}

export interface LayoutAnalysis {
  totalArea: number;
  /** null when the layout has issues (SPEC §7: metrics unavailable). */
  occupiedArea: number | null;
  freeArea: number | null;
  occupancyPercent: number | null;
  overlapPairs: [string, string][];
  overlapIds: Set<string>;
  outOfBoundsIds: Set<string>;
  issueCount: number;
  isValid: boolean;
}

export function analyzeLayout(room: RoomSize, items: PlacedItem[]): LayoutAnalysis {
  const rects = items.map((i) => ({ id: i.id, r: footprint(i) }));
  const overlapPairs: [string, string][] = [];
  const overlapIds = new Set<string>();
  const outOfBoundsIds = new Set<string>();

  for (let i = 0; i < rects.length; i++) {
    if (isOutOfBounds(rects[i].r, room)) outOfBoundsIds.add(rects[i].id);
    for (let j = i + 1; j < rects.length; j++) {
      if (rectsOverlap(rects[i].r, rects[j].r)) {
        overlapPairs.push([rects[i].id, rects[j].id]);
        overlapIds.add(rects[i].id);
        overlapIds.add(rects[j].id);
      }
    }
  }

  const totalArea = room.width * room.length;
  const isValid = overlapPairs.length === 0 && outOfBoundsIds.size === 0;
  const occupied = isValid ? rects.reduce((s, { r }) => s + r.w * r.h, 0) : null;

  return {
    totalArea,
    occupiedArea: occupied,
    freeArea: occupied === null ? null : totalArea - occupied,
    occupancyPercent: occupied === null ? null : (occupied / totalArea) * 100,
    overlapPairs,
    overlapIds,
    outOfBoundsIds,
    issueCount: overlapPairs.length + outOfBoundsIds.size,
    isValid,
  };
}

/** Round to millimetres (storage precision). */
export function roundMm(v: number) {
  return Math.round(v * 1000) / 1000;
}

export function snapTo(v: number, step: number) {
  return roundMm(Math.round(v / step) * step);
}
