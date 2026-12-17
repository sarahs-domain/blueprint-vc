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

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  createdAt: string;
  updatedAt: string;
}
