import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Category, Furniture, Opening, PlacedItem, Project, Rotation, User } from "../types";
import { supabase as client } from "../lib/supabase";
import { isSymbolKind } from "../components/FurnitureSymbol";
import { LIMITS } from "../lib/validation";
import type { ProjectDraft, Result, Settings, Store } from "./AppStore";

/**
 * The real backend: Supabase auth, Postgres and row-level security.
 * Same interface as the prototype's mock store, so the screens don't change.
 * The server enforces every rule (SPEC §2, §6); this file only maps data and errors.
 */

// ----- row shapes (snake_case, as stored) -----
interface ItemRow { id: string; furniture_id: string; x: number; y: number; width: number; length: number; rotation: number }
interface OpeningRow { id: string; kind: Opening["kind"]; wall: Opening["wall"]; offset: number; width: number; hinge: Opening["hinge"] }
interface ProjectRow {
  id: string; user_id: string; name: string; room_width: number; room_length: number;
  created_at: string; updated_at: string; placed_items?: ItemRow[]; openings?: OpeningRow[];
}
interface FurnitureRow { id: string; name: string; category_id: string; default_width: number; default_length: number; status: Furniture["status"]; symbol: string | null }

const FURNITURE_SELECT = "id, name, category_id, default_width, default_length, status, symbol";
const PROJECT_SELECT = "id, user_id, name, room_width, room_length, created_at, updated_at, placed_items(*), openings(*)";

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  ownerId: r.user_id,
  name: r.name,
  roomWidth: Number(r.room_width),
  roomLength: Number(r.room_length),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  items: (r.placed_items ?? []).map((i) => ({
    id: i.id, furnitureId: i.furniture_id, x: Number(i.x), y: Number(i.y),
    width: Number(i.width), length: Number(i.length), rotation: i.rotation as Rotation,
  })),
  openings: (r.openings ?? []).map((o) => ({ id: o.id, kind: o.kind, wall: o.wall, offset: Number(o.offset), width: Number(o.width), hinge: o.hinge })),
});

const toFurniture = (r: FurnitureRow): Furniture => ({
  id: r.id, name: r.name, categoryId: r.category_id,
  defaultWidth: Number(r.default_width), defaultLength: Number(r.default_length), status: r.status,
  symbol: isSymbolKind(r.symbol) ? r.symbol : null,
});

const itemPayload = (i: PlacedItem) => ({ id: i.id, furnitureId: i.furnitureId, x: i.x, y: i.y, width: i.width, length: i.length, rotation: i.rotation });

/** Turns Supabase errors into sentences people can act on; never shows raw SQL text. */
function friendly(e: { message?: string; code?: string } | null | undefined, fallback: string): string {
  if (!e) return fallback;
  const m = e.message ?? "";
  if (/invalid login credentials/i.test(m)) return "Email or password is incorrect.";
  if (/already registered|already exists/i.test(m)) return "An account with this email already exists.";
  if (/password should be at least/i.test(m)) return `Password must be at least ${LIMITS.passwordMin} characters.`;
  if (/failed to fetch|network/i.test(m)) return "Couldn't reach the server. Your changes are still here, so try again.";
  if (e.code === "23505") return "A category with this name already exists.";
  if (e.code === "42501") return "You don't have permission to do that.";
  // Our own server messages (raised in save_project etc.) are written for people already.
  if (e.code === "P0002" || e.code === "22023" || e.code === "28000" || (e.code === "23514" && !/violates/.test(m))) return m;
  return fallback;
}

// Only used when the client exists (AppStore picks this store only then).
const sb = client!;

