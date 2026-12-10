import { Platform } from "react-native";
import * as Device from "expo-device";
import { account } from "@/services";

/** I14b · Trusted devices: records this phone against the current sign-in session. */
export async function registerDevice() {
  const name = Device.modelName ?? (Platform.OS === "ios" ? "iPhone" : Platform.OS === "android" ? "Android phone" : "Web browser");
  await account.registerDevice({ name, platform: Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web" });
}
