import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { fonts, palette } from "@/theme";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
const tab = (title: string, icon: Icon) => ({ title, tabBarIcon: ({ color, focused }: { color: import("react-native").ColorValue; focused: boolean }) => <Ionicons name={focused ? icon : (`${icon}-outline` as Icon)} size={24} color={color as string} /> });

export default function CustomerTabs() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: palette.navy, tabBarInactiveTintColor: palette.mut, tabBarStyle: { backgroundColor: palette.white, borderTopColor: palette.line, height: 64 }, tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 11 } }}>
      <Tabs.Screen name="index" options={tab("Home", "home")} />
      <Tabs.Screen name="bookings" options={tab("Bookings", "calendar")} />
      <Tabs.Screen name="inbox" options={tab("Inbox", "notifications")} />
      <Tabs.Screen name="account" options={tab("Me", "person")} />
    </Tabs>
  );
}
