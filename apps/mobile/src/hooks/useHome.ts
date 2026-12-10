import { useQuery } from "@tanstack/react-query";
import type { AddressDTO } from "@bluforce/shared";
import { account } from "@/services";

/** The default service address (B1 header, G2, E/F distances). */
export function useDefaultAddress() {
  const q = useQuery({ queryKey: ["addresses"], queryFn: () => account.addresses() });
  const a: AddressDTO | null = q.data?.find((x) => x.isDefault) ?? q.data?.[0] ?? null;
  return { ...q, address: a, at: a ? { lat: a.lat, lng: a.lng } : null };
}
