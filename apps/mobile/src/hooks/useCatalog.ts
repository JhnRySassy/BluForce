import { useQuery } from "@tanstack/react-query";
import type { ServiceDTO } from "@bluforce/shared";
import { catalog } from "@/services";

export function useServices() {
  const q = useQuery({ queryKey: ["categories"], queryFn: () => catalog.categories(), staleTime: 300_000 });
  const services: ServiceDTO[] = (q.data ?? []).flatMap((c) => c.services);
  /** "Request a custom job" books General handyman (or the first carpentry service) with the customer's own description. */
  const custom = services.find((s) => s.slug === "handyman") ?? services.find((s) => s.group === "carpentry");
  return { ...q, services, custom };
}
export const useRules = () => useQuery({ queryKey: ["rules"], queryFn: () => catalog.rules(), staleTime: 600_000 });
