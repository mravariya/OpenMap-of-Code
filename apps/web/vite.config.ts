import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      /** Monorepo root (`openmap/`) — for bundling shared docs (e.g. playbook) as raw markdown. */
      "@openmap-root": path.resolve(__dirname, "../.."),
    },
  },
  server: {
    port: 5173,
    /** Avoid stale module graph / SW caching while iterating on UI assets */
    headers: {
      "Cache-Control": "no-store",
    },
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
