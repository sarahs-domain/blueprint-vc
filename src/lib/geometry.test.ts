import { describe, expect, it } from "vitest";
import { analyzeLayout, footprint } from "./geometry";
import type { PlacedItem, Rotation } from "../types";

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

describe("geometry (SPEC §7)", () => {
  it("AC-01: a 4 × 5 m room has a total area of 20 m²", () => {
    expect(analyzeLayout(room, []).totalArea).toBe(20);
  });

  it("AC-03: overlapping items are both flagged", () => {
    const a = analyzeLayout(room, [item("a", 0, 0), item("b", 0.5, 0.5)]);
    expect([...a.overlapIds].sort()).toEqual(["a", "b"]);
    expect(a.isValid).toBe(false);
  });

  it("AC-04: touching edges are not an overlap", () => {
    const a = analyzeLayout(room, [item("a", 0, 0), item("b", 1, 0)]);
    expect(a.overlapIds.size).toBe(0);
    expect(a.isValid).toBe(true);
  });

  it("AC-05: an item past the right wall is out of bounds", () => {
    const a = analyzeLayout(room, [item("a", 3.5, 0)]);
    expect(a.outOfBoundsIds.has("a")).toBe(true);
  });

  it("AC-06: rotating 90° swaps the effective footprint", () => {
    expect(footprint(item("a", 0, 0, 1.4, 0.7, 0))).toMatchObject({ w: 1.4, h: 0.7 });
    expect(footprint(item("a", 0, 0, 1.4, 0.7, 90))).toMatchObject({ w: 0.7, h: 1.4 });
    // A 1.4 m wide item rotated near the right wall now fits.
    expect(analyzeLayout(room, [item("a", 3.0, 0, 1.4, 0.7, 0)]).isValid).toBe(false);
    expect(analyzeLayout(room, [item("a", 3.0, 0, 1.4, 0.7, 90)]).isValid).toBe(true);
  });

  it("AC-07: 2 m² + 1 m² in a 20 m² room → 3 / 17 m², 15%", () => {
    const a = analyzeLayout(room, [item("a", 0, 0, 2, 1), item("b", 2, 0, 1, 1)]);
    expect(a.occupiedArea).toBeCloseTo(3);
    expect(a.freeArea).toBeCloseTo(17);
    expect(a.occupancyPercent).toBeCloseTo(15);
  });

  it("metrics are unavailable for invalid layouts", () => {
    const a = analyzeLayout(room, [item("a", 0, 0), item("b", 0.5, 0.5)]);
    expect(a.occupiedArea).toBeNull();
    expect(a.occupancyPercent).toBeNull();
    expect(a.totalArea).toBe(20);
  });
});
