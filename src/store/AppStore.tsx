import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Category, Furniture, Opening, PlacedItem, Project, User } from "../types";
import { ROTATIONS, WALLS } from "../types";
import { seedCategories, seedFurniture, seedProjects, seedUsers } from "../data/seed";
import { LIMITS } from "../lib/validation";
import { supabase } from "../lib/supabase";
import { useSupabaseStore } from "./supabaseStore";

/**
 * In-memory mock backend for the frontend prototype (Phase P).
 * It mimics the server rules from SPEC.md (ownership, roles, validation) so the
 * UI behaves realistically; it will be replaced by Supabase in later phases.
 */

export interface Settings {
  failSave: boolean;
  failAi: boolean;
}

interface DB {
  users: User[];
  categories: Category[];
  furniture: Furniture[];
  projects: Project[];
}

interface State {
  db: DB;
  sessionUserId: string | null;
  settings: Settings;
}

export interface ProjectDraft {
  name: string;
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  openings: Opening[];
}

export type Result = { ok: true } | { ok: false; error: string };

const KEY = "blueprint-prototype-v2";
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function freshState(sessionUserId: string | null = null): State {
  return {
    db: { users: seedUsers, categories: seedCategories, furniture: seedFurniture, projects: seedProjects() },
    sessionUserId,
    settings: { failSave: false, failAi: false },
  };
}

function loadState(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* ignore corrupt storage */
  }
  return freshState();
}

const finitePos = (n: unknown, min: number, max: number) =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;

/** Server-side style validation: rejects malformed data, not geometric warnings. */
function validateDraft(d: ProjectDraft, db: DB): string | null {
  if (!d.name.trim() || d.name.trim().length > LIMITS.nameMax) return "Project name is invalid.";
  if (!finitePos(d.roomWidth, LIMITS.roomMin, LIMITS.roomMax)) return "Room width is invalid.";
  if (!finitePos(d.roomLength, LIMITS.roomMin, LIMITS.roomMax)) return "Room length is invalid.";
  if (d.items.length > LIMITS.maxItems) return `A project can hold at most ${LIMITS.maxItems} items.`;
  for (const i of d.items) {
    if (!db.furniture.some((f) => f.id === i.furnitureId)) return "Unknown catalog item.";
    if (!Number.isFinite(i.x) || !Number.isFinite(i.y)) return "Item position is invalid.";
    if (!finitePos(i.width, LIMITS.itemMin, LIMITS.itemMax) || !finitePos(i.length, LIMITS.itemMin, LIMITS.itemMax))
      return "Item size is invalid.";
    if (!ROTATIONS.includes(i.rotation)) return "Item rotation is invalid.";
  }
  if (d.openings.length > LIMITS.maxOpenings) return `A room can have at most ${LIMITS.maxOpenings} doors and windows.`;
  for (const o of d.openings) {
    if (o.kind !== "door" && o.kind !== "window") return "Opening type is invalid.";
    if (!WALLS.includes(o.wall) || (o.hinge !== "start" && o.hinge !== "end")) return "Opening placement is invalid.";
    if (!finitePos(o.width, LIMITS.openingMin, LIMITS.openingMax)) return "Opening width is invalid.";
    const len = o.wall === "top" || o.wall === "bottom" ? d.roomWidth : d.roomLength;
    if (!Number.isFinite(o.offset) || o.offset < -1e-6 || o.offset + o.width > len + 1e-6) return "A door or window doesn't fit on its wall.";
  }
  return null;
}

