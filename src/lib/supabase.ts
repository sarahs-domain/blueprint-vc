import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Browser Supabase client, or null when the env vars are missing (then the app runs as the prototype,
 * on the in-memory store).
 * Only the public anon key belongs in the browser: row-level security decides what it can read and write.
 */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
