import { useLocalSearchParams } from "expo-router";
import { useProJob } from "@/hooks/usePro";
import { shortName } from "@/lib/format";
import { CallSheetView } from "@/screens/CallSheetView";

/** P4g · Call the customer (BF-T-CallSheet) */
export default function ProCall() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b } = useProJob(id);
  return <CallSheetView bookingId={id} side="pro" name={b ? shortName(b.customer.fullName) : null} sub={b ? `Customer · ${b.service.name}` : null} />;
}
