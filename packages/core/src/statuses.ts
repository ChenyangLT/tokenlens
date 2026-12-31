import type { PluginStatusSource, ServiceStatus, ServiceStatusLevel, StatusReport } from "./types";

export interface StatusSource {
  id: string;
  name: string;
  providerId?: string;
  url: string;
  pageUrl: string;
  kind: "statuspage" | "flashduty" | "unknown" | "custom";
  description?: string;
}

export const STATUS_SOURCES: StatusSource[] = [
  { id: "deepseek", name: "DeepSeek", providerId: "deepseek", url: "https://status.deepseek.com/api/status-page/6410630422455/summary/active", pageUrl: "https://status.deepseek.com", kind: "flashduty" },
  { id: "openai", name: "OpenAI / ChatGPT", providerId: "openai-api", url: "https://status.openai.com/api/v2/status.json", pageUrl: "https://status.openai.com", kind: "statuspage" },
  { id: "anthropic", name: "Anthropic / Claude", providerId: "anthropic-api", url: "https://status.anthropic.com/api/v2/status.json", pageUrl: "https://status.anthropic.com", kind: "statuspage" },
  { id: "github", name: "GitHub / Copilot", providerId: "copilot", url: "https://www.githubstatus.com/api/v2/status.json", pageUrl: "https://www.githubstatus.com", kind: "statuspage" },
  { id: "moonshot", name: "Kimi（Moonshot）", providerId: "moonshot", url: "https://status.moonshot.cn/api/v2/status.json", pageUrl: "https://status.moonshot.cn", kind: "statuspage" },
  { id: "minimax", name: "MiniMax", providerId: "minimax", url: "https://status.minimaxi.com/api/v2/status.json", pageUrl: "https://status.minimaxi.com", kind: "statuspage" },
  { id: "cohere", name: "Cohere", url: "https://status.cohere.com/api/v2/status.json", pageUrl: "https://status.cohere.com", kind: "statuspage" },
  { id: "qwen", name: "通义千问", providerId: "qwen", url: "https://status.qianwenai.com", pageUrl: "https://status.qianwenai.com", kind: "unknown", description: "暂无公开状态接口" },
  { id: "zhipu", name: "智谱 GLM", providerId: "zhipu", url: "https://status.bigmodel.cn", pageUrl: "https://status.bigmodel.cn", kind: "unknown", description: "暂无公开状态接口" },
  { id: "siliconflow", name: "硅基流动", providerId: "siliconflow", url: "https://status.siliconflow.cn", pageUrl: "https://status.siliconflow.cn", kind: "unknown", description: "暂无公开状态接口" },
  { id: "openrouter", name: "OpenRouter", providerId: "openrouter", url: "https://status.openrouter.ai", pageUrl: "https://status.openrouter.ai", kind: "unknown", description: "暂无公开状态接口" },
];

export function worstStatusLevel(services: ServiceStatus[]): ServiceStatusLevel {
  const order: ServiceStatusLevel[] = ["outage", "degraded", "maintenance", "unknown", "operational"];
  for (const level of order) if (services.some((s) => s.level === level)) return level;
  return "operational";
}

export function statusLevelLabel(level: ServiceStatusLevel): string {
  switch (level) {
    case "operational": return "正常";
    case "degraded": return "部分降级";
    case "outage": return "服务中断";
    case "maintenance": return "维护中";
    default: return "未知";
  }
}

export function normalizeStatusLevel(raw: unknown): ServiceStatusLevel {
  const s = String(raw ?? "").toLowerCase();
  if (["operational", "none", "ok", "up", "normal", "resolved"].includes(s)) return "operational";
  if (["degraded", "minor", "partial", "performance", "warning"].includes(s)) return "degraded";
  if (["outage", "major", "critical", "down", "major_outage", "error"].includes(s)) return "outage";
  if (["maintenance", "under_maintenance", "scheduled"].includes(s)) return "maintenance";
  return "unknown";
}

