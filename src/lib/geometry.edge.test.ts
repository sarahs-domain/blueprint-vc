import { describe, expect, it } from "vitest";
import { analyzeLayout, boundsOverflow, footprint, isOutOfBounds, rectsOverlap } from "./geometry";
import type { PlacedItem, Rotation } from "../types";

/** Phase 3: edge cases behind AC-03 to AC-07 (SPEC §7 tolerance and rotation rules). */

const item = (id: string, x: number, y: number, width = 1, length = 1, rotation: Rotation = 0): PlacedItem => ({
  id,
  furnitureId: "f",
  x,
  y,
  width,
  length,
  rotation,
});
const room = { width: 4, length: 5 };

describe("AC-03 / AC-04: overlap tolerance", () => {
  it("floating-point noise at a shared edge is not an overlap (0.1 + 0.2 ≠ 0.3)", () => {
    // 0.1 + 0.2 = 0.30000000000000004, so b starts a hair "inside" a
    const a = item("a", 0, 0, 0.1 + 0.2, 1);
    const b = item("b", 0.3, 0, 1, 1);
    expect(analyzeLayout(room, [a, b]).overlapIds.size).toBe(0);
  });

  it("a real 1 mm overlap (the storage precision) is flagged", () => {
    expect(analyzeLayout(room, [item("a", 0, 0), item("b", 0.999, 0)]).overlapPairs).toEqual([["a", "b"]]);
  });

  it("corner contact only is not an overlap", () => {
    expect(analyzeLayout(room, [item("a", 0, 0), item("b", 1, 1)]).overlapIds.size).toBe(0);
  });

  it("an item fully inside another is an overlap", () => {
    expect(analyzeLayout(room, [item("big", 0, 0, 2, 2), item("small", 0.5, 0.5, 0.5, 0.5)]).overlapIds.size).toBe(2);
  });

  it("identical footprints overlap", () => {
    expect(rectsOverlap({ x: 1, y: 1, w: 1, h: 1 }, { x: 1, y: 1, w: 1, h: 1 })).toBe(true);
  });

  it("every overlapping pair is reported once, and only items in a pair are flagged", () => {
    const a = analyzeLayout(room, [item("a", 0, 0, 2, 1), item("b", 1, 0.5), item("c", 1.5, 0), item("d", 3, 4)]);
    expect(a.overlapPairs).toEqual([
      ["a", "b"],
      ["a", "c"],
      ["b", "c"],
    ]);
    expect([...a.overlapIds].sort()).toEqual(["a", "b", "c"]);
    expect(a.issueCount).toBe(3);
  });
});

describe("AC-05: room bounds", () => {
  it("touching every wall is valid", () => {
    expect(analyzeLayout(room, [item("tl", 0, 0), item("br", 3, 4)]).isValid).toBe(true);
    expect(analyzeLayout(room, [item("full", 0, 0, 4, 5)]).isValid).toBe(true);
  });

  it.each([
    ["left", -0.01, 0],
    ["top", 0, -0.01],
    ["right", 3.01, 0],
    ["bottom", 0, 4.01],
  ] as const)("crossing the %s wall by 1 cm is out of bounds", (wall, x, y) => {
    const r = footprint(item("a", x, y));
    expect(isOutOfBounds(r, room)).toBe(true);
    expect(boundsOverflow(r, room)[wall]).toBeCloseTo(0.01);
  });

  it("floating-point noise at a wall is not out of bounds", () => {
    // 0.1 + 1.1 = 1.2000000000000002: flush with the wall of a 1.2 m wide room, not past it
    expect(0.1 + 1.1).toBeGreaterThan(1.2);
    expect(isOutOfBounds({ x: 0.1, y: 0, w: 1.1, h: 1 }, { width: 1.2, length: 2 })).toBe(false);
  });

  it("an item larger than the room overflows on both sides it crosses", () => {
    const o = boundsOverflow(footprint(item("a", -1, 0, 6, 1)), room);
    expect(o.left).toBeCloseTo(1);
    expect(o.right).toBeCloseTo(1);
  });

  it("broken coordinates are flagged instead of passing silently", () => {
    expect(analyzeLayout(room, [item("a", Number.NaN, 0)]).outOfBoundsIds.has("a")).toBe(true);
    expect(analyzeLayout(room, [item("a", 0, Number.POSITIVE_INFINITY)]).outOfBoundsIds.has("a")).toBe(true);
    expect(analyzeLayout(room, [item("a", 0, 0, Number.NaN, 1)]).isValid).toBe(false);
  });
});

