import type { SymbolKind } from "./components/FurnitureSymbol";
export type Role = "user" | "admin";
export type Rotation = 0 | 90 | 180 | 270;
export const ROTATIONS: Rotation[] = [0, 90, 180, 270];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Category {
  id: string;
  name: string;
  active: boolean;
}

/** Catalog item. Dimensions in meters: width = X (horizontal), length = Y (vertical). */
export interface Furniture {
  id: string;
  name: string;
  categoryId: string;
  defaultWidth: number;
  defaultLength: number;
  status: "active" | "inactive";
  /** Drawing chosen by an admin; null or missing means "match it from the name". */
  symbol?: SymbolKind | null;
}

/**
 * A furniture instance in a project. All values in meters.
 * `width`/`length` are the unrotated X/Y sizes; (x, y) is the top-left corner
 * of the rotated footprint (SPEC §7).
 */
export interface PlacedItem {
  id: string;
  furnitureId: string;
  x: number;
  y: number;
  width: number;
  length: number;
  rotation: Rotation;
}

export type Wall = "top" | "right" | "bottom" | "left";
export const WALLS: Wall[] = ["top", "right", "bottom", "left"];

/**
 * A door or window set into one wall. `offset` is measured along the wall from
 * its start (the left end of top/bottom walls, the top end of left/right walls).
 * Doors open into the room; `hinge` says which end the door is hinged at.
 */
export interface Opening {
  id: string;
  kind: "door" | "window";
  wall: Wall;
  offset: number;
  width: number;
  hinge: "start" | "end";
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  openings: Opening[];
  createdAt: string;
  updatedAt: string;
}
