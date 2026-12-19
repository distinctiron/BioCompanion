import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx", "src/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
    // Each test file starts its own in-memory PGlite databases (about 1 GB per worker); with a
    // worker per CPU the suite runs out of memory and workers are killed. Two at a time hold.
    maxWorkers: 2,
  },
});
