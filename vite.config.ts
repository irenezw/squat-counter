import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative asset paths, so the built app works from any folder or host.
  base: "./",
  plugins: [react()],
  test: {
    environment: "jsdom",
  },
});
