import type { PluginStatusSource, ServiceRecentIncident, ServiceStatus, ServiceStatusLevel, StatusReport } from "./types";

export interface StatusSource {
  id: string;
  name: string;
  providerId?: string;
  url: string;
  pageUrl: string;
  kind: "statuspage" | "flashduty" | "openrouter" | "aliyun" | "unknown" | "custom";
  description?: string;
}

/** 可用的公开状态源；国内平台优先展示。不可用（SPA / 无公开接口）的平台不在此列表中。 */
export const STATUS_SOURCES: StatusSource[] = [
  { id: "deepseek", name: "DeepSeek", providerId: "deepseek", url: "https://status.deepseek.com/api/status-page/6410630422455/summary/active", pageUrl: "https://status.deepseek.com", kind: "flashduty" },
  { id: "qwen", name: "通义千问（阿里云）", providerId: "qwen", url: "https://status.aliyun.com/api/status/listEventInProgress", pageUrl: "https://status.aliyun.com", kind: "aliyun", description: "来源：阿里云健康看板（进行中的事件）" },
  { id: "moonshot", name: "Kimi（Moonshot）", providerId: "moonshot", url: "https://status.moonshot.cn/api/v2/status.json", pageUrl: "https://status.moonshot.cn", kind: "statuspage" },
  { id: "minimax", name: "MiniMax", providerId: "minimax", url: "https://status.minimaxi.com/api/v2/status.json", pageUrl: "https://status.minimaxi.com", kind: "statuspage" },
  { id: "openai", name: "OpenAI / ChatGPT", providerId: "openai-api", url: "https://status.openai.com/api/v2/status.json", pageUrl: "https://status.openai.com", kind: "statuspage" },
  { id: "anthropic", name: "Anthropic / Claude", providerId: "anthropic-api", url: "https://status.anthropic.com/api/v2/status.json", pageUrl: "https://status.anthropic.com", kind: "statuspage" },
  { id: "github", name: "GitHub / Copilot", providerId: "copilot", url: "https://www.githubstatus.com/api/v2/status.json", pageUrl: "https://www.githubstatus.com", kind: "statuspage" },
  { id: "openrouter", name: "OpenRouter", providerId: "openrouter", url: "https://status.openrouter.ai/config.json", pageUrl: "https://status.openrouter.ai", kind: "openrouter" },
  { id: "cohere", name: "Cohere", url: "https://status.cohere.com/api/v2/status.json", pageUrl: "https://status.cohere.com", kind: "statuspage" },
];

const LEVEL_ORDER: ServiceStatusLevel[] = ["outage", "degraded", "maintenance", "unknown", "operational"];

export function worstStatusLevel(services: ServiceStatus[]): ServiceStatusLevel {
  for (const level of LEVEL_ORDER) if (services.some((s) => s.level === level)) return level;
  return "operational";
}

export function worseLevel(a: ServiceStatusLevel, b: ServiceStatusLevel): ServiceStatusLevel {
  return LEVEL_ORDER.indexOf(a) <= LEVEL_ORDER.indexOf(b) ? a : b;
}

export function statusLevelLabel(level: ServiceStatusLevel): string {
  switch (level) {
    case "operational": return "正常";
    case "degraded": return "部分降级";
    case "outage": return "服务中断";
    case "maintenance": return "维护中";
    default: return "获取失败";
  }
}

/** 事件状态的中英文展示，例如「已解决 (resolved)」。 */
export function incidentStatusLabel(status: string | undefined): string {
  const raw = String(status ?? "").trim();
  const key = raw.toLowerCase().replace(/[\s-]+/g, "_");
  if (!key) return "未知";
  const labels: Record<string, string> = {
    resolved: "已解决",
    completed: "已完成",
    closed: "已关闭",
    investigating: "调查中",
    identified: "已定位",
    monitoring: "监测中",
    postmortem: "复盘中",
    in_progress: "进行中",
    ongoing: "进行中",
    active: "进行中",
    scheduled: "已计划",
    update: "更新中",
    updates_scheduled: "已安排更新",
    update_scheduled: "已安排更新",
    degraded_performance: "性能下降",
    partial_outage: "部分中断",
    major_outage: "严重中断",
    maintenance: "维护中",
    open: "处理中",
  };
  const zh = labels[key];
  return zh ? `${zh} (${raw})` : raw;
}

