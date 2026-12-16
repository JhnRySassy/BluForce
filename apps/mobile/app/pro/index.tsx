import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/providers/AuthProvider";
import { Loading } from "@/design/kit";

import { approvedSeenKey, proFlags, welcomeSkippedKey } from "@/lib/proFlags";

/** Pro entry: P0 for new applicants, the checklist / Pending / Fix while in review, P1e once, then P2 Home. */
export default function ProIndex() {
  const { profile } = useAuth();
  const s = profile?.proStatus ?? "draft";
  const [seen, setSeen] = useState<boolean | null>(null);
  const [skipped, setSkipped] = useState<boolean | null>(null);
  useEffect(() => { if (profile) AsyncStorage.getItem(approvedSeenKey(profile.id)).then((v) => setSeen(v === "1")).catch(() => setSeen(true)); }, [profile]);
  useEffect(() => { if (profile) AsyncStorage.getItem(welcomeSkippedKey(profile.id)).then((v) => setSkipped(v === "1")).catch(() => setSkipped(false)); }, [profile]);
  if (s === "approved" || s === "suspended") {
    if (seen === null) return <Loading />;
    return <Redirect href={s === "approved" && !seen ? "/pro/approved" : "/pro/home"} />;
  }
  if (s === "draft") {
    if (proFlags.startVerification) { proFlags.startVerification = false; return <Redirect href="/pro/verify" />; }
    if (skipped === null) return <Loading />;
    // "Not now" on P0 → Pro home, locked (can't go online) until verified.
    return <Redirect href={skipped ? "/pro/home" : "/pro/welcome"} />;
  }
  if (s === "action_needed") return <Redirect href="/pro/rejected" />;
  if (s === "submitted" || s === "in_review") return <Redirect href="/pro/pending" />;
  return <Redirect href="/pro/verify" />;
}
