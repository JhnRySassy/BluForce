import { useQuery } from "@tanstack/react-query";
import { pro } from "@/services";
import { SafetyView } from "@/screens/SafetyView";

/** P7n · Safety (BF-T-Safety) */
export default function ProSafety() {
  const active = useQuery({ queryKey: ["pro-jobs", "active"], queryFn: () => pro.jobs("active") });
  const b = active.data?.items[0];
  return (
    <SafetyView booking={b} fallback="/pro/me" reportHref={b ? `/pro/report/${b.id}?reason=Unsafe%20situation` : null}
      tips={["Confirm the customer’s name before you start.", "Tell someone where you are for each job.", "You can leave any job that feels unsafe."]} />
  );
}
