/**
 * The recommend Edge Function's handler against a real local Supabase (auth, RLS, rate limit)
 * with a fake Gemini, so no API key is needed and nothing is sent to Google. AC-13 / AC-14.
 */
import { createClient } from "@supabase/supabase-js";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createHandler, type Db } from "../../supabase/functions/recommend/handler.ts";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const run = Date.now().toString(36);
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(URL, SERVICE, opts);

interface Call { url: string; init: RequestInit }
let calls: Call[];
let gemini: (call: Call) => Promise<Response>;
let env: Record<string, string | undefined>;
const geminiReply = (suggestions: unknown) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ suggestions }) }] } }] }), { status: 200 });

const handler = createHandler({
  env: (n) => env[n],
  fetch: (async (url: string, init: RequestInit) => {
    const call = { url: String(url), init };
    calls.push(call);
    return gemini(call);
  }) as typeof fetch,
  sleep: async () => {},
  userClient: (authorization) => createClient(URL, ANON, { ...opts, global: { headers: { Authorization: authorization } } }) as unknown as Db,
});

async function signIn(tag: string) {
  const c = createClient(URL, ANON, opts);
  const email = `${tag}-${run}@demo.test`;
  const r = await c.auth.signUp({ email, password: "test-password-123", options: { data: { name: `Person ${tag}` } } });
  if (r.error || !r.data.session) throw r.error ?? new Error("no session");
  return { c, id: r.data.user!.id, email, token: r.data.session.access_token };
}

const call = (token: string | null, body: unknown = {}) =>
  handler(new Request("http://local/recommend", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }));

let ana: Awaited<ReturnType<typeof signIn>>;
let ben: Awaited<ReturnType<typeof signIn>>;
let project: string;
let empty: string;

beforeAll(async () => {
  if (!ANON || !SERVICE) throw new Error("Set SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (see `npm run test:db`).");
  ana = await signIn("ana");
  ben = await signIn("ben");
  const { data: f } = await service.from("furniture").select("id, name").eq("status", "active").limit(2);
  const mk = async (name: string) => (await ana.c.from("projects").insert({ name, room_width: 4, room_length: 5 }).select("id").single()).data!.id as string;
  project = await mk("Secret project name");
  empty = await mk("Empty");
  const items = [
    { id: crypto.randomUUID(), furnitureId: f![0]!.id, x: 0, y: 0, width: 2, length: 1, rotation: 0 },
    { id: crypto.randomUUID(), furnitureId: f![1]!.id, x: 2, y: 0, width: 1, length: 1, rotation: 0 },
  ];
  const doors = [{ id: crypto.randomUUID(), kind: "door", wall: "bottom", offset: 1, width: 0.9, hinge: "start" }];
  const { error } = await ana.c.rpc("save_project", { p_project_id: project, p_name: "Secret project name", p_room_width: 4, p_room_length: 5, p_items: items, p_openings: doors });
  if (error) throw error;
});

beforeEach(async () => {
  calls = [];
  env = { GEMINI_API_KEY: "test-key-not-real" };
  gemini = async () => geminiReply([{ title: "Keep the door clear", body: "Nothing is in its swing." }]);
  await service.from("ai_requests").delete().in("user_id", [ana.id, ben.id]);
});

describe("AC-13: recommendations for your own project", () => {
  it("returns Gemini's suggestions as title/body text", async () => {
    const res = await call(ana.token, { projectId: project });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ recommendations: [{ title: "Keep the door clear", body: "Nothing is in its swing." }] });
  });

  it("sends only layout data: no name, email, project name or account id", async () => {
    await call(ana.token, { projectId: project });
    expect(calls).toHaveLength(1);
    const sent = String(calls[0]!.init.body);
    for (const secret of [ana.email, "Person ana", "Secret project name", ana.id, ana.token]) expect(sent).not.toContain(secret);
    expect(sent).toContain('\\"occupancy_percent\\":15');
  });

  it("puts the key in a header, never the URL", async () => {
    await call(ana.token, { projectId: project });
    expect(calls[0]!.url).not.toContain("test-key-not-real");
    expect((calls[0]!.init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key-not-real");
    expect(calls[0]!.url).toContain("/models/gemini-flash-lite-latest:generateContent");
  });

  it("uses GEMINI_MODEL when set", async () => {
    env.GEMINI_MODEL = "gemini-other";
    await call(ana.token, { projectId: project });
    expect(calls[0]!.url).toContain("/models/gemini-other:generateContent");
  });

  it("an empty room gets an empty answer without calling Gemini", async () => {
    const res = await call(ana.token, { projectId: empty });
    expect(await res.json()).toEqual({ recommendations: [] });
    expect(calls).toHaveLength(0);
  });
});

describe("authentication and ownership (SPEC §8)", () => {
  it("signed-out requests are refused", async () => {
    expect((await call(null, { projectId: project })).status).toBe(401);
    expect((await call("not-a-real-token", { projectId: project })).status).toBe(401);
  });

  it("someone else's project reads as not found, and Gemini isn't called", async () => {
    const res = await call(ben.token, { projectId: project });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Project not found." });
    expect(calls).toHaveLength(0);
  });

  it("malformed requests are refused", async () => {
    for (const body of [{}, { projectId: "1; drop table" }, { projectId: 42 }]) expect((await call(ana.token, body)).status).toBe(400);
    const res = await handler(new Request("http://local/recommend", { method: "POST", headers: { Authorization: `Bearer ${ana.token}` }, body: "{not json" }));
    expect(res.status).toBe(400);
  });

  it("answers the browser's CORS preflight", async () => {
    const res = await handler(new Request("http://local/recommend", { method: "OPTIONS" }));
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain("authorization");
  });
});

