import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import http from "node:http";

const here = dirname(fileURLToPath(import.meta.url));
const desktopDir = resolve(here, "..");
const rootDir = resolve(desktopDir, "../..");
const DEV_URL = "http://127.0.0.1:5173";
const isWin = process.platform === "win32";

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: isWin, ...opts });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function waitForServer(url, timeoutMs = 90000) {
  return new Promise((resolveWait, reject) => {
    const started = Date.now();
    const attempt = () => {
      const req = http.get(url, (res) => { res.resume(); resolveWait(); });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) reject(new Error("Vite dev server 启动超时: " + url));
        else setTimeout(attempt, 400);
      });
      req.setTimeout(1500, () => req.destroy());
    };
    attempt();
  });
}

console.log("[desktop:dev] 启动 Vite 开发服务器…");
const vite = spawn("pnpm", ["--filter", "@tokenlens/app", "dev"], { cwd: rootDir, stdio: "inherit", shell: isWin });

let electronProc = null;
let stopping = false;

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  try {
    if (electronProc && !electronProc.killed) {
      if (isWin) spawnSync("taskkill", ["/pid", String(electronProc.pid), "/T", "/F"], { stdio: "ignore" });
      else electronProc.kill("SIGTERM");
    }
  } catch { /* ignore */ }
  try {
    if (vite && !vite.killed) {
      if (isWin) spawnSync("taskkill", ["/pid", String(vite.pid), "/T", "/F"], { stdio: "ignore" });
      else vite.kill("SIGTERM");
    }
  } catch { /* ignore */ }
  process.exit(code);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

try {
  await waitForServer(DEV_URL + "/");
  console.log("[desktop:dev] 构建 Electron 主进程…");
  run("pnpm", ["exec", "tsup", "src/main.ts", "src/preload.ts", "--format", "cjs", "--out-dir", "dist", "--clean", "--external", "electron", "--platform", "node", "--target", "node20", "--silent"], { cwd: desktopDir });
  run("node", ["scripts/copy-web.mjs", "--allow-missing"], { cwd: desktopDir });
  console.log("[desktop:dev] 启动 Electron…");
  const electronBin = resolve(desktopDir, "node_modules", ".bin", isWin ? "electron.cmd" : "electron");
  electronProc = spawn(existsSync(electronBin) ? electronBin : "electron", ["."], {
    cwd: desktopDir,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, TL_DEV_URL: DEV_URL, ELECTRON_ENABLE_LOGGING: "1" },
  });
  electronProc.on("exit", (code) => stopAll(code ?? 0));
} catch (err) {
  console.error("[desktop:dev]", err);
  stopAll(1);
}