export function normalizeStatusLevel(raw: unknown): ServiceStatusLevel {
  const s = String(raw ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!s) return "unknown";
  if (["operational", "none", "ok", "up", "normal", "resolved", "available", "online"].includes(s)) return "operational";
  if (["degraded", "degraded_performance", "minor", "minor_outage", "partial", "partial_outage", "performance", "warning", "warn", "investigating", "identified", "monitoring"].includes(s)) return "degraded";
  if (["outage", "major", "major_outage", "full_outage", "critical", "down", "error", "failed", "fail", "unavailable", "offline"].includes(s)) return "outage";
  if (["maintenance", "under_maintenance", "scheduled", "in_progress", "scheduled_maintenance", "maintenance_in_progress"].includes(s)) return "maintenance";
  return "unknown";
}

function isBad(level: ServiceStatusLevel): boolean {
  return level === "degraded" || level === "outage" || level === "maintenance";
}

function textValue(obj: any, keys: string[]): string {
  for (const key of keys) {
    const v = key.split(".").reduce((acc: any, part) => (acc == null ? acc : acc[part]), obj);
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function flattenComponents(list: any, out: any[] = []): any[] {
  if (!Array.isArray(list)) return out;
  for (const c of list) {
    if (!c || typeof c !== "object") continue;
    if (Array.isArray(c.components)) flattenComponents(c.components, out);
    if (c.status !== undefined || c.type === "Component") out.push(c);
  }
  return out;
}

function parseStatuspage(source: StatusSource, base: any, json: any, now: Date): ServiceStatus {
  const indicator = json?.status?.indicator;
  const level = normalizeStatusLevel(indicator);
  const rawDesc = textValue(json, ["status.description", "page.name"]);
  const description = level === "operational" ? (rawDesc || "所有系统运行正常") : (rawDesc || statusLevelLabel(level));
  return { ...base, level, description, incident: level === "operational" ? undefined : rawDesc || description, updatedAt: textValue(json, ["page.updated_at"]) || now.toISOString() };
}

function parseFlashduty(source: StatusSource, base: any, json: any, now: Date): ServiceStatus {
  const data = json?.data ?? json;
  const page = data?.page ?? data;
  const changes: any[] = Array.isArray(data?.active_changes)
    ? data.active_changes
    : Array.isArray(page?.active_changes)
      ? page.active_changes
      : Array.isArray(data?.incidents)
        ? data.incidents
        : Array.isArray(page?.incidents)
          ? page.incidents
          : [];
  const components: any[] = Array.isArray(page?.components) ? page.components : [];
  let level: ServiceStatusLevel = "operational";
  let title = "";
  let updatedAt = textValue(page, ["updated_at", "updatedAt"]);
  for (const c of changes) {
    const nested = [...(Array.isArray(c?.components) ? c.components : []), ...(Array.isArray(c?.affected_components) ? c.affected_components : [])];
    let l = normalizeStatusLevel(c?.impact ?? c?.severity ?? c?.level ?? c?.status ?? c?.state);
    if (l === "operational") {
      const type = String(c?.change_type ?? c?.type ?? "").toLowerCase();
      if (type.includes("maintenance")) l = "maintenance";
    }
    for (const nc of nested) {
      const nl = normalizeStatusLevel(nc?.status ?? nc?.state ?? nc?.impact);
      if (isBad(nl)) l = worseLevel(l, nl);
    }
    if (l === "operational") l = "degraded";
    if (isBad(l)) {
      level = worseLevel(level, l);
      if (!title) title = textValue(c, ["title", "name", "summary", "description", "change_name"]) || "有进行中的事件";
    }
    if (!updatedAt) updatedAt = textValue(c, ["updated_at", "updatedAt", "started_at", "created_at"]);
  }
  for (const c of components) {
    const cl = normalizeStatusLevel(c?.status ?? c?.state);
    if (isBad(cl)) {
      level = worseLevel(level, cl);
      if (!title) title = textValue(c, ["name", "title"]) || "部分组件异常";
    }
  }
  const description = level === "operational" ? "全部系统运行正常" : (title || statusLevelLabel(level));
  return { ...base, level, description, incident: level === "operational" ? undefined : title || description, updatedAt: updatedAt || now.toISOString() };
}

function parseOpenRouter(source: StatusSource, base: any, json: any, now: Date): ServiceStatus {
  const components = flattenComponents(json?.components);
  let level: ServiceStatusLevel = "operational";
  let title = "";
  let updatedAt = "";
  const bad = components.filter((c) => isBad(normalizeStatusLevel(c?.status)));
  for (const c of bad) {
    level = worseLevel(level, normalizeStatusLevel(c?.status));
    if (!title) title = textValue(c, ["name"]) || "部分组件异常";
  }
  const incidents: any[] = Array.isArray(json?.incidents) ? json.incidents : [];
  const activeIncidents = incidents.filter((i) => i && i.resolved !== true && String(i.currentStatus ?? i.status ?? "").toLowerCase() !== "resolved" && !i.resolvedDate);
  for (const inc of activeIncidents) {
    let l: ServiceStatusLevel = "degraded";
    const affected = Array.isArray(inc?.componentsAffected) ? inc.componentsAffected : [];
    for (const c of affected) {
      const cl = normalizeStatusLevel(c?.status);
      if (isBad(cl)) l = worseLevel(l, cl);
    }
    const timeline = Array.isArray(inc?.timeline) ? inc.timeline : [];
    const latest = timeline[0];
    const incTitle = textValue(inc, ["title", "name"]) || textValue(latest, ["description", "title"]) || "有进行中的事件";
    level = worseLevel(level, l);
    if (!title) title = incTitle;
    if (!updatedAt) updatedAt = textValue(inc, ["lastModifiedAt", "createdAt", "publishedDate"]) || textValue(latest, ["createdAt", "startedAt"]);
  }
  const maints: any[] = Array.isArray(json?.maintenances) ? json.maintenances : [];
  for (const m of maints) {
    const st = String(m?.currentStatus ?? m?.status ?? "").toLowerCase();
    if (["in_progress", "ongoing", "scheduled", "active"].includes(st) && !m?.resolved) {
      level = worseLevel(level, "maintenance");
      if (!title) title = textValue(m, ["title", "name", "inProgressDescription", "scheduledDescription"]) || "计划维护中";
    }
  }
  const description = level === "operational" ? "所有组件运行正常" : title || statusLevelLabel(level);
  const service: ServiceStatus = { ...base, level, description, incident: level === "operational" ? undefined : title || description, updatedAt: updatedAt || now.toISOString() };
  const recent = parseStatusHistory(source, json);
  if (recent) service.recentIncident = recent;
  return service;
}

function parseAliyun(source: StatusSource, base: any, json: any, now: Date): ServiceStatus {
  const data = json?.data ?? json;
  const events: any[] = Array.isArray(data) ? data : Array.isArray(data?.events) ? data.events : Array.isArray(data?.list) ? data.list : [];
  if (events.length === 0) {
    return { ...base, level: "operational", description: "阿里云健康看板暂无进行中事件", updatedAt: now.toISOString() };
  }
  let level: ServiceStatusLevel = "degraded";
  let title = "";
  for (const e of events) {
    const l = normalizeStatusLevel(e?.level ?? e?.severity ?? e?.eventLevel ?? e?.status ?? e?.impact);
    if (isBad(l)) level = worseLevel(level, l);
    if (!title) title = textValue(e, ["title", "eventTitle", "name", "description", "productName"]) || "阿里云进行中事件";
  }
  return { ...base, level, description: `阿里云健康看板：${title}`, incident: title, updatedAt: now.toISOString() };
}

export function parseStatusResponse(source: StatusSource, json: any, now: Date): ServiceStatus {
  const base = { id: source.id, name: source.name, providerId: source.providerId, url: source.pageUrl };
  try {
    if (source.kind === "statuspage") return parseStatuspage(source, base, json, now);
    if (source.kind === "flashduty") return parseFlashduty(source, base, json, now);
    if (source.kind === "openrouter") return parseOpenRouter(source, base, json, now);
    if (source.kind === "aliyun") return parseAliyun(source, base, json, now);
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
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 10000);
        try {
          let res: Response;
          try {
            res = await fetchImpl(source.url, { headers: { Accept: "application/json", "Cache-Control": "no-cache" }, signal: ctrl.signal });
          } catch (directErr) {
            const proxyBase = localStatusProxyBase();
            if (!proxyBase) throw directErr;
            res = await fetchImpl(proxyBase + encodeURIComponent(source.url), { headers: { Accept: "application/json" }, signal: ctrl.signal });
          }
          if (!res.ok) return { ...base, level: "unknown", description: `获取失败（HTTP ${res.status}）` };
          const text = await res.text();
          let json: any;
          try { json = JSON.parse(text); } catch { return { ...base, level: "unknown", description: "获取失败（返回内容无法解析）" }; }
          const service = parseStatusResponse(source, json, now);
          try {
            if (source.kind === "openrouter") {
              const recent = parseStatusHistory(source, json);
              if (recent) service.recentIncident = recent;
            } else {
              const historyUrl = statusHistoryUrl(source, now);
              if (historyUrl) {
                let hres: Response;
                try {
                  hres = await fetchImpl(historyUrl, { headers: { Accept: "application/json", "Cache-Control": "no-cache" }, signal: ctrl.signal });
                } catch (directErr) {
                  const proxyBase = localStatusProxyBase();
                  if (!proxyBase) throw directErr;
                  hres = await fetchImpl(proxyBase + encodeURIComponent(historyUrl), { headers: { Accept: "application/json" }, signal: ctrl.signal });
                }
                if (hres.ok) {
                  const historyJson = JSON.parse(await hres.text());
                  const recent = parseStatusHistory(source, historyJson);
                  if (recent) service.recentIncident = recent;
                }
              }
            }
          } catch { /* 最近事件获取失败不影响当前状态 */ }
          return service;
        } finally { clearTimeout(timer); }
      } catch (err) {
        lastErr = err;
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
    const raw = lastErr instanceof Error ? lastErr.message : String(lastErr ?? "");
    const incident = /abort|timeout/i.test(raw) ? "请求超时" : /failed to fetch|networkerror|load failed|network request failed/i.test(raw) ? "网络或跨域限制导致请求失败" : raw || undefined;
    return { ...base, level: "unknown", description: "获取失败", incident };
  }));
  return { fetchedAt: now.toISOString(), services };
}

