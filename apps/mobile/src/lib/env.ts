function req(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy apps/mobile/.env.example to .env and fill it in.`);
  return value;
}
/**
 * The API address. Only a development build may fall back to localhost, and a real build must use https,
 * otherwise a forgotten variable would quietly send sign-in tokens over plain http.
 * Set EXPO_PUBLIC_ALLOW_INSECURE_API=true to test a non-development build against a local http server.
 */
function apiBaseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://localhost:4000" : undefined);
  const base = req("EXPO_PUBLIC_API_URL", url);
  if (!__DEV__ && !base.startsWith("https://") && process.env.EXPO_PUBLIC_ALLOW_INSECURE_API !== "true")
    throw new Error("EXPO_PUBLIC_API_URL must start with https:// in this build.");
  return base;
}

export const env = {
  supabaseUrl: req("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: req("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  apiUrl: apiBaseUrl(),
  /** PayMongo public key (pk_…) — cards are tokenized on the device. Optional: without it, cards are hidden behind a notice. */
  paymongoPublicKey: process.env.EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY,
  /** P1g orientation video (YouTube/Vimeo/MP4 link). Optional: without it the chapters are read in-app. */
  orientationVideoUrl: process.env.EXPO_PUBLIC_ORIENTATION_VIDEO_URL,
};
