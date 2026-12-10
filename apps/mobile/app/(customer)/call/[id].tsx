import { useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { CallSheetView } from "@/screens/CallSheetView";

/** H6 · Call your pro (BF-CallSheet) */
export default function CallSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = useBooking(id);
  return (
    <CallSheetView
      bookingId={id}
      side="customer"
      name={b.data?.pro?.fullName}
      sub={
        b.data
          ? `Verified pro · ${b.data.proSpecialty ?? b.data.service.name}`
          : null
      }
    />
  );
}
