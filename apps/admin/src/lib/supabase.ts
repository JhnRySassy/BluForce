import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL as string;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
if (!url || !anon)
  console.error(
    "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in apps/admin/.env",
  );
/** Browser client: auth only. Data goes through the API, which enforces roles and audits actions. */
export const supabase = createClient(
  url ?? "http://localhost",
  anon ?? "public-anon-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  },
);
