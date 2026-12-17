import { describe, expect, it } from "vitest";
import { analyzeLayout, doorClearance, footprint, nearestWall } from "./geometry";
import type { Opening, PlacedItem, Rotation } from "../types";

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

  it("door swing: furniture inside the swing is a soft warning, not an invalid layout", () => {
    const door: Opening = { id: "d", kind: "door", wall: "bottom", offset: 1, width: 0.9, hinge: "start" };
    expect(doorClearance(door, room)).toMatchObject({ x: 1, y: 4.1, w: 0.9, h: 0.9 });
    const blocked = analyzeLayout(room, [item("a", 1.5, 4.5, 1, 0.5)], [door]);
    expect(blocked.blockedDoorIds.has("d")).toBe(true);
    expect(blocked.blockingItemIds.has("a")).toBe(true);
    expect(blocked.isValid).toBe(true);
    expect(blocked.occupancyPercent).not.toBeNull();
  });

  it("door swing: touching the swing edge is fine; windows have no swing", () => {
    const door: Opening = { id: "d", kind: "door", wall: "left", offset: 0, width: 0.8, hinge: "start" };
    const win: Opening = { id: "w", kind: "window", wall: "top", offset: 1, width: 1.2, hinge: "start" };
    const a = analyzeLayout(room, [item("a", 0.8, 0, 1, 1), item("b", 1, 0, 1, 1)], [door, win]);
    expect(a.clearancePairs).toHaveLength(0);
  });

  it("AC-16: furniture in a door swing gets a heads-up; layout stays valid; touching the edge clears it", () => {
    const door: Opening = { id: "d", kind: "door", wall: "bottom", offset: 1.5, width: 0.9, hinge: "start" };
    const inSwing = analyzeLayout(room, [item("a", 1.5, 4.0)], [door]);
    expect(inSwing.clearancePairs).toEqual([["d", "a"]]);
    expect(inSwing.isValid).toBe(true);
    expect(inSwing.occupancyPercent).toBeCloseTo(5);
    const touching = analyzeLayout(room, [item("a", 1.5, 3.1)], [door]);
    expect(touching.clearancePairs).toEqual([]);
  });

  it("nearestWall snaps a point to the closest wall", () => {
    expect(nearestWall(3.9, 2, room)).toEqual({ wall: "right", t: 2 });
    expect(nearestWall(1.2, 0.1, room)).toEqual({ wall: "top", t: 1.2 });
  });
});
