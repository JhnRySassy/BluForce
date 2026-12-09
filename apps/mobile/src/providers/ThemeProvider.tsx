import { createContext, useContext, type ReactNode } from "react";
import { customerTheme, proTheme, type Theme } from "@/theme";

const Ctx = createContext<Theme>(customerTheme);
/** Wrap a route group to give it the Customer (light) or Pro (dark) look. */
export function ThemeScope({ mode, children }: { mode: "customer" | "pro"; children: ReactNode }) {
  return <Ctx.Provider value={mode === "pro" ? proTheme : customerTheme}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
