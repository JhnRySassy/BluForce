import { useCallback, useEffect, useState } from "react";

export type ThemePref = "system" | "light" | "dark";
const KEY = "bf-admin-theme";

const systemDark = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches;
const resolve = (p: ThemePref) =>
  p === "system" ? (systemDark() ? "dark" : "light") : p;
const apply = (p: ThemePref) => {
  document.documentElement.dataset.theme = resolve(p);
};

/** Light / dark / follow-the-system, remembered per browser. index.html applies it before first paint. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(
    () => (localStorage.getItem(KEY) as ThemePref | null) ?? "system",
  );
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    resolve(pref),
  );

  useEffect(() => {
    apply(pref);
    setResolved(resolve(pref));
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      apply("system");
      setResolved(resolve("system"));
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [pref]);

  const set = useCallback((p: ThemePref) => {
    localStorage.setItem(KEY, p);
    setPref(p);
  }, []);
  /** Quick toggle: flips whatever is showing now. */
  const toggle = useCallback(
    () => set(resolve(pref) === "dark" ? "light" : "dark"),
    [pref, set],
  );
  return { pref, resolved, set, toggle };
}
