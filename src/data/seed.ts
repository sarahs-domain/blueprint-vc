import type { Category, Furniture, Opening, PlacedItem, Project, Rotation, User } from "../types";

/** Synthetic demo data for the frontend prototype. No real personal information. */

export const DEMO_PASSWORD_HINT = "any password with 8+ characters";

export const seedUsers: User[] = [
  { id: "u-dana", name: "Dana Cohen", email: "dana@demo.test", role: "user" },
  { id: "u-omar", name: "Omar Haddad", email: "omar@demo.test", role: "user" },
  { id: "u-admin", name: "Noa Admin", email: "admin@demo.test", role: "admin" },
];

export const seedCategories: Category[] = [
  { id: "c-bed", name: "Bedroom", active: true },
  { id: "c-living", name: "Living room", active: true },
  { id: "c-office", name: "Office", active: true },
  { id: "c-dining", name: "Dining", active: true },
  { id: "c-storage", name: "Storage", active: true },
  { id: "c-decor", name: "Decor", active: true },
];

const f = (
  id: string,
  name: string,
  categoryId: string,
  defaultWidth: number,
  defaultLength: number,
  status: Furniture["status"] = "active",
): Furniture => ({ id, name, categoryId, defaultWidth, defaultLength, status });

export const seedFurniture: Furniture[] = [
  f("f-dbed", "Double bed", "c-bed", 1.6, 2.0),
  f("f-sbed", "Single bed", "c-bed", 0.9, 2.0),
  f("f-night", "Nightstand", "c-bed", 0.45, 0.4),
  f("f-dresser", "Dresser", "c-bed", 1.0, 0.5),
  f("f-sofa", "Sofa (3-seat)", "c-living", 2.1, 0.9),
  f("f-arm", "Armchair", "c-living", 0.85, 0.85),
  f("f-coffee", "Coffee table", "c-living", 1.1, 0.6),
  f("f-tv", "TV stand", "c-living", 1.6, 0.4),
  f("f-desk", "Desk", "c-office", 1.4, 0.7),
  f("f-sdesk", "Small desk", "c-office", 1.0, 0.6),
  f("f-ochair", "Office chair", "c-office", 0.6, 0.6),
  f("f-dtable", "Dining table", "c-dining", 1.6, 0.9),
  f("f-dchair", "Dining chair", "c-dining", 0.45, 0.5),
  f("f-side", "Sideboard", "c-dining", 1.6, 0.45),
  f("f-ward", "Wardrobe", "c-storage", 1.2, 0.6),
  f("f-shelf", "Bookshelf", "c-storage", 0.8, 0.35),
  f("f-file", "Filing cabinet", "c-storage", 0.45, 0.6),
  f("f-plant", "Floor plant", "c-decor", 0.45, 0.45),
  f("f-lamp", "Floor lamp", "c-decor", 0.4, 0.4),
  f("f-vintage", "Vintage armchair", "c-living", 0.8, 0.8, "inactive"),
];

let n = 0;
const p = (furnitureId: string, x: number, y: number, rotation: Rotation = 0): PlacedItem => {
  const cat = seedFurniture.find((item) => item.id === furnitureId)!;
  return { id: `pi-${++n}`, furnitureId, x, y, width: cat.defaultWidth, length: cat.defaultLength, rotation };
};

let o = 0;
const door = (wall: Opening["wall"], offset: number, width = 0.9, hinge: Opening["hinge"] = "start"): Opening => ({
  id: `op-${++o}`,
  kind: "door",
  wall,
  offset,
  width,
  hinge,
});
const win = (wall: Opening["wall"], offset: number, width: number): Opening => ({ id: `op-${++o}`, kind: "window", wall, offset, width, hinge: "start" });

const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

export function seedProjects(): Project[] {
  n = 0;
  o = 0;
  return [
    {
      id: "p-bedroom",
      ownerId: "u-dana",
      name: "Bedroom",
      roomWidth: 3.6,
      roomLength: 4.2,
      createdAt: daysAgo(9),
      updatedAt: daysAgo(1),
      items: [
        p("f-dbed", 1.0, 0),
        p("f-night", 0.5, 0.05),
        p("f-night", 2.65, 0.05),
        p("f-ward", 3.0, 2.6, 90),
        p("f-dresser", 0, 3.7, 180),
        p("f-plant", 0.03, 0.05),
      ],
      openings: [door("bottom", 2.3, 0.8, "end"), win("top", 1.1, 1.4)],
    },
    {
      id: "p-office",
      ownerId: "u-dana",
      name: "Home office",
      roomWidth: 3.0,
      roomLength: 3.4,
      createdAt: daysAgo(6),
      updatedAt: new Date(Date.now() - 3 * 3600000).toISOString(),
      items: [
        p("f-desk", 0.8, 0),
        p("f-ochair", 1.2, 0.8),
        p("f-shelf", 2.8, 1.2, 90),
        p("f-file", 0.2, 0),
        p("f-arm", 0.1, 2.45),
        p("f-lamp", 1.0, 2.9),
        p("f-plant", 2.5, 2.9),
      ],
      openings: [door("left", 1.2, 0.8), win("top", 2.25, 0.7)],
    },
    {
      id: "p-living",
      ownerId: "u-dana",
      name: "Living room",
      roomWidth: 5.0,
      roomLength: 6.0,
      createdAt: daysAgo(14),
      updatedAt: daysAgo(4),
      items: [
        p("f-sofa", 1.45, 4.9, 180),
        p("f-coffee", 1.95, 3.7),
        p("f-tv", 1.7, 0),
        p("f-arm", 0.3, 3.4, 90),
        p("f-arm", 3.85, 3.4, 270),
        p("f-shelf", 0, 0.6, 270),
        p("f-side", 4.55, 1.0, 90),
        p("f-plant", 4.5, 0.05),
        p("f-lamp", 0.05, 5.5),
      ],
      openings: [door("left", 1.7, 0.9, "end"), win("top", 0.4, 1.2), win("right", 3.6, 1.6)],
    },
    {
      id: "p-omar",
      ownerId: "u-omar",
      name: "Studio flat",
      roomWidth: 4.5,
      roomLength: 5.5,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(2),
      items: [p("f-sbed", 0, 0), p("f-sdesk", 3.5, 0, 90)],
      openings: [],
    },
  ];
}
