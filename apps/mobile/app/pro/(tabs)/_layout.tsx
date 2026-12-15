import { Tabs } from "expo-router";
import { NavIsland } from "@/design/NavIsland";
import { useAuth } from "@/providers/AuthProvider";
import { useOffers } from "@/hooks/usePro";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";

/** Pro nav island: Home (P2) · Jobs · Bolt orb → Job request (P3) · Earnings (P6) · Me (P7). */
export default function ProTabs() {
  const { profile } = useAuth();
  const offers = useOffers();
  useRealtimeInvalidate("booking_offers", profile ? `pro_id=eq.${profile.id}` : undefined, [["pro-offers"], ["pro-dashboard"]], !!profile);
  const n = offers.data?.length ?? 0;
  // Unverified pros can't receive requests: the bolt orb takes them back to Home, where the verification card is.
  const s = profile?.proStatus ?? "draft";
  const working = s === "approved" || s === "suspended";
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "#0A1128" } }}
      tabBar={(props) => (
        <NavIsland {...props} pro
          items={[{ route: "home", label: "Home", icon: "home" }, { route: "jobs", label: "Jobs", icon: "calendar" }, { route: "earnings", label: "Earnings", icon: "wallet" }, { route: "me", label: "Me", icon: "user" }]}
          orb={{ href: working ? "/pro/request" : "/pro/home", icon: "bolt", label: n ? `Job requests, ${n} new` : "Job requests", badge: n > 0 }} />
      )}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="jobs" />
      <Tabs.Screen name="earnings" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
