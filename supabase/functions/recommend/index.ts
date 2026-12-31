// Supabase Edge Function: POST { projectId } → { recommendations: { title, body }[] }.
// Secrets (Supabase dashboard → Edge Functions → Secrets): GEMINI_API_KEY (required), GEMINI_MODEL (optional).
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler, type Db } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(
  createHandler({
    env: (name) => Deno.env.get(name),
    fetch,
    userClient: (authorization) =>
      createClient(url, anonKey, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      }) as unknown as Db,
    log: (msg) => console.warn(`[recommend] ${msg}`), // status only: never the key or the prompt
  }),
);
