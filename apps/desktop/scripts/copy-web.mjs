import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const webSrc = resolve(root, "../app/dist");
const webDst = resolve(root, "dist/web");
const resSrc = resolve(root, "resources");
const resDst = resolve(root, "dist/res");

const allowMissing = process.argv.includes("--allow-missing");
if (!existsSync(resolve(webSrc, "index.html"))) {
  if (!allowMissing) {
    console.error("找不到 apps/app/dist，请先运行 pnpm --filter @tokenlens/app build");
    process.exit(1);
  }
} else {
  rmSync(webDst, { recursive: true, force: true });
  mkdirSync(webDst, { recursive: true });
  cpSync(webSrc, webDst, { recursive: true });
}
rmSync(resDst, { recursive: true, force: true });
mkdirSync(resDst, { recursive: true });
if (existsSync(resSrc)) cpSync(resSrc, resDst, { recursive: true });
console.log("copied web assets ->", webDst);