describe("rate limit (one per 20 s, 10 per hour)", () => {
  it("a second request right away is refused with a clear message", async () => {
    expect((await call(ana.token, { projectId: project })).status).toBe(200);
    const res = await call(ana.token, { projectId: project });
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/wait a few seconds/);
    expect(calls).toHaveLength(1);
  });

  it("10 requests in the last hour block the 11th", async () => {
    const old = Array.from({ length: 10 }, (_, i) => ({ user_id: ana.id, created_at: new Date(Date.now() - (i + 1) * 60_000).toISOString() }));
    await service.from("ai_requests").insert(old);
    const res = await call(ana.token, { projectId: project });
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/10 recommendations in the last hour/);
  });

  it("each person has their own allowance, and nobody can read or reset it directly", async () => {
    await call(ana.token, { projectId: project });
    expect((await ana.c.from("ai_requests").select("id")).error?.code).toBe("42501");
    expect((await ana.c.from("ai_requests").delete().eq("user_id", ana.id)).error?.code).toBe("42501");
    const benProject = (await ben.c.from("projects").insert({ name: "B", room_width: 3, room_length: 3 }).select("id").single()).data!.id;
    expect((await call(ben.token, { projectId: benProject })).status).toBe(200); // empty room, but past the limit check is fine
  });
});

describe("AC-14: failures give a useful error and can be retried", () => {
  it.each([
    ["no key configured", () => { env.GEMINI_API_KEY = undefined; }, 503, /aren't set up yet/],
    ["Gemini rate-limited", () => { gemini = async () => new Response("{}", { status: 429 }); }, 503, /busy right now/],
    ["bad key", () => { gemini = async () => new Response("{}", { status: 403 }); }, 502, /isn't set up correctly/],
    ["Gemini server error twice", () => { gemini = async () => new Response("{}", { status: 500 }); }, 502, /had a problem/],
    ["Gemini overloaded twice", () => { gemini = async () => new Response(JSON.stringify({ error: { status: "UNAVAILABLE" } }), { status: 503 }); }, 503, /busy right now/],
    ["timeout", () => { gemini = async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }; }, 504, /didn't respond in time/],
    ["network failure", () => { gemini = async () => { throw new TypeError("fetch failed"); }; }, 504, /Couldn't reach/],
    ["reply isn't JSON", () => { gemini = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Sure! Tips:" }] } }] })); }, 502, /unusable answer/],
    ["blocked reply (no candidates)", () => { gemini = async () => new Response(JSON.stringify({ promptFeedback: { blockReason: "OTHER" } })); }, 502, /unusable answer/],
  ])("%s", async (_name, setup, status, message) => {
    setup();
    const res = await call(ana.token, { projectId: project });
    expect(res.status).toBe(status);
    const body = await res.json();
    expect(body.error).toMatch(message);
    expect(JSON.stringify(body)).not.toContain("test-key-not-real");
  });
});

describe("one automatic retry when Gemini is briefly overloaded", () => {
  it("a 503 followed by a good answer succeeds, with a single rate-limit claim", async () => {
    let n = 0;
    gemini = async () => (++n === 1 ? new Response(JSON.stringify({ error: { status: "UNAVAILABLE" } }), { status: 503 }) : geminiReply([{ title: "Second try", body: "Worked." }]));
    const res = await call(ana.token, { projectId: project });
    expect(res.status).toBe(200);
    expect((await res.json()).recommendations[0].title).toBe("Second try");
    expect(calls).toHaveLength(2);
    expect((await service.from("ai_requests").select("id").eq("user_id", ana.id)).data).toHaveLength(1);
  });

  it("errors that a retry can't fix (bad key, Gemini's own rate limit) are not retried", async () => {
    for (const status of [403, 429]) {
      calls = [];
      await service.from("ai_requests").delete().eq("user_id", ana.id);
      gemini = async () => new Response("{}", { status });
      await call(ana.token, { projectId: project });
      expect(calls, String(status)).toHaveLength(1);
    }
  });

  it("logs Google's short error code but never the key or the prompt", async () => {
    const lines: string[] = [];
    const h = createHandler({
      env: (n) => env[n],
      fetch: (async () => new Response(JSON.stringify({ error: { status: "UNAVAILABLE", message: "secret details test-key-not-real" } }), { status: 503 })) as unknown as typeof fetch,
      sleep: async () => {},
      log: (m) => lines.push(m),
      userClient: (authorization) => createClient(URL, ANON, { ...opts, global: { headers: { Authorization: authorization } } }) as unknown as Db,
    });
    await h(new Request("http://local/recommend", { method: "POST", headers: { Authorization: `Bearer ${ana.token}` }, body: JSON.stringify({ projectId: project }) }));
    expect(lines.join("\n")).toContain("UNAVAILABLE");
    expect(lines.join("\n")).not.toMatch(/test-key-not-real|secret details|Desk|room_width/);
  });
});
