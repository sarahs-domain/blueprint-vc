// The recommend Edge Function, written against injected dependencies so tests can run it in
// Node with a real local Supabase and a fake Gemini. index.ts wires in Deno's real ones.

import { RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, buildPrompt, parseRecommendations, type LayoutInput } from "./prompt.ts";

/** The small part of supabase-js this function uses (keeps it runtime-neutral). */
interface Query {
  select(cols: string): Query;
  eq(col: string, v: string): Query;
  in(col: string, v: string[]): Query;
  maybeSingle(): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  then: PromiseLike<{ data: unknown; error: { message: string } | null }>["then"];
}
export interface Db {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null }; error: unknown }> };
  from(table: string): Query;
  rpc(fn: string): PromiseLike<{ error: { message: string; code?: string; hint?: string } | null }>;
}

export interface Deps {
  env(name: string): string | undefined;
  fetch: typeof fetch;
  /** Waits before the one retry (tests pass a no-op). */
  sleep?: (ms: number) => Promise<void>;
  /** A client that acts as the caller (their token), so row-level security applies. */
  userClient(authorization: string): Db;
  log?: (msg: string) => void;
}

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
/** Flash-Lite answers in a few seconds; the full Flash model "thinks" first and could pass 20 s on the free tier. */
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const GEMINI_TIMEOUT_MS = 40_000;
/** Gemini's free tier often answers 503 "model overloaded" for a moment; one quick retry usually works. */
const RETRY_STATUSES = new Set([500, 502, 503, 504]);
const RETRY_DELAY_MS = 1_500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (status: number, error: string) => json(status, { error });

interface ProjectRow {
  room_width: number;
  room_length: number;
  placed_items: { furniture_id: string; x: number; y: number; width: number; length: number; rotation: number }[];
  openings: { kind: "door" | "window"; wall: "top" | "right" | "bottom" | "left"; offset: number; width: number; hinge: "start" | "end" }[];
}

export function createHandler(deps: Deps) {
  const log = deps.log ?? (() => {});
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "POST") return fail(405, "Use POST.");

    // 1. Signed in?
    const authorization = req.headers.get("Authorization") ?? "";
    if (!/^Bearer \S+$/.test(authorization)) return fail(401, "Sign in to get recommendations.");
    const db = deps.userClient(authorization);
    const { data: auth } = await db.auth.getUser();
    if (!auth?.user) return fail(401, "Sign in to get recommendations.");

    // 2. Which project?
    let projectId: unknown;
    try {
      projectId = ((await req.json()) as { projectId?: unknown })?.projectId;
    } catch {
      return fail(400, "The request was malformed.");
    }
    if (typeof projectId !== "string" || !UUID.test(projectId)) return fail(400, "The request was malformed.");

    // 3. Yours? Row-level security returns nothing for other people's projects.
    const { data: p, error: pErr } = await db
      .from("projects")
      .select("room_width, room_length, placed_items(furniture_id, x, y, width, length, rotation), openings(kind, wall, offset, width, hinge)")
      .eq("id", projectId)
      .maybeSingle();
    if (pErr) {
      log(`project load failed: ${pErr.message}`);
      return fail(500, "Couldn't load the project. Try again.");
    }
    if (!p) return fail(404, "Project not found.");
    const project = p as ProjectRow;
    if (project.placed_items.length === 0) return json(200, { recommendations: [] });

    // 4. Under the rate limit? (Checked after ownership so unknown ids don't use up the allowance.)
    const claim = await db.rpc("claim_ai_request");
    if (claim.error) {
      if (claim.error.hint === "rate_limit") return fail(429, claim.error.message);
      log(`rate limit check failed: ${claim.error.message}`);
      return fail(500, "Couldn't check the request limit. Try again.");
    }

    // 5. Ask Gemini.
    const key = deps.env("GEMINI_API_KEY");
    if (!key) return fail(503, "Recommendations aren't set up yet.");
    const model = deps.env("GEMINI_MODEL") || DEFAULT_MODEL;
    const base = deps.env("GEMINI_API_BASE") || "https://generativelanguage.googleapis.com";

    const ids = [...new Set(project.placed_items.map((i) => i.furniture_id))];
    const names = new Map<string, string>();
    const { data: furn } = (await db.from("furniture").select("id, name").in("id", ids)) as { data: { id: string; name: string }[] | null };
    for (const f of furn ?? []) names.set(f.id, f.name);

    const input: LayoutInput = {
      roomWidth: Number(project.room_width),
      roomLength: Number(project.room_length),
      items: project.placed_items.map((i) => ({
        furnitureId: i.furniture_id,
        name: names.get(i.furniture_id) ?? "Item",
        x: Number(i.x),
        y: Number(i.y),
        width: Number(i.width),
        length: Number(i.length),
        rotation: i.rotation as 0 | 90 | 180 | 270,
      })),
      openings: project.openings.map((o) => ({ ...o, offset: Number(o.offset), width: Number(o.width) })),
    };

    const request = () =>
      deps.fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: "user", parts: [{ text: buildPrompt(input) }] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA, temperature: 0.6, maxOutputTokens: 2048 },
        }),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      });

    let res: Response | null = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        res = await request();
      } catch (e) {
        const timedOut = (e as Error)?.name === "TimeoutError";
        log(`gemini request failed: ${timedOut ? "timeout" : (e as Error)?.name}`);
        return fail(504, timedOut ? "The recommendation service didn't respond in time. Try again." : "Couldn't reach the recommendation service. Try again.");
      }
      if (res.ok || !RETRY_STATUSES.has(res.status) || attempt === 2) break;
      log(`gemini status ${res.status} (${await googleStatus(res)}), retrying once`);
      await sleep(RETRY_DELAY_MS);
    }
    if (!res!.ok) {
      const status = res!.status;
      log(`gemini status ${status} (${await googleStatus(res!)})`); // Google's error code only: never the key or the prompt
      if (status === 429 || status === 503) return fail(503, "The recommendation service is busy right now. Try again in a minute.");
      if (status === 400 || status === 401 || status === 403 || status === 404) return fail(502, "The recommendation service isn't set up correctly.");
      return fail(502, "The recommendation service had a problem. Try again.");
    }
    res = res!;

    // 6. Usable reply?
    const body = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;
    const text = body?.candidates?.[0]?.content?.parts?.map((x) => x.text ?? "").join("") ?? "";
    const recommendations = parseRecommendations(text);
    if (!recommendations) {
      log("gemini reply was not usable JSON");
      return fail(502, "The recommendation service sent an unusable answer. Try again.");
    }
    return json(200, { recommendations });
  };
}

/** Google's short error code ("UNAVAILABLE", "RESOURCE_EXHAUSTED"...) for the log; nothing else from the body. */
async function googleStatus(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: { status?: unknown } } | null;
  const code = body?.error?.status;
  return typeof code === "string" && /^[A-Z_]{1,40}$/.test(code) ? code : "no code";
}
