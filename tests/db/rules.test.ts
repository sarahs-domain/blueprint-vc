/**
 * Server-side rules, tested against a real local Supabase (`npx supabase start`).
 * Run with `npm run test:db`. Each test signs in as real users and calls the API
 * the way any client could, bypassing the UI.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORD = "test-password-123";
const run = Date.now().toString(36);

const client = () => createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
const service = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

async function signUp(tag: string, data: Record<string, unknown> = { name: `Test ${tag}` }) {
  const c = client();
  const email = `${tag}-${run}@demo.test`;
  const r = await c.auth.signUp({ email, password: PASSWORD, options: { data } });
  return { c, r, email };
}

async function user(tag: string) {
  const { c, r } = await signUp(tag);
  if (r.error || !r.data.user) throw r.error ?? new Error("no user");
  return { c, id: r.data.user.id };
}

let alice: { c: SupabaseClient; id: string };
let bob: { c: SupabaseClient; id: string };
let admin: { c: SupabaseClient; id: string };
let desk: string; // active furniture id
let retired: string; // inactive furniture id

const item = (over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  furnitureId: desk,
  x: 0,
  y: 0,
  width: 1,
  length: 1,
  rotation: 0,
  ...over,
});

async function newProject(c: SupabaseClient, name = "Room") {
  const { data, error } = await c.from("projects").insert({ name, room_width: 4, room_length: 5 }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

const save = (c: SupabaseClient, id: string, items: unknown[] = [], openings: unknown[] = [], dims = { w: 4, l: 5 }) =>
  c.rpc("save_project", { p_project_id: id, p_name: "Room", p_room_width: dims.w, p_room_length: dims.l, p_items: items, p_openings: openings });

beforeAll(async () => {
  if (!ANON || !SERVICE) throw new Error("Set SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (see `npm run test:db`).");
  alice = await user("alice");
  bob = await user("bob");
  admin = await user("admin");
  // Admins are provisioned server-side only (here with the service role, in production via SQL).
  const { error } = await service.from("profiles").update({ role: "admin" }).eq("id", admin.id);
  if (error) throw error;
  const { data: f } = await service.from("furniture").select("id, status").order("name");
  desk = f!.find((x) => x.status === "active")!.id;
  retired = f!.find((x) => x.status === "inactive")!.id;
});

describe("sign-up and roles (SPEC §2)", () => {
  it("a new account is a regular user, even if the request asks for admin", async () => {
    const { c, r } = await signUp("sneaky", { name: "Sneaky", role: "admin" });
    expect(r.error).toBeNull();
    const { data } = await c.from("profiles").select("name, role").single();
    expect(data).toEqual({ name: "Sneaky", role: "user" });
  });

  it("sign-up without a name is rejected", async () => {
    const { r } = await signUp("noname", {});
    expect(r.error).not.toBeNull();
  });

  it("a user can rename themselves but can't change their role", async () => {
    expect((await alice.c.from("profiles").update({ name: "Alice" }).eq("id", alice.id)).error).toBeNull();
    const r = await alice.c.from("profiles").update({ role: "admin" }).eq("id", alice.id);
    expect(r.error?.code).toBe("42501");
    expect((await alice.c.rpc("is_admin")).data).toBe(false);
  });

  it("signed-out visitors can't read anything", async () => {
    const anon = client();
    for (const t of ["profiles", "categories", "furniture", "projects", "placed_items", "openings"]) {
      const r = await anon.from(t).select("*").limit(1);
      expect(r.error?.code, t).toBe("42501");
    }
  });
});

describe("AC-11: catalog changes are admin-only", () => {
  it("a regular user can read but not change the catalog", async () => {
    expect((await alice.c.from("furniture").select("id")).data!.length).toBeGreaterThan(0);
    const { data: cat } = await alice.c.from("categories").select("id").limit(1).single();
    const ins = await alice.c.from("furniture").insert({ name: "Hack", category_id: cat!.id, default_width: 1, default_length: 1 });
    expect(ins.error?.code).toBe("42501");
    const upd = await alice.c.from("furniture").update({ name: "Hacked" }).eq("id", desk).select();
    expect(upd.data ?? []).toHaveLength(0);
    expect((await alice.c.from("categories").insert({ name: `Hack ${run}` })).error?.code).toBe("42501");
    expect((await alice.c.rpc("furniture_usage")).error?.code).toBe("42501");
    expect((await alice.c.from("furniture").delete().eq("id", desk)).error?.code).toBe("42501");
  });

  it("an admin can add and retire catalog items", async () => {
    const { data: cat } = await admin.c.from("categories").insert({ name: `Outdoor ${run}` }).select("id").single();
    const { data: f, error } = await admin.c
      .from("furniture")
      .insert({ name: "Bench", category_id: cat!.id, default_width: 1.2, default_length: 0.4 })
      .select("id")
      .single();
    expect(error).toBeNull();
    const r = await admin.c.from("furniture").update({ status: "inactive" }).eq("id", f!.id).select("status").single();
    expect(r.data?.status).toBe("inactive");
    expect((await admin.c.rpc("furniture_usage")).error).toBeNull();
  });

  it("the catalog rejects invalid sizes", async () => {
    const { data: cat } = await admin.c.from("categories").select("id").limit(1).single();
    for (const w of [0, -1, 51, "NaN"]) {
      const r = await admin.c.from("furniture").insert({ name: "Bad", category_id: cat!.id, default_width: w, default_length: 1 });
      expect(r.error, String(w)).not.toBeNull();
    }
  });
  it("an admin can choose an item's drawing; only known drawings are accepted", async () => {
    const { data: cat } = await admin.c.from("categories").select("id").limit(1).single();
    const { data: f, error } = await admin.c
      .from("furniture")
      .insert({ name: `Vanity ${run}`, category_id: cat!.id, default_width: 0.8, default_length: 0.5, symbol: "sink" })
      .select("id, symbol")
      .single();
    expect(error).toBeNull();
    expect(f!.symbol).toBe("sink");
    // back to automatic
    expect((await admin.c.from("furniture").update({ symbol: null }).eq("id", f!.id).select("symbol").single()).data?.symbol).toBeNull();
    // unknown names (including markup) are rejected by the database
    for (const bad of ["spaceship", "<svg onload=alert(1)>", ""]) {
      const r = await admin.c.from("furniture").update({ symbol: bad }).eq("id", f!.id);
      expect(r.error?.code, bad).toBe("23514");
    }
    // a regular user can't change it
    const upd = await alice.c.from("furniture").update({ symbol: "toilet" }).eq("id", f!.id).select();
    expect(upd.data ?? []).toHaveLength(0);
    expect((await alice.c.from("furniture").select("symbol").eq("id", f!.id).single()).data?.symbol).toBeNull();
  });
});

describe("AC-10: projects are private to their owner", () => {
  it("another user can't see, change, copy or delete it", async () => {
    const pid = await newProject(alice.c, "Alice's room");
    expect((await save(alice.c, pid, [item()])).error).toBeNull();

    expect((await bob.c.from("projects").select("*").eq("id", pid)).data).toEqual([]);
    expect((await bob.c.from("placed_items").select("*").eq("project_id", pid)).data).toEqual([]);
    expect((await bob.c.from("openings").select("*").eq("project_id", pid)).data).toEqual([]);

    const bobSave = await save(bob.c, pid, []);
    expect(bobSave.error?.message).toBe("Project not found.");
    const missing = await save(bob.c, crypto.randomUUID(), []);
    expect(missing.error?.message).toBe(bobSave.error?.message); // nothing leaks

    expect((await bob.c.rpc("duplicate_project", { p_project_id: pid, p_name: "Mine now" })).error?.message).toBe("Project not found.");
    await bob.c.from("projects").delete().eq("id", pid);
    expect((await bob.c.from("projects").update({ name: "x" }).eq("id", pid)).error?.code).toBe("42501");

    const still = await alice.c.from("projects").select("name").eq("id", pid).single();
    expect(still.data?.name).toBe("Room");
    expect((await alice.c.from("placed_items").select("id").eq("project_id", pid)).data).toHaveLength(1);
  });

  it("a user can't create a project in someone else's name", async () => {
    const r = await bob.c.from("projects").insert({ name: "x", room_width: 3, room_length: 3, user_id: alice.id });
    expect(r.error).not.toBeNull();
  });

  it("an admin can't read users' projects either", async () => {
    const pid = await newProject(alice.c);
    expect((await admin.c.from("projects").select("id").eq("id", pid)).data).toEqual([]);
  });
});

describe("saving layouts", () => {
  it("AC-02 (server): zero, negative and non-finite room sizes are rejected", async () => {
    for (const w of [0, -2, "NaN", "Infinity", 101]) {
      const r = await alice.c.from("projects").insert({ name: "Bad", room_width: w, room_length: 4 });
      expect(r.error, String(w)).not.toBeNull();
    }
    const pid = await newProject(alice.c);
    expect((await save(alice.c, pid, [], [], { w: 0, l: 5 })).error).not.toBeNull();
  });

  it("AC-08: what you save is exactly what comes back", async () => {
    const pid = await newProject(alice.c);
    const it1 = item({ x: 1.234, y: 2.005, width: 1.4, length: 0.7, rotation: 90 });
    const door = { id: crypto.randomUUID(), kind: "door", wall: "bottom", offset: 1.5, width: 0.9, hinge: "end" };
    expect((await save(alice.c, pid, [it1], [door], { w: 4.25, l: 5.5 })).error).toBeNull();
    const p = await alice.c.from("projects").select("room_width, room_length").eq("id", pid).single();
    expect(p.data).toEqual({ room_width: 4.25, room_length: 5.5 });
    const items = await alice.c.from("placed_items").select("id, furniture_id, x, y, width, length, rotation").eq("project_id", pid);
    expect(items.data).toEqual([{ id: it1.id, furniture_id: desk, x: 1.234, y: 2.005, width: 1.4, length: 0.7, rotation: 90 }]);
    const ops = await alice.c.from("openings").select("id, kind, wall, offset, width, hinge").eq("project_id", pid);
    expect(ops.data).toEqual([door]);
  });

  it("drafts with overlaps or out-of-bounds items can be saved", async () => {
    const pid = await newProject(alice.c);
    expect((await save(alice.c, pid, [item(), item({ x: 0.5, y: 0.5 }), item({ x: 3.5 })])).error).toBeNull();
  });

  it("malformed layouts are rejected and nothing is half-saved", async () => {
    const pid = await newProject(alice.c);
    expect((await save(alice.c, pid, [item()])).error).toBeNull();
    const bad = [
      [item({ rotation: 45 })],
      [item({ width: 0 })],
      [item({ x: "NaN" })],
      [item({ id: "not-a-uuid" })],
      [item({ furnitureId: crypto.randomUUID() })],
      Array.from({ length: 201 }, () => item()),
    ];
    for (const items of bad) expect((await save(alice.c, pid, items)).error).not.toBeNull();
    expect((await alice.c.rpc("save_project", { p_project_id: pid, p_name: "R", p_room_width: 4, p_room_length: 5, p_items: { a: 1 }, p_openings: [] })).error).not.toBeNull();
    expect((await alice.c.from("placed_items").select("id").eq("project_id", pid)).data).toHaveLength(1);
  });

  it("doors and windows must fit on their wall", async () => {
    const pid = await newProject(alice.c);
    const off = { id: crypto.randomUUID(), kind: "window", wall: "top", offset: 3.5, width: 1, hinge: "start" };
    expect((await save(alice.c, pid, [], [off])).error?.message).toMatch(/fit on its wall/);
    expect((await save(alice.c, pid, [], [{ ...off, kind: "skylight", offset: 0 }])).error).not.toBeNull();
  });

  it("AC-12 (server): a retired item can't be newly placed, but stays where it already is", async () => {
    const pid = await newProject(alice.c);
    expect((await save(alice.c, pid, [item({ furnitureId: retired })])).error?.message).toMatch(/no longer in the catalog/);
    // Placed while active, then retired by an admin: the layout keeps saving.
    expect((await save(alice.c, pid, [item()])).error).toBeNull();
    await service.from("furniture").update({ status: "inactive" }).eq("id", desk);
    try {
      expect((await save(alice.c, pid, [item({ x: 2 })])).error).toBeNull();
    } finally {
      await service.from("furniture").update({ status: "active" }).eq("id", desk);
    }
  });
});

describe("duplicating and deleting", () => {
  it("AC-09: a copy starts identical and then changes independently", async () => {
    const pid = await newProject(alice.c);
    await save(alice.c, pid, [item({ x: 1 })], [{ id: crypto.randomUUID(), kind: "door", wall: "left", offset: 1, width: 0.8, hinge: "start" }]);
    const { data: copy, error } = await alice.c.rpc("duplicate_project", { p_project_id: pid, p_name: "Room copy" });
    expect(error).toBeNull();
    expect((await alice.c.from("placed_items").select("x").eq("project_id", copy)).data).toEqual([{ x: 1 }]);
    expect((await alice.c.from("openings").select("wall").eq("project_id", copy)).data).toEqual([{ wall: "left" }]);
    await save(alice.c, copy as string, [item({ x: 3 })]);
    expect((await alice.c.from("placed_items").select("x").eq("project_id", pid)).data).toEqual([{ x: 1 }]);
  });

  it("AC-15: deleting a project removes its items and leaves other projects alone", async () => {
    const keep = await newProject(alice.c);
    const gone = await newProject(alice.c);
    await save(alice.c, keep, [item()]);
    await save(alice.c, gone, [item()], [{ id: crypto.randomUUID(), kind: "window", wall: "top", offset: 0, width: 1, hinge: "start" }]);
    expect((await alice.c.from("projects").delete().eq("id", gone)).error).toBeNull();
    expect((await service.from("placed_items").select("id").eq("project_id", gone)).data).toEqual([]);
    expect((await service.from("openings").select("id").eq("project_id", gone)).data).toEqual([]);
    expect((await alice.c.from("placed_items").select("id").eq("project_id", keep)).data).toHaveLength(1);
  });
});
