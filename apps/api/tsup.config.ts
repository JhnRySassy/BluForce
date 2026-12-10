import { defineConfig } from "tsup";
// Bundle the shared workspace package so dist/ can be deployed without the monorepo.
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node20",
  clean: true,
  splitting: false,
  sourcemap: true,
  noExternal: ["@bluforce/shared"],
});
