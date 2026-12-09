import "react-native-url-polyfill/auto";
import { AppState, Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";
import { env } from "./env";
import { ChunkedSecureStorage } from "./secureStorage";

/** Client used for auth, realtime and direct storage uploads. All business writes go through the API. */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { storage: new ChunkedSecureStorage(), autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: "pkce" },
});

// Refresh tokens only while the app is in the foreground (recommended for React Native).
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (s) => { if (s === "active") supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh(); });
}
