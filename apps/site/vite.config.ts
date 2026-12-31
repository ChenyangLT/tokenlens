import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/tokenlens/" : "/",
  plugins: [react()],
  server: { port: 5174, strictPort: false, fs: { allow: ["../.."] } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        plugins: resolve(__dirname, "plugins/index.html"),
      },
    },
  },
}));
