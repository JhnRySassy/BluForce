function req(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy apps/mobile/.env.example to .env and fill it in.`);
  return value;
}
export const env = {
  supabaseUrl: req("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: req("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000",
  /** PayMongo public key (pk_…) — cards are tokenized on the device. Optional: without it, cards are hidden behind a notice. */
  paymongoPublicKey: process.env.EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY,
  /** P1g orientation video (YouTube/Vimeo/MP4 link). Optional: without it the chapters are read in-app. */
  orientationVideoUrl: process.env.EXPO_PUBLIC_ORIENTATION_VIDEO_URL,
};