function useMockStore() {
  const [state, setState] = useState<State>(loadState);
  // Latest state for async actions (they resolve after a delay). Render code reads `state` directly.
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const currentUser = state.db.users.find((u) => u.id === state.sessionUserId) ?? null;

  const updateDb = useCallback((fn: (db: DB) => DB) => setState((s) => ({ ...s, db: fn(s.db) })), []);

  const requireUser = () => {
    const u = stateRef.current.db.users.find((x) => x.id === stateRef.current.sessionUserId);
    if (!u) throw new Error("You are signed out. Please sign in again.");
    return u;
  };
  const requireAdmin = () => {
    const u = requireUser();
    if (u.role !== "admin") throw new Error("Only administrators can change the catalog.");
    return u;
  };
  const requireOwnProject = (id: string) => {
    const u = requireUser();
    const p = stateRef.current.db.projects.find((x) => x.id === id);
    // Same response for "missing" and "not yours", so nothing leaks (AC-10).
    if (!p || p.ownerId !== u.id) throw new Error("Project not found.");
    return p;
  };

  const actions = {
    async signIn(email: string, _password: string): Promise<Result> {
      await delay(450);
      const u = stateRef.current.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!u) return { ok: false, error: "Email or password is incorrect." };
      setState((s) => ({ ...s, sessionUserId: u.id }));
      return { ok: true };
    },
    async register(name: string, email: string, _password: string): Promise<Result> {
      await delay(550);
      const e = email.trim().toLowerCase();
      if (stateRef.current.db.users.some((x) => x.email.toLowerCase() === e))
        return { ok: false, error: "An account with this email already exists." };
      // Public registration always creates a regular user (SPEC §2).
      const user: User = { id: uid(), name: name.trim(), email: e, role: "user" };
      setState((s) => ({ ...s, db: { ...s.db, users: [...s.db.users, user] }, sessionUserId: user.id }));
      return { ok: true };
    },
    signOut() {
      setState((s) => ({ ...s, sessionUserId: null }));
    },

    getProject(id: string): Project | null {
      // Called during render, so it reads `state`, not the ref. Same result for "missing" and "not yours" (AC-10).
      const p = state.db.projects.find((x) => x.id === id);
      return p && p.ownerId === state.sessionUserId ? p : null;
    },
    async createProject(name: string, roomWidth: number, roomLength: number): Promise<string> {
      await delay(300);
      const u = requireUser();
      const project: Project = {
        id: uid(),
        ownerId: u.id,
        name: name.trim(),
        roomWidth,
        roomLength,
        items: [],
        openings: [],
        createdAt: now(),
        updatedAt: now(),
      };
      const err = validateDraft(project, stateRef.current.db);
      if (err) throw new Error(err);
      updateDb((db) => ({ ...db, projects: [project, ...db.projects] }));
      return project.id;
    },
    async saveProject(id: string, draft: ProjectDraft): Promise<void> {
      await delay(600);
      if (stateRef.current.settings.failSave) throw new Error("Couldn't reach the server. Your changes are still here — try again.");
      requireOwnProject(id);
      const err = validateDraft(draft, stateRef.current.db);
      if (err) throw new Error(err);
      updateDb((db) => ({
        ...db,
        projects: db.projects.map((p) =>
          p.id === id ? { ...p, ...structuredClone(draft), name: draft.name.trim(), updatedAt: now() } : p,
        ),
      }));
    },
    async duplicateProject(id: string): Promise<string> {
      await delay(350);
      const src = requireOwnProject(id);
      const copy: Project = {
        ...structuredClone(src),
        id: uid(),
        name: `${src.name} (copy)`.slice(0, LIMITS.nameMax),
        items: src.items.map((i) => ({ ...i, id: uid() })),
        openings: src.openings.map((o) => ({ ...o, id: uid() })),
        createdAt: now(),
        updatedAt: now(),
      };
      updateDb((db) => ({ ...db, projects: [copy, ...db.projects] }));
      return copy.id;
    },
    async deleteProject(id: string): Promise<void> {
      await delay(300);
      requireOwnProject(id);
      updateDb((db) => ({ ...db, projects: db.projects.filter((p) => p.id !== id) }));
    },

    async saveFurniture(item: Omit<Furniture, "id"> & { id?: string }): Promise<void> {
      await delay(350);
      requireAdmin();
      if (item.id) {
        updateDb((db) => ({ ...db, furniture: db.furniture.map((f) => (f.id === item.id ? { ...f, ...item, id: f.id } : f)) }));
      } else {
        updateDb((db) => ({ ...db, furniture: [...db.furniture, { ...item, id: uid() }] }));
      }
    },
    async setFurnitureStatus(id: string, status: Furniture["status"]): Promise<void> {
      await delay(250);
      requireAdmin();
      updateDb((db) => ({ ...db, furniture: db.furniture.map((f) => (f.id === id ? { ...f, status } : f)) }));
    },
    async saveCategory(name: string, id?: string): Promise<void> {
      await delay(250);
      requireAdmin();
      const exists = stateRef.current.db.categories.some(
        (c) => c.name.toLowerCase() === name.trim().toLowerCase() && c.id !== id,
      );
      if (exists) throw new Error("A category with this name already exists.");
      if (id) updateDb((db) => ({ ...db, categories: db.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) }));
      else updateDb((db) => ({ ...db, categories: [...db.categories, { id: uid(), name: name.trim(), active: true }] }));
    },
    async setCategoryActive(id: string, active: boolean): Promise<void> {
      await delay(250);
      requireAdmin();
      updateDb((db) => ({ ...db, categories: db.categories.map((c) => (c.id === id ? { ...c, active } : c)) }));
    },

    setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
      setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } }));
    },
    /** The prototype simulates recommendations in the page itself; there's no server to ask. */
    async getRecommendations(_projectId: string): Promise<{ title: string; body: string }[]> {
      throw new Error("Recommendations come from the server only in live mode.");
    },
    resetDemo() {
      setState((s) => freshState(s.sessionUserId && seedUsers.some((u) => u.id === s.sessionUserId) ? s.sessionUserId : null));
    },
  };

  const myProjects = useMemo(
    () =>
      state.db.projects
        .filter((p) => p.ownerId === state.sessionUserId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [state.db.projects, state.sessionUserId],
  );

  const furnitureById = useMemo(() => new Map(state.db.furniture.map((f) => [f.id, f])), [state.db.furniture]);
  /** How many layouts use each catalog item (admin "In layouts" column). */
  const furnitureUsage = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of state.db.projects) for (const id of new Set(p.items.map((i) => i.furnitureId))) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [state.db.projects]);
  const categoryById = useMemo(() => new Map(state.db.categories.map((c) => [c.id, c])), [state.db.categories]);

  return {
    /** "mock": prototype data in this browser; "live": Supabase. */
    mode: "mock" as "mock" | "live",
    /** False until the session (and its data) has loaded. */
    ready: true,
    currentUser,
    settings: state.settings,
    categories: state.db.categories,
    furniture: state.db.furniture,
    furnitureUsage,
    myProjects,
    furnitureById,
    categoryById,
    ...actions,
  };
}

export type Store = ReturnType<typeof useMockStore>;
const Ctx = createContext<Store | null>(null);

// Chosen once at startup: Supabase when VITE_SUPABASE_URL/ANON_KEY are set, else the prototype mock.
const useStoreImpl: () => Store = supabase ? useSupabaseStore : useMockStore;

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreImpl();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside AppStoreProvider");
  return v;
}
