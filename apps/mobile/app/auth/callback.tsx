import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { Button, ErrorBox, Loading, Screen } from "@/components/ui";

/** Deep link target for email confirmation, magic links and password recovery (PKCE code exchange). */
export default function AuthCallback() {
  const { code, next, error_description } = useLocalSearchParams<{
    code?: string;
    next?: string;
    error_description?: string;
  }>();
  const [err, setErr] = useState<string | null>(error_description ?? null);
  useEffect(() => {
    if (!code) {
      if (!error_description) router.replace("/");
      return;
    }
    supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) setErr("This link has expired. Request a new one.");
      else router.replace(next === "reset" ? "/reset-password" : "/");
    });
  }, [code, next, error_description]);
  if (!err) return <Loading />;
  return (
    <Screen>
      <ErrorBox message={err} />
      <Button title="Back to start" onPress={() => router.replace("/")} />
    </Screen>
  );
}
