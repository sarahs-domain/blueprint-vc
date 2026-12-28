import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Browser Supabase client, or null when the env vars are missing.
 * The prototype still runs on the mock store; Phase 1 switches the store to this client.
 * Only the public anon key belongs in the browser: row-level security decides what it can read and write.
 */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
