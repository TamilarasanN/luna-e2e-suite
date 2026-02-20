import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    exclude: ["**/node_modules/**", "**/dist/**", "tests/e2e/**"],
    coverage: {
      provider: "v8",
      include: ["src/lib/schema.ts", "src/lib/sanitize.ts", "src/hooks/useRenameSlide.ts"],
      exclude: [],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 85,
        branches: 80,
      },
    },
  },
});
