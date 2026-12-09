import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/providers/AuthProvider";
import { Loading } from "@/components/ui";

const seenKey = (id: string) => `bf.pro.approved.seen.${id}`;

/** Pro entry point: verification flow until approved; "You’re verified" once; then the work tabs. */
export default function ProIndex() {
  const { profile } = useAuth();
  const s = profile?.proStatus ?? "draft";
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { if (profile) AsyncStorage.getItem(seenKey(profile.id)).then((v) => setSeen(v === "1")).catch(() => setSeen(true)); }, [profile]);
  if (s === "approved" || s === "suspended") {
    if (seen === null) return <Loading />;
    return <Redirect href={s === "approved" && !seen ? "/pro/approved" : "/pro/home"} />;
  }
  if (s === "draft") return <Redirect href="/pro/welcome" />;
  return <Redirect href="/pro/verify" />;
}
