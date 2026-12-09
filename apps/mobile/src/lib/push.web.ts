// Web build: expo-notifications has no web implementation, so push is disabled here.
// Metro picks this file instead of push.ts when bundling for web.
export { routeFor } from "./notificationRoutes";
export async function registerForPush(): Promise<string | null> { return null; }
export function useNotificationRouting(): void {}
