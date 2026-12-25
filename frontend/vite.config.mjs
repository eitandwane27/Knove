import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    react(),
    // SSR tests never serve browser bundles. Skip React's client prebundling
    // so parallel test servers cannot replace the running app's dependencies.
    process.env.NODE_TEST_CONTEXT && {
      name: "knove:ssr-tests",
      config(config) {
        config.optimizeDeps = { noDiscovery: true, include: [] };
      },
    },
  ],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:3001",
    },
  },
});
