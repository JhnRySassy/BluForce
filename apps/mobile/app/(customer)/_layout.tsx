import { Stack } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { BookingFlowProvider } from "@/booking/BookingFlow";
import { C } from "@/design/tokens";

/** Customer app (light). The booking draft lives here so D → E/F → G1–G4 share it. */
export default function CustomerLayout() {
  return (
    <ThemeScope mode="customer">
      <BookingFlowProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: C.chalk },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="search"
            options={{ animation: "fade_from_bottom" }}
          />
          <Stack.Screen
            name="call/[id]"
            options={{ presentation: "transparentModal", animation: "fade" }}
          />
          <Stack.Screen
            name="logout"
            options={{ presentation: "transparentModal", animation: "fade" }}
          />
        </Stack>
      </BookingFlowProvider>
    </ThemeScope>
  );
}
