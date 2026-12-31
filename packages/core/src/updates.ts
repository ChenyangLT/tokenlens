import type { UpdateAsset, UpdateInfo } from "./types";

export const UPDATE_REPO = "ChenyangLT/tokenlens";
export const RELEASES_URL = `https://github.com/${UPDATE_REPO}/releases`;

export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

function parseVersion(v: string): number[] {
  return String(v || "").trim().replace(/^v/i, "").split(/[.+-]/).map((part) => {
    const n = parseInt(part, 10);
    return Number.isFinite(n) ? n : 0;
  });
}

export async function checkForUpdate(currentVersion: string, opts: { fetchImpl?: typeof fetch; now?: Date; repo?: string } = {}): Promise<UpdateInfo> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const repo = opts.repo ?? UPDATE_REPO;
  const base: UpdateInfo = { currentVersion, hasUpdate: false, checkedAt: now.toISOString(), releaseUrl: `https://github.com/${repo}/releases` };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "TokenLens" },
        signal: ctrl.signal,
      });
      if (res.status === 404) return { ...base, error: "尚未发布 Release" };
      if (!res.ok) return { ...base, error: res.status === 403 ? "GitHub API 限流，请稍后再试" : `GitHub 返回 HTTP ${res.status}` };
      const json: any = await res.json();
      const latestVersion = String(json?.tag_name ?? json?.name ?? "").replace(/^v/i, "");
      if (!latestVersion) return { ...base, error: "Release 缺少版本号" };
      const assets: UpdateAsset[] = Array.isArray(json?.assets) ? json.assets.map((a: any) => ({ name: String(a?.name ?? ""), url: String(a?.browser_download_url ?? ""), size: typeof a?.size === "number" ? a.size : undefined })).filter((a: UpdateAsset) => a.name && a.url) : [];
      return {
        currentVersion,
        latestVersion,
        hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
        releaseUrl: typeof json?.html_url === "string" && json.html_url ? json.html_url : `https://github.com/${repo}/releases`,
        publishedAt: typeof json?.published_at === "string" ? json.published_at : undefined,
        notes: typeof json?.body === "string" ? json.body : undefined,
        assets,
        checkedAt: now.toISOString(),
      };
    } finally { clearTimeout(timer); }
  } catch (err) {
    return { ...base, error: err instanceof Error ? err.message : "检查更新失败" };
  }
}

export function currentVersionFrom(env: { version?: string } | undefined): string {
  return env?.version && env.version !== "0.0.0" ? env.version : "0.3.0";
}
