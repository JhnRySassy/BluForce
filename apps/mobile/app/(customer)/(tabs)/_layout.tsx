import { Tabs } from "expo-router";
import { NavIsland } from "@/design/NavIsland";

/** Nav island: Home (B1) · Bookings (I1) · Search orb → Smart search (B2) · Inbox (I2) · Me (I3). */
export default function CustomerTabs() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <NavIsland
          {...props}
          items={[
            { route: "index", label: "Home", icon: "home" },
            { route: "bookings", label: "Bookings", icon: "calendar" },
            { route: "inbox", label: "Inbox", icon: "inbox" },
            { route: "account", label: "Me", icon: "user" },
          ]}
          orb={{
            href: "/search",
            icon: "search",
            label: "Search for a service or pro",
          }}
        />
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bookings" />
      <Tabs.Screen name="inbox" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}
