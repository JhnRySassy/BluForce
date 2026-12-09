import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

/**
 * Google / Apple sign-in through Supabase OAuth (PKCE).
 * Enable each provider in Supabase → Authentication → Sign In / Providers first.
 */
export async function signInWithProvider(provider: "google" | "apple"): Promise<void> {
  const redirectTo = Linking.createURL("/auth/callback");
  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) throw error;
    return; // the browser navigates away and comes back to /auth/callback
  }
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) throw error ?? new Error("Couldn’t start sign-in.");
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== "success") return;
  const code = new URL(res.url).searchParams.get("code");
  const errDesc = new URL(res.url).searchParams.get("error_description");
  if (errDesc) throw new Error(errDesc);
  if (code) {
    const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
    if (exErr) throw exErr;
  }
}
