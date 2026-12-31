import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

function statusProxyMiddleware() {
  return async (req: any, res: any, next: () => void) => {
    if (!req.url || !req.url.startsWith("/api/status-proxy")) return next();
    try {
      const parsed = new URL(req.url, "http://localhost");
      const target = parsed.searchParams.get("url") ?? "";
      const u = new URL(target);
      if (u.protocol !== "https:") {
        res.statusCode = 400;
        res.end("only https allowed");
        return;
      }
      const upstream = await fetch(u.toString(), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
      const body = await upstream.text();
      res.statusCode = upstream.status;
      res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(body);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "tokenlens-status-proxy",
      configureServer(server) { server.middlewares.use(statusProxyMiddleware()); },
      configurePreviewServer(server) { server.middlewares.use(statusProxyMiddleware()); },
    },
  ],
  server: { port: 5173, strictPort: false },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        widget: resolve(__dirname, "widget.html"),
      },
    },
  },
});
