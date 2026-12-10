import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { useOnboarding } from "@/providers/OnboardingContext";
import { account } from "@/services";
import { LocationPicker } from "@/screens/LocationPicker";
import { Alert } from "react-native";

/** A6 · Location during sign-up: saves the first address, then finishes onboarding (→ Home). */
export default function OnboardingLocation() {
  const { finish } = useOnboarding();
  const [busy, setBusy] = useState(false);
  return (
    <LocationPicker
      back="/onboarding/setup"
      busy={busy}
      onConfirm={async (a) => {
        setBusy(true);
        try {
          await account.addAddress({
            label: "Home",
            line1: a.line1,
            city: a.city,
            lat: a.lat,
            lng: a.lng,
            isDefault: true,
          });
          await finish();
        } catch (e) {
          Alert.alert(errorMessage(e));
          setBusy(false);
        }
      }}
    />
  );
}
