import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { peso } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { Button, Card, ListItem, Screen, Text } from "@/components/ui";
import { palette } from "@/theme";

/** C14 · Me */
export default function Account() {
  const { profile, switchMode, signOut } = useAuth();
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.get<{ totalCents: number }>("/me/credits") });
  const [busy, setBusy] = useState(false);
  const toPro = async () => {
    setBusy(true);
    try { await switchMode("pro"); } catch (e) { Alert.alert(errorMessage(e)); } finally { setBusy(false); }
  };
  const Divider = () => <View style={{ height: 1, backgroundColor: palette.line }} />;
  return (
    <Screen>
      <Text variant="title">{profile?.fullName}</Text>
      <Text muted>{profile?.email ?? profile?.phone}</Text>
      <Card style={{ backgroundColor: palette.navy, borderColor: palette.navy }}>
        <Text variant="label" color={palette.mutDark}>BLUFORCE credits</Text>
        <Text variant="title" color={palette.volt}>{peso(credits.data?.totalCents ?? 0)}</Text>
        <Text variant="small" color={palette.mutDark}>Applied automatically at checkout.</Text>
      </Card>
      <Card style={{ paddingVertical: 0 }}>
        <ListItem title="Saved addresses" onPress={() => router.push("/addresses")} /><Divider />
        <ListItem title="Account & security" subtitle="Phone, two-step sign-in, password" onPress={() => router.push("/security")} /><Divider />
        <ListItem title="Help centre" onPress={() => Linking.openURL("https://bluforce.ph/help")} /><Divider />
        <ListItem title="Terms & privacy" onPress={() => Linking.openURL("https://bluforce.ph/legal")} />
      </Card>
      <Card>
        <Text variant="h2">{profile?.isPro ? "Switch to Pro mode" : "Earn with BLUFORCE"}</Text>
        <Text muted>{profile?.isPro ? "See job offers and manage your work." : "Are you a technician or cleaner? Apply to get jobs near you."}</Text>
        <Button kind="accent" title={profile?.isPro ? "Switch to Pro" : "Become a Pro"} loading={busy} onPress={toPro} />
      </Card>
      <Button kind="outline" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
