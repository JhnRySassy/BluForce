import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { ThemeScope } from "@/providers/ThemeProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { proFlags } from "@/lib/proFlags";
import { ProWelcomeView } from "@/components/ProWelcomeView";

/**
 * P0 for a customer-only account ("Become a pro" on Me).
 * Nothing is created until "Start verification": "Not now" just goes back, so the admin never sees an empty, unverified application.
 */
export default function BecomePro() {
  const { setProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      proFlags.startVerification = true; // the Pro stack opens straight on the checklist
      setProfile(await account.enableRole("pro")); // creates the pro application and switches to Pro mode
    } catch (e) {
      proFlags.startVerification = false;
      Alert.alert(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <ThemeScope mode="pro">
      <ProWelcomeView busy={busy} onStart={() => void start()} onNotNow={() => router.back()} />
    </ThemeScope>
  );
}
