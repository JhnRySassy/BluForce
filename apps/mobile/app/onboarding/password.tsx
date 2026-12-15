import { View } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { signupIntent } from "@/lib/intent";
import { useOnboarding } from "@/providers/OnboardingContext";
import { PasswordForm } from "@/screens/PasswordForm";
import { Lbl, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/**
 * A5b · Create a password (BF-Password). Step 3 of 3.
 * Customers continue to A6 (location); pros skip it and go to the Pro welcome (P0).
 */
export default function Password() {
  const { draft, finish } = useOnboarding();
  return (
    <PasswordForm
      header={
        <Top right={<Lbl>3 / 3</Lbl>}>
          <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: C.muteBg }}>
            <View style={{ width: "100%", height: "100%", borderRadius: 999, backgroundColor: C.blue }} />
          </View>
        </Top>
      }
      onSubmit={async (pw) => {
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) throw error;
        signupIntent.passwordSet = true;
        if (draft.customer) router.push("/onboarding/location");
        else await finish();
      }}
    />
  );
}
