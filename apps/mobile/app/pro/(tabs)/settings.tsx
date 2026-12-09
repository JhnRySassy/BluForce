import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useProSettings } from "@/hooks/useProSettings";
import { Button, Card, ListItem, Notice, Screen, Text } from "@/components/ui";
import { palette } from "@/theme";

/** P9 · Pro settings */
export default function ProSettings() {
  const { profile, switchMode, signOut } = useAuth(); const s = useProSettings();
  const [busy, setBusy] = useState(false);
  const D = () => <View style={{ height: 1, backgroundColor: palette.navy3 }} />;
  return (
    <Screen>
      <Text variant="title">{profile?.fullName}</Text>
      <Text muted>{profile?.phone ?? profile?.email}</Text>
      {profile?.proStatus === "suspended" && <Notice tone="bad">Your account is suspended. Contact support for help.</Notice>}
      <Card style={{ paddingVertical: 0 }}>
        <ListItem title="Services & rates" subtitle={`${s.data?.rates.length ?? 0} services`} onPress={() => router.push("/pro/rates")} /><D />
        <ListItem title="Work areas" subtitle={s.data?.areas.filter((a) => a.selected).map((a) => a.name).join(", ") || "None"} onPress={() => router.push("/pro/areas")} /><D />
        <ListItem title="Payout account" subtitle={s.data?.payoutAccount ? `${s.data.payoutAccount.type === "gcash" ? "GCash" : s.data.payoutAccount.bankName} ••${s.data.payoutAccount.last4}` : "Not set"} onPress={() => router.push("/pro/payout")} /><D />
        <ListItem title="Account & security" subtitle="Phone, two-step sign-in, password" onPress={() => router.push("/security")} />
      </Card>
      {profile?.isCustomer && (
        <Button kind="outline" title="Switch to booking services" loading={busy} onPress={async () => { setBusy(true); try { await switchMode("customer"); } catch (e) { Alert.alert(errorMessage(e)); } finally { setBusy(false); } }} />
      )}
      <Button kind="ghost" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
