import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { bookings, photos } from "@/services";
import { useRealtimeInvalidate } from "./useRealtime";

/** H2 / P4d chat: messages for one booking, live; text and photo sending. */
export const PHOTO_PREFIX = "[photo] ";
export function useChat(bookingId: string) {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const key = ["messages", bookingId];
  const q = useQuery({ queryKey: key, queryFn: () => bookings.messages(bookingId), refetchInterval: 15_000 });
  useRealtimeInvalidate("messages", `booking_id=eq.${bookingId}`, [key], !!profile);
  const send = useMutation({ mutationFn: (body: string) => bookings.send(bookingId, body), onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  const sendPhoto = useMutation({
    mutationFn: async () => {
      const img = await photos.choose("Send a photo");
      if (!img) return null;
      const path = await photos.upload("job-photos", img, (n) => bookings.photoUploadUrl(n));
      return bookings.send(bookingId, `${PHOTO_PREFIX}${path}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { ...q, me: profile?.id, send, sendPhoto };
}