/** 最近事件查询地址：statuspage 的 incidents.json；flashduty 的 change/list（近 90 天）。 */
export function statusHistoryUrl(source: StatusSource, now: Date): string | null {
  try {
    if (source.kind === "statuspage") {
      return new URL("/api/v2/incidents.json", source.url).toString();
    }
    if (source.kind === "flashduty") {
      const base = source.url.replace(/\/summary\/active(?:\?.*)?$/, "");
      if (base === source.url) return null;
      const end = Math.floor(now.getTime() / 1000);
      const start = end - 90 * 24 * 3600;
      return `${base}/change/list?start_at_seconds=${start}&end_at_seconds=${end}`;
    }
    if (source.kind === "aliyun") {
      return new URL("/api/status/listHistoryEvent", source.url).toString();
    }
  } catch { /* ignore bad url */ }
  return null;
}

function isoFromSeconds(value: unknown): string | undefined {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return new Date(n * 1000).toISOString();
}

function timeValue(value: string | undefined): number {
  if (!value) return 0;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : 0;
}

/** 从历史接口响应里提取最近一条事件（标题、状态、说明、时间）。 */
export function parseStatusHistory(source: StatusSource, json: any): ServiceRecentIncident | undefined {
  try {
    if (source.kind === "statuspage") {
      const list: any[] = Array.isArray(json?.incidents) ? json.incidents.filter((x: any) => x && typeof x === "object") : [];
      if (!list.length) return undefined;
      const sorted = [...list].sort((a, b) => timeValue(b.updated_at || b.created_at) - timeValue(a.updated_at || a.created_at));
      const inc = sorted[0];
      const updates: any[] = Array.isArray(inc.incident_updates) ? inc.incident_updates : [];
      const firstUpdate = updates[0];
      return {
        title: textValue(inc, ["name", "title"]) || "状态事件",
        status: textValue(inc, ["status"]) || "resolved",
        description: textValue(firstUpdate, ["body", "description"]) || undefined,
        updatedAt: textValue(inc, ["updated_at", "resolved_at", "created_at"]) || undefined,
        createdAt: textValue(inc, ["created_at"]) || undefined,
      };
    }
    if (source.kind === "flashduty") {
      const data = json?.data ?? json;
      const items: any[] = Array.isArray(data?.items) ? data.items : Array.isArray(json?.items) ? json.items : [];
      const list = items.filter((x: any) => x && typeof x === "object");
      if (!list.length) return undefined;
      const sorted = [...list].sort((a, b) => Number(b.close_at_seconds || b.start_at_seconds || 0) - Number(a.close_at_seconds || a.start_at_seconds || 0));
      const inc = sorted[0];
      const updates: any[] = Array.isArray(inc.updates) ? inc.updates : [];
      const latestUpdate = updates[0];
      return {
        title: textValue(inc, ["title", "name", "change_name"]) || "状态事件",
        status: textValue(inc, ["status", "state"]) || "resolved",
        description: textValue(inc, ["description"]) || textValue(latestUpdate, ["description"]) || undefined,
        updatedAt: isoFromSeconds(inc.close_at_seconds) || isoFromSeconds(inc.start_at_seconds) || undefined,
        createdAt: isoFromSeconds(inc.start_at_seconds) || undefined,
      };
    }
    if (source.kind === "openrouter") {
      const list: any[] = Array.isArray(json?.incidents) ? json.incidents.filter((x: any) => x && typeof x === "object") : [];
      if (!list.length) return undefined;
      const sorted = [...list].sort((a, b) => timeValue(b.lastModifiedAt || b.publishedDate || b.resolvedDate) - timeValue(a.lastModifiedAt || a.publishedDate || a.resolvedDate));
      const inc = sorted[0];
      const timeline: any[] = Array.isArray(inc.timeline) ? inc.timeline : [];
      const latestUpdate = timeline[0];
      const status = textValue(inc, ["currentStatus", "status"]) || (inc.resolved === true ? "resolved" : (inc.resolvedDate ? "resolved" : "investigating"));
      return {
        title: textValue(inc, ["title", "name"]) || textValue(latestUpdate, ["title", "description"]) || textValue(inc, ["description"]) || "状态事件",
        status,
        description: textValue(latestUpdate, ["description"]) || textValue(inc, ["description"]) || undefined,
        updatedAt: textValue(inc, ["lastModifiedAt", "resolvedDate", "publishedDate"]) || undefined,
        createdAt: textValue(inc, ["publishedDate", "createdAt"]) || undefined,
      };
    }
    if (source.kind === "aliyun") {
      const data = json?.data ?? json;
      const list: any[] = Array.isArray(data) ? data.filter((x: any) => x && typeof x === "object") : [];
      if (!list.length) return undefined;
      const msTime = (v: unknown): number => {
        const n = Number(v);
        if (!Number.isFinite(n) || n <= 0) return 0;
        return n > 1e12 ? n : n * 1000;
      };
      const sorted = [...list].sort((a, b) => msTime(b.lastUpdateTime || b.endTime || b.startTime) - msTime(a.lastUpdateTime || a.endTime || a.startTime));
      const ev = sorted[0];
      const startMs = msTime(ev.startTime);
      const endMs = msTime(ev.endTime);
      return {
        title: textValue(ev, ["title", "name"]) || "状态事件",
        status: endMs ? "resolved" : "investigating",
        description: textValue(ev, ["description", "content"]) || undefined,
        updatedAt: (msTime(ev.lastUpdateTime || ev.endTime || ev.startTime) ? new Date(msTime(ev.lastUpdateTime || ev.endTime || ev.startTime)).toISOString() : undefined),
        createdAt: startMs ? new Date(startMs).toISOString() : undefined,
      };
    }
  } catch { /* ignore */ }
  return undefined;
}

/** 浏览器预览/开发服务器没有跨域权限时，改走同源的本地状态代理；桌面端与 Android 原生端不会用到。 */
function localStatusProxyBase(): string | null {
  const w = globalThis as any;
  if (w.Capacitor?.isNativePlatform?.()) return null;
  const loc = w.location;
  if (!loc || (loc.protocol !== "http:" && loc.protocol !== "https:")) return null;
  if (loc.hostname !== "localhost" && loc.hostname !== "127.0.0.1" && loc.hostname !== "::1") return null;
  return "/api/status-proxy?url=";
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
