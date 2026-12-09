import { Stack } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
export default function CustomerLayout() {
  return <ThemeScope mode="customer"><Stack screenOptions={{ headerShown: false }} /></ThemeScope>;
}
