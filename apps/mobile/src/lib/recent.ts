import AsyncStorage from "@react-native-async-storage/async-storage";

/** B2 · "Recent" searches, kept on this phone only. */
export class RecentSearches {
  constructor(private readonly key = "bf.recentSearches", private readonly max = 6) {}
  async list(): Promise<string[]> {
    try { return JSON.parse((await AsyncStorage.getItem(this.key)) ?? "[]") as string[]; } catch { return []; }
  }
  async add(term: string): Promise<void> {
    const t = term.trim(); if (!t) return;
    const next = [t, ...(await this.list()).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, this.max);
    await AsyncStorage.setItem(this.key, JSON.stringify(next));
  }
}
export const recentSearches = new RecentSearches();
