import type { Opening, PlacedItem, Rotation, Wall } from "../types";

/** Floating-point tolerance (meters) for overlap and bounds checks: far below the 1 mm storage precision. */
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
  // A broken number (NaN/Infinity) can't be placed anywhere: flag it rather than let every
  // comparison below quietly come out false.
  if (![r.x, r.y, r.w, r.h].every(Number.isFinite)) return true;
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

export function wallLength(wall: Wall, room: RoomSize) {
  return wall === "top" || wall === "bottom" ? room.width : room.length;
}

/** Point on the plan for a distance `t` along a wall (meters). */
export function wallPoint(wall: Wall, t: number, room: RoomSize) {
  switch (wall) {
    case "top":
      return { x: t, y: 0 };
    case "bottom":
      return { x: t, y: room.length };
    case "left":
      return { x: 0, y: t };
    case "right":
      return { x: room.width, y: t };
  }
}

/**
 * Keep-clear zone of a door: the square its leaf sweeps when opening into the
 * room (width × width, against the wall). Windows have none.
 */
export function doorClearance(o: Opening, room: RoomSize): Rect | null {
  if (o.kind !== "door") return null;
  const d = o.width;
  switch (o.wall) {
    case "top":
      return { x: o.offset, y: 0, w: d, h: d };
    case "bottom":
      return { x: o.offset, y: room.length - d, w: d, h: d };
    case "left":
      return { x: 0, y: o.offset, w: d, h: d };
    case "right":
      return { x: room.width - d, y: o.offset, w: d, h: d };
  }
}

/** Nearest wall to a point and the distance along it. */
export function nearestWall(px: number, py: number, room: RoomSize): { wall: Wall; t: number } {
  const c: { wall: Wall; d: number; t: number }[] = [
    { wall: "top", d: Math.abs(py), t: px },
    { wall: "bottom", d: Math.abs(py - room.length), t: px },
    { wall: "left", d: Math.abs(px), t: py },
    { wall: "right", d: Math.abs(px - room.width), t: py },
  ];
  c.sort((a, b) => a.d - b.d);
  return { wall: c[0]!.wall, t: c[0]!.t };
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
  /** Soft warnings: furniture in a door's swing. Don't affect metrics. */
  clearancePairs: [string, string][];
  blockedDoorIds: Set<string>;
  blockingItemIds: Set<string>;
}

export function analyzeLayout(room: RoomSize, items: PlacedItem[], openings: Opening[] = []): LayoutAnalysis {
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

  const clearancePairs: [string, string][] = [];
  const blockedDoorIds = new Set<string>();
  const blockingItemIds = new Set<string>();
  for (const o of openings) {
    const zone = doorClearance(o, room);
    if (!zone) continue;
    for (const { id, r } of rects) {
      if (rectsOverlap(zone, r)) {
        clearancePairs.push([o.id, id]);
        blockedDoorIds.add(o.id);
        blockingItemIds.add(id);
      }
    }
  }

  return {
    clearancePairs,
    blockedDoorIds,
    blockingItemIds,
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
