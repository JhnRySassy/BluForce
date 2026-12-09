import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/**
 * Subscribes to Postgres changes on a table (RLS limits rows to the signed-in user)
 * and invalidates the given queries whenever something changes.
 */
export function useRealtimeInvalidate(table: "bookings" | "messages" | "booking_offers" | "notifications", filter: string | undefined, keys: QueryKey[], enabled = true) {
  const qc = useQueryClient();
  const keyStr = JSON.stringify(keys);
  useEffect(() => {
    if (!enabled) return;
    const ch = supabase.channel(`rt:${table}:${filter ?? "all"}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, () => {
        for (const k of JSON.parse(keyStr) as QueryKey[]) void qc.invalidateQueries({ queryKey: k });
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [table, filter, keyStr, enabled, qc]);
}