function textValue(obj: any, keys: string[]): string {
  for (const key of keys) {
    const v = key.split(".").reduce((acc: any, part) => (acc == null ? acc : acc[part]), obj);
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

export function parseStatusResponse(source: StatusSource, json: any, now: Date): ServiceStatus {
  const base = { id: source.id, name: source.name, providerId: source.providerId, url: source.pageUrl };
  try {
    if (source.kind === "statuspage") {
      const indicator = json?.status?.indicator;
      const description = textValue(json, ["status.description", "page.name"]) || (indicator === "none" ? "All Systems Operational" : "状态已更新");
      const level = indicator === "maintenance" ? "maintenance" : normalizeStatusLevel(indicator);
      const incident = level === "operational" ? undefined : description;
      return { ...base, level, description, incident, updatedAt: textValue(json, ["page.updated_at"]) || now.toISOString() };
    }
    if (source.kind === "flashduty") {
      const page = json?.data?.page ?? json?.page ?? json?.data ?? json;
      const changes: any[] = Array.isArray(page?.active_changes) ? page.active_changes : Array.isArray(page?.incidents) ? page.incidents : [];
      const components: any[] = Array.isArray(page?.components) ? page.components : [];
      const badComponents = components.filter((c) => {
        const st = normalizeStatusLevel(c?.status ?? c?.state);
        return st === "degraded" || st === "outage" || st === "maintenance";
      });
      let level: ServiceStatusLevel = "operational";
      if (changes.length > 0) {
        level = "degraded";
        for (const c of changes) {
          const l = normalizeStatusLevel(c?.impact ?? c?.severity ?? c?.status);
          if (l === "outage" || l === "maintenance") { level = l; break; }
        }
      } else if (badComponents.length > 0) {
        level = badComponents.some((c) => normalizeStatusLevel(c?.status ?? c?.state) === "outage") ? "outage" : "degraded";
      }
      const incident = changes.length > 0 ? textValue(changes[0], ["title", "name", "summary", "description"]) || "有进行中的事件" : badComponents.length > 0 ? textValue(badComponents[0], ["name", "title"]) : undefined;
      const description = level === "operational" ? "全部系统运行正常" : incident || (level === "outage" ? "服务中断" : level === "maintenance" ? "维护中" : "部分服务降级");
      return { ...base, level, description, incident, updatedAt: textValue(page, ["updated_at", "updatedAt"]) || now.toISOString() };
    }
    if (source.kind === "custom") {
      const level = normalizeStatusLevel(json?.level ?? json?.status ?? json?.indicator);
      const description = textValue(json, ["description", "message", "status.description"]) || statusLevelLabel(level);
      return { ...base, level, description, incident: level === "operational" ? undefined : textValue(json, ["incident", "title"]) || description, updatedAt: textValue(json, ["updatedAt", "updated_at"]) || now.toISOString() };
    }
    return { ...base, level: "unknown", description: source.description ?? "暂无公开状态接口" };
  } catch {
    return { ...base, level: "unknown", description: "状态解析失败" };
  }
}

export async function refreshServiceStatuses(opts: { fetchImpl?: typeof fetch; now?: Date; sources?: StatusSource[]; timeoutMs?: number } = {}): Promise<StatusReport> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const sources = opts.sources ?? STATUS_SOURCES;
  const services = await Promise.all(sources.map(async (source): Promise<ServiceStatus> => {
    const base = { id: source.id, name: source.name, providerId: source.providerId, url: source.pageUrl };
    if (source.kind === "unknown") return { ...base, level: "unknown", description: source.description ?? "暂无公开状态接口" };
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
      try {
        const res = await fetchImpl(source.url, { headers: { Accept: "application/json" }, signal: ctrl.signal });
        if (!res.ok) return { ...base, level: "unknown", description: `状态接口返回 HTTP ${res.status}` };
        const text = await res.text();
        let json: any;
        try { json = JSON.parse(text); } catch { return { ...base, level: "unknown", description: "状态接口返回非 JSON" }; }
        return parseStatusResponse(source, json, now);
      } finally { clearTimeout(timer); }
    } catch (err) {
      return { ...base, level: "unknown", description: "暂时无法获取状态", incident: err instanceof Error ? err.message : undefined };
    }
  }));
  return { fetchedAt: now.toISOString(), services };
}

export function pluginStatusToSources(list: PluginStatusSource[]): StatusSource[] {
  return list.map((s) => ({
    id: s.id.startsWith("plugin:") ? s.id : `plugin:${s.id}`,
    name: s.name,
    providerId: s.providerId,
    url: s.url,
    pageUrl: s.url,
    kind: s.kind === "custom" ? "custom" : s.kind,
    description: s.description,
  }));
}

export function serviceStatusLevelClass(level: ServiceStatusLevel): string {
  return `status-${level}`;
}