export function useSupabaseStore(): Store {
  const [ready, setReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [furniture, setFurniture] = useState<Furniture[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [furnitureUsage, setUsage] = useState<Map<string, number>>(new Map());
  const [settings, setSettings] = useState<Settings>({ failSave: false, failAi: false });
  const loadedFor = useRef<string | null>(null);

  const loadCatalog = useCallback(async () => {
    const [c, f] = await Promise.all([
      sb.from("categories").select("id, name, active").order("name"),
      sb.from("furniture").select(FURNITURE_SELECT).order("name"),
    ]);
    if (c.error || f.error) throw c.error ?? f.error;
    setCategories(c.data as Category[]);
    setFurniture((f.data as FurnitureRow[]).map(toFurniture));
  }, []);

  const loadUsage = useCallback(async () => {
    const { data, error } = await sb.rpc("furniture_usage");
    if (!error) setUsage(new Map((data as { furniture_id: string; layouts: number }[]).map((r) => [r.furniture_id, Number(r.layouts)])));
  }, []);

  // Load everything for a signed-in user. Errors leave the user signed in with empty data
  // rather than locking them out; the next action reports the problem.
  const loadSession = useCallback(
    async (userId: string | null, email: string) => {
      if (!userId) {
        loadedFor.current = null;
        setCurrentUser(null);
        setProjects([]);
        setCategories([]);
        setFurniture([]);
        setReady(true);
        return;
      }
      if (loadedFor.current === userId) return;
      loadedFor.current = userId;
      const { data: profile } = await sb.from("profiles").select("id, name, role").eq("id", userId).single();
      if (!profile) {
        setCurrentUser(null);
        setReady(true);
        return;
      }
      const user: User = { id: profile.id, name: profile.name, role: profile.role, email };
      try {
        await loadCatalog();
        if (user.role === "admin") await loadUsage();
        else {
          const { data } = await sb.from("projects").select(PROJECT_SELECT).order("updated_at", { ascending: false });
          setProjects(((data ?? []) as ProjectRow[]).map(toProject));
        }
      } finally {
        setCurrentUser(user);
        setReady(true);
      }
    },
    [loadCatalog, loadUsage],
  );

  useEffect(() => {
    // Supabase calls back on load (INITIAL_SESSION), sign-in, sign-out and token refresh.
    // Defer the queries: running them inside the callback can deadlock the auth client.
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void loadSession(session?.user.id ?? null, session?.user.email ?? ""), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadSession]);

  const requireUser = () => {
    if (!currentUser) throw new Error("You are signed out. Please sign in again.");
    return currentUser;
  };

  const actions = {
    async signIn(email: string, password: string): Promise<Result> {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      return error ? { ok: false, error: friendly(error, "Couldn't sign in. Try again.") } : { ok: true };
    },
    async register(name: string, email: string, password: string): Promise<Result> {
      // The role is never sent: the server makes every new account a regular user (SPEC §2).
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } });
      if (error) return { ok: false, error: friendly(error, "Couldn't create the account. Try again.") };
      if (!data.session) return { ok: false, error: "Account created. Check your email to confirm it, then sign in." };
      return { ok: true };
    },
    signOut() {
      // Forget the session here first: the app navigates to /login right away, before Supabase answers.
      loadedFor.current = null;
      setCurrentUser(null);
      setProjects([]);
      setUsage(new Map());
      void sb.auth.signOut();
    },

    getProject(id: string): Project | null {
      return projects.find((p) => p.id === id) ?? null;
    },
    async createProject(name: string, roomWidth: number, roomLength: number): Promise<string> {
      requireUser();
      const { data, error } = await sb
        .from("projects")
        .insert({ name: name.trim(), room_width: roomWidth, room_length: roomLength })
        .select(PROJECT_SELECT)
        .single();
      if (error) throw new Error(friendly(error, "Couldn't create the project."));
      const p = toProject(data as ProjectRow);
      setProjects((ps) => [p, ...ps]);
      return p.id;
    },
    async saveProject(id: string, draft: ProjectDraft): Promise<void> {
      if (settings.failSave) throw new Error("Couldn't reach the server. Your changes are still here, so try again.");
      const { data, error } = await sb.rpc("save_project", {
        p_project_id: id,
        p_name: draft.name.trim(),
        p_room_width: draft.roomWidth,
        p_room_length: draft.roomLength,
        p_items: draft.items.map(itemPayload),
        p_openings: draft.openings,
      });
      if (error) throw new Error(friendly(error, "Couldn't save. Your changes are still here, so try again."));
      setProjects((ps) =>
        ps
          .map((p) => (p.id === id ? { ...p, ...structuredClone(draft), name: draft.name.trim(), updatedAt: data as string } : p))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
    },
    async duplicateProject(id: string): Promise<string> {
      const src = projects.find((p) => p.id === id);
      const name = `${src?.name ?? "Project"} (copy)`.slice(0, LIMITS.nameMax);
      const { data: newId, error } = await sb.rpc("duplicate_project", { p_project_id: id, p_name: name });
      if (error) throw new Error(friendly(error, "Couldn't duplicate the project."));
      const { data, error: e2 } = await sb.from("projects").select(PROJECT_SELECT).eq("id", newId).single();
      if (e2) throw new Error(friendly(e2, "Couldn't load the copy."));
      const p = toProject(data as ProjectRow);
      setProjects((ps) => [p, ...ps]);
      return p.id;
    },
    async deleteProject(id: string): Promise<void> {
      const { data, error } = await sb.from("projects").delete().eq("id", id).select("id");
      if (error) throw new Error(friendly(error, "Couldn't delete the project."));
      if (!data?.length) throw new Error("Project not found.");
      setProjects((ps) => ps.filter((p) => p.id !== id));
    },

    async saveFurniture(item: Omit<Furniture, "id"> & { id?: string }): Promise<void> {
      const row = {
        name: item.name.trim(),
        category_id: item.categoryId,
        default_width: item.defaultWidth,
        default_length: item.defaultLength,
        status: item.status,
        symbol: item.symbol ?? null,
      };
      const q = item.id ? sb.from("furniture").update(row).eq("id", item.id) : sb.from("furniture").insert(row);
      const { data, error } = await q.select(FURNITURE_SELECT).single();
      if (error) throw new Error(friendly(error, "Couldn't save the item."));
      const f = toFurniture(data as FurnitureRow);
      setFurniture((fs) => (item.id ? fs.map((x) => (x.id === f.id ? f : x)) : [...fs, f]).sort((a, b) => a.name.localeCompare(b.name)));
    },
    async setFurnitureStatus(id: string, status: Furniture["status"]): Promise<void> {
      const { error } = await sb.from("furniture").update({ status }).eq("id", id).select("id").single();
      if (error) throw new Error(friendly(error, "Couldn't update the item."));
      setFurniture((fs) => fs.map((f) => (f.id === id ? { ...f, status } : f)));
    },
    async saveCategory(name: string, id?: string): Promise<void> {
      const q = id ? sb.from("categories").update({ name: name.trim() }).eq("id", id) : sb.from("categories").insert({ name: name.trim() });
      const { data, error } = await q.select("id, name, active").single();
      if (error) throw new Error(friendly(error, "Couldn't save the category."));
      const c = data as Category;
      setCategories((cs) => (id ? cs.map((x) => (x.id === c.id ? c : x)) : [...cs, c]).sort((a, b) => a.name.localeCompare(b.name)));
    },
    async setCategoryActive(id: string, active: boolean): Promise<void> {
      const { error } = await sb.from("categories").update({ active }).eq("id", id).select("id").single();
      if (error) throw new Error(friendly(error, "Couldn't update the category."));
      setCategories((cs) => cs.map((c) => (c.id === id ? { ...c, active } : c)));
    },

    setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
      setSettings((s) => ({ ...s, [key]: value }));
    },
    /** AI recommendations from the `recommend` Edge Function (Gemini on the server). */
    async getRecommendations(projectId: string): Promise<{ title: string; body: string }[]> {
      const { data, error } = await sb.functions.invoke("recommend", { body: { projectId }, timeout: 30_000 });
      if (!error) return (data as { recommendations: { title: string; body: string }[] }).recommendations;
      // Our function answers errors as { error: "message written for people" }.
      const ctx = (error as { context?: Response }).context;
      const message = ctx && typeof ctx.json === "function" ? ((await ctx.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
      throw new Error(message ?? "Couldn't reach the recommendation service. Try again.");
    },
    resetDemo() {
      /* Only the prototype has demo data to reset. */
    },
  };

  const myProjects = useMemo(() => projects.filter((p) => p.ownerId === currentUser?.id), [projects, currentUser]);
  const furnitureById = useMemo(() => new Map(furniture.map((f) => [f.id, f])), [furniture]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  return {
    mode: "live",
    ready,
    currentUser,
    settings,
    categories,
    furniture,
    furnitureUsage,
    myProjects,
    furnitureById,
    categoryById,
    ...actions,
  };
}
