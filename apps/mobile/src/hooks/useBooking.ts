import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { bookings } from "@/services";
import { useRealtimeInvalidate } from "./useRealtime";

/** One booking, kept live through Realtime (status, extra work, chat). */
export function useBooking(id: string | undefined, poll?: number) {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ["booking", id], queryFn: () => bookings.get(id!), enabled: !!id, refetchInterval: poll });
  useRealtimeInvalidate("bookings", id ? `id=eq.${id}` : undefined, [["booking", id], ["bookings"]], !!id && !!profile);
  return q;
}
