import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Supabase session storage backed by the device keychain/keystore.
 * SecureStore values are size-limited (~2 KB), so long values are split into chunks.
 */
export class ChunkedSecureStorage {
  private static readonly CHUNK = 1800;
  private readonly opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

  private key(k: string, i?: number) { return `${k.replace(/[^A-Za-z0-9._-]/g, "_")}${i === undefined ? "" : `.${i}`}`; }

  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web") return globalThis.localStorage?.getItem(key) ?? null;
    const count = await SecureStore.getItemAsync(this.key(key), this.opts);
    if (count === null) return null;
    const n = Number(count);
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(this.key(key, i), this.opts)));
    return parts.some((p) => p === null) ? null : parts.join("");
  }

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") { globalThis.localStorage?.setItem(key, value); return; }
    await this.removeItem(key);
    const chunks = value.match(new RegExp(`[\\s\\S]{1,${ChunkedSecureStorage.CHUNK}}`, "g")) ?? [""];
    await Promise.all(chunks.map((c, i) => SecureStore.setItemAsync(this.key(key, i), c, this.opts)));
    await SecureStore.setItemAsync(this.key(key), String(chunks.length), this.opts);
  }

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === "web") { globalThis.localStorage?.removeItem(key); return; }
    const count = await SecureStore.getItemAsync(this.key(key), this.opts);
    if (count !== null) await Promise.all(Array.from({ length: Number(count) }, (_, i) => SecureStore.deleteItemAsync(this.key(key, i), this.opts)));
    await SecureStore.deleteItemAsync(this.key(key), this.opts);
  }
}
