import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface ProSettings {
  bio: string | null; yearsExperience: number | null;
  rates: { serviceId: string; serviceName: string; priceCents: number }[];
  areas: { id: string; name: string; selected: boolean }[];
  availability: { weekday: number; startTime: string; endTime: string }[];
  payoutAccount: { type: "gcash" | "bank"; accountName: string; bankName: string | null; last4: string } | null;
}
export const useProSettings = () => useQuery({ queryKey: ["pro-settings"], queryFn: () => api.get<ProSettings>("/pro/settings") });
