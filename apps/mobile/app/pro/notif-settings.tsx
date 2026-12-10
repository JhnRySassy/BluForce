import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PreferencesDTO } from "@bluforce/shared";
import { account } from "@/services";
import { Card, Screen, T, Top } from "@/design/kit";
import { ProToggle } from "@/design/pro";
import { C } from "@/design/tokens";

const ITEMS: [keyof PreferencesDTO, string, string][] = [
  ["notifyJobRequests", "New job requests", "Push and sound, even when the app is closed."],
  ["notifyMessages", "Messages", "From customers on active jobs."],
  ["notifyPayouts", "Payouts", "When money is sent to your GCash."],
  ["notifyReminders", "Job reminders", "Before each scheduled job."],
  ["notifyNews", "Tips and news", "Offers and product updates."],
];

/** P7k · Notification settings (BF-T-NotifSettings) */
export default function NotifSettings() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["preferences"], queryFn: () => account.preferences() });
  const set = useMutation({
    mutationFn: (p: Partial<PreferencesDTO>) => account.setPreferences(p),
    onMutate: (p) => { qc.setQueryData<PreferencesDTO>(["preferences"], (o) => (o ? { ...o, ...p } : o)); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["preferences"] }),
  });
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Notifications" titleSize={26} fallback="/pro/me" />
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {ITEMS.map(([k, t, d], i) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, borderBottomWidth: i < ITEMS.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
            <View style={{ flex: 1, gap: 2 }}><T s={15} w={700}>{t}</T><T s={12} lh={1.4} c={C.pm}>{d}</T></View>
            <ProToggle a11y={t} on={Boolean(q.data?.[k])} onPress={() => set.mutate({ [k]: !q.data?.[k] })} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