describe("AC-06: rotation", () => {
  it.each([
    [0, 1.4, 0.7],
    [90, 0.7, 1.4],
    [180, 1.4, 0.7],
    [270, 0.7, 1.4],
  ] as const)("at %i° a 1.4 × 0.7 m item covers %f × %f m", (rotation, w, h) => {
    expect(footprint(item("a", 0, 0, 1.4, 0.7, rotation))).toEqual({ x: 0, y: 0, w, h });
  });

  it("the top-left anchor stays put when rotating", () => {
    for (const rotation of [0, 90, 180, 270] as const) {
      expect(footprint(item("a", 1.2, 2.3, 1.4, 0.7, rotation))).toMatchObject({ x: 1.2, y: 2.3 });
    }
  });

  it("warnings update: rotating can create an overlap…", () => {
    const desk = (r: Rotation) => item("desk", 0, 0, 1.4, 0.7, r);
    const chair = item("chair", 0, 1, 0.5, 0.5);
    expect(analyzeLayout(room, [desk(0), chair]).isValid).toBe(true);
    expect(analyzeLayout(room, [desk(90), chair]).overlapPairs).toEqual([["desk", "chair"]]);
  });

  it("…or clear one, and the same goes for bounds at the bottom wall", () => {
    const tall = (r: Rotation) => item("t", 0, 4, 0.7, 1.4, r);
    expect(analyzeLayout(room, [tall(0)]).outOfBoundsIds.has("t")).toBe(true);
    expect(analyzeLayout(room, [tall(270)]).isValid).toBe(true);
  });
});

describe("AC-07: area metrics", () => {
  it("rotation doesn't change an item's area", () => {
    const a = analyzeLayout(room, [item("a", 0, 0, 2, 1, 90), item("b", 2, 0, 1, 1, 270)]);
    expect(a.occupiedArea).toBeCloseTo(3);
    expect(a.freeArea).toBeCloseTo(17);
    expect(a.occupancyPercent).toBeCloseTo(15);
  });

  it("an empty room is 0% occupied", () => {
    const a = analyzeLayout(room, []);
    expect(a).toMatchObject({ totalArea: 20, occupiedArea: 0, freeArea: 20, occupancyPercent: 0, isValid: true });
  });

  it("a room filled edge to edge is 100% occupied, with no overlaps", () => {
    const a = analyzeLayout(room, [item("a", 0, 0, 2, 5), item("b", 2, 0, 2, 5)]);
    expect(a.isValid).toBe(true);
    expect(a.occupancyPercent).toBeCloseTo(100);
    expect(a.freeArea).toBeCloseTo(0);
  });

  it("an out-of-bounds item also withholds the metrics (no misleading numbers)", () => {
    const a = analyzeLayout(room, [item("a", 3.5, 0)]);
    expect(a.occupiedArea).toBeNull();
    expect(a.freeArea).toBeNull();
    expect(a.occupancyPercent).toBeNull();
    expect(a.totalArea).toBe(20);
  });

  it("fractional rooms use the exact product (3.25 × 4.1 m)", () => {
    expect(analyzeLayout({ width: 3.25, length: 4.1 }, []).totalArea).toBeCloseTo(13.325, 9);
  });
});
