import { useEffect } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { router } from "expo-router";
import { api } from "./api";
import { routeFor } from "./notificationRoutes";

export { routeFor };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Asks for permission, gets the Expo push token, and saves it on the API. Safe to call repeatedly. */
export async function registerForPush(): Promise<string | null> {
  if (!Device.isDevice || Platform.OS === "web") return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "Bookings", importance: Notifications.AndroidImportance.HIGH });
    await Notifications.setNotificationChannelAsync("offers", { name: "Job offers", importance: Notifications.AndroidImportance.MAX, sound: "default" });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  await api.post("/me/push-tokens", { token, platform: Platform.OS === "ios" ? "ios" : "android" });
  return token;
}

/** Opens the right screen when the user taps a push notification. */
export function useNotificationRouting() {
  const last = Notifications.useLastNotificationResponse();
  const id = last?.notification.request.identifier;
  useEffect(() => {
    const data = (last?.notification.request.content.data ?? {}) as Record<string, unknown>;
    const route = typeof data.screen === "string" ? routeFor(data.screen, data) : null;
    if (route) router.push(route as never);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
}
