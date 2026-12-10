import { createClient, type SupabaseClient } from "@supabase/supabase-js";
export type Db = SupabaseClient;
/** Server-side client with the service role. Bypasses RLS: every route must enforce access in the service layer. */
export function createServiceClient(url: string, serviceRoleKey: string): Db {
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
