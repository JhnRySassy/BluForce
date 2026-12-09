import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { fonts, palette } from "@/theme";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
const tab = (title: string, icon: Icon) => ({ title, tabBarIcon: ({ color, focused }: { color: import("react-native").ColorValue; focused: boolean }) => <Ionicons name={focused ? icon : (`${icon}-outline` as Icon)} size={24} color={color as string} /> });

export default function ProTabs() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: palette.volt, tabBarInactiveTintColor: palette.mutDark, tabBarStyle: { backgroundColor: palette.navy2, borderTopColor: palette.navy3, height: 64 }, tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 11 } }}>
      <Tabs.Screen name="home" options={tab("Home", "flash")} />
      <Tabs.Screen name="jobs" options={tab("Jobs", "briefcase")} />
      <Tabs.Screen name="earnings" options={tab("Earnings", "wallet")} />
      <Tabs.Screen name="inbox" options={tab("Inbox", "notifications")} />
      <Tabs.Screen name="settings" options={tab("Me", "person")} />
    </Tabs>
  );
}
