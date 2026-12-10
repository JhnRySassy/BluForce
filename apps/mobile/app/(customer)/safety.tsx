import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { bookings } from "@/services";
import { SafetyView } from "@/screens/SafetyView";

/** H7 · Safety center (BF-Safety) */
export default function Safety() {
  const { booking } = useLocalSearchParams<{ booking?: string }>();
  const active = useQuery({
    queryKey: ["bookings", "active"],
    queryFn: () => bookings.list("active", 5),
  });
  const b = booking
    ? (active.data?.items.find((x) => x.id === booking) ??
      active.data?.items[0])
    : active.data?.items[0];
  return (
    <SafetyView
      booking={b}
      fallback={booking ? `/track/${booking}` : "/account"}
      reportHref={b ? `/report/${b.id}?type=safety` : null}
      tips={[
        "Every pro is checked for ID, NBI clearance and skills.",
        "Pay in the app. Never hand over cash before the job is done.",
        "Match the pro’s name and photo before opening the door.",
      ]}
    />
  );
}
