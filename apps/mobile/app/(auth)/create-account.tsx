import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { deviceTrust } from "@/lib/deviceTrust";
import { signupIntent } from "@/lib/intent";
import { PasswordForm } from "@/screens/PasswordForm";
import { Lbl, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** A3 (email) → create the password right away. No code is sent for email accounts (for now). */
export default function CreateAccount() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  return (
    <PasswordForm
      header={
        <Top fallback="/sign-in" right={<Lbl>{email}</Lbl>}>
          <View style={{ flex: 1 }} />
        </Top>
      }
      onSubmit={async (password) => {
        deviceTrust.begin(true);
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          deviceTrust.cancel();
          throw new Error(
            /already registered/i.test(error.message)
              ? "That email already has an account. Log in instead."
              : error.message,
          );
        }
        if (!data.session) {
          deviceTrust.cancel();
          throw new Error(
            "Email confirmation is still turned on in Supabase. Turn off “Confirm email” (Authentication → Sign In / Providers → Email) to sign up without a code.",
          );
        }
        signupIntent.passwordSet = true;
      }}
    />
  );
}
