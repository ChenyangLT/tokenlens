import type { RadarAnnouncement, RadarData, ResetEvent } from "./types";

/**
 * v2: Tibo (@thsottiaux) / Codex 重置雷达。
 * 数据来自公开镜像 codex-reset.com 的 /api/forecast 与 /api/feed（它监测 Tibo 的公开推文
 * 与官方信号，给出全球重置 / banked credits 的概率与事件）。本模块只做只读解析，
 * 严格校验字段，不依赖任何账号信息。解析规则移植自 dsh-cost-meter (MIT)。
 */
export const RADAR_FORECAST_URL = "https://codex-reset.com/api/forecast";
export const RADAR_FEED_URL = "https://codex-reset.com/api/feed";
export const TIBO_X_URL = "https://x.com/thsottiaux";

const MINUTE = 60_000;
const RECENT = 120 * MINUTE;
const FORECAST_TTL = 30 * MINUTE;
const CLOCK_SKEW = 2 * MINUTE;

type R = Record<string, unknown>;
const obj = (v: unknown): R | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as R) : null);

function timestamp(value: unknown): number {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19) ? ms : NaN;
}
const percent = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
const pair = (p24: unknown, p48: unknown) => (percent(p24) && percent(p48) && p24 <= p48 ? { p24, p48 } : null);
const active = (row: R | null) => !!row && (row.active === undefined || row.active === true) && !row.withdrawn && !row.corrected;
const target = (row: R | null): number => {
  const w = obj(row?.window);
  return w?.target_kind === "deadline" ? timestamp(w.target_at) : NaN;
};
const commitment = (row: R | null) => {
  if (!active(row) || row!.kind !== "signal" || row!.signal_type !== "dated_commitment") return false;
  const score = obj(row!.score);
  if (score?.band != null && score.band !== "dated_commitment") return false;
  return row!.signal_tier !== "tease";
};

function announcementOf(raw: R, outlook: R | null, now: number, updatedAt: number): RadarAnnouncement | null {
  const alert = obj(raw.latest_alert), signal = obj(raw.official_signal), display = obj(outlook?.display_signal);
  const deadline = target(alert), at = timestamp(signal?.at);
  if (raw.mode !== "announced" || alert?.kind !== "watch" || alert.state !== "active" || alert.corrected !== false
    || !active(alert) || !commitment(signal) || typeof alert.id !== "string" || !alert.id.trim()
    || signal?.tweet_id !== alert.id || !(at <= Math.min(now, updatedAt)) || timestamp(alert.source_at) !== at
    || !(deadline > now) || target(signal) !== deadline) return null;
  if (display != null) {
    const dScore = obj(display.score);
    if (!commitment(display) || display.tweet_id !== alert.id || timestamp(display.at) !== at || target(display) !== deadline
      || outlook?.mode !== "announced" || (signal?.reset_type && display.reset_type !== signal.reset_type)) return null;
    void dScore;
  }
  const type = display?.reset_type ?? signal?.reset_type;
  const kind = type === "global" || type === "banked" ? type : "unknown";
  const signalScore = obj(signal?.score);
  const displayScore = obj(display?.score);
  const score = percent(alert.score) && alert.score === signalScore?.value
    && (display == null || displayScore?.value === alert.score) ? alert.score : null;
  const rawScore = obj(raw.signal_score);
  const strong = kind !== "unknown" && score !== null && score >= 85 && (rawScore == null || rawScore.value === score);
  return { kind, at, deadline, score, strong };
}

function recentEvents(raw: R, outlook: R | null, now: number, updatedAt: number): ResetEvent[] {
  const events: ResetEvent[] = [];
  const limit = Math.min(now, updatedAt);
  const recent = (at: number) => at > now - RECENT && at <= limit;
  const lastReset = timestamp(raw.last_reset_at);
  const last = obj(outlook?.last_opportunity);
  const at = timestamp(last?.at), known = timestamp(last?.known_at);
  const types = Array.isArray(last?.types) ? (last!.types as unknown[]) : [];
  const valid = recent(at) && known >= at && known <= limit && Array.isArray(last?.types) && active(last) && last?.confirmed !== false;
  if (recent(lastReset)) events.push({ kind: "global", at: lastReset });
  else if (valid && types.includes("global") && last?.evidence === "accepted_global") events.push({ kind: "global", at });
  if (valid && types.includes("banked") && (last?.banked_state == null || last?.banked_state === "available")) {
    const historical = Array.isArray(outlook?.history_times_utc) && (outlook!.history_times_utc as unknown[]).some((t) => timestamp(t) === at);
    const observed = last?.evidence === "observed_banked" || last?.evidence === "banked_observed";
    const completed = (historical || last?.banked_state === "available") && (last?.evidence == null || last?.evidence === "accepted_banked");
    if (observed || completed) events.push({ kind: "banked", at });
  }
  return events;
}

export interface ParsedForecast {
  updatedAt: number;
  expiresAt: number;
  probability: { p24: number; p48: number; combined: boolean } | null;
  global: { p24: number; p48: number } | null;
  announcement: RadarAnnouncement | null;
  events: ResetEvent[];
}

export function parseForecast(rawInput: unknown, now = Date.now()): ParsedForecast | null {
  const raw = obj(rawInput);
  if (!raw) return null;
  const updatedAt = timestamp(raw.updated_at);
  const expiresAt = updatedAt + FORECAST_TTL;
  if (!(updatedAt <= now + CLOCK_SKEW && expiresAt > now)) return null;
  const candidate = obj(raw.reset_outlook);
  const outlook = candidate?.scope === "global_or_new_banked"
    && (candidate.updated_at == null || timestamp(candidate.updated_at) === updatedAt) ? candidate : null;
  const model = obj(outlook?.probabilities);
  const combined = pair(model?.model_24h, model?.model_48h);
  const rawProb = obj(raw.probabilities);
  const global = pair(rawProb?.rounded_24h, rawProb?.rounded_48h);
  const probability = combined || global ? { ...(combined ?? global)!, combined: !!combined } : null;
  const events = recentEvents(raw, outlook, now, updatedAt);
  const announcement = announcementOf(raw, outlook, now, updatedAt);
  if (!announcement && !probability && !events.length) return null;
  return { updatedAt, expiresAt, probability, global: combined ? global : null, announcement, events };
}

export interface ParsedFeed {
  checked: number;
  expiresAt: number;
  events: ResetEvent[];
}

export function parseResetFeed(rawInput: unknown, now = Date.now()): ParsedFeed | null {
  const raw = obj(rawInput);
  if (!raw) return null;
  const checked = timestamp(raw.fetched_at);
  if (raw.stale !== false || !Array.isArray(raw.events) || !(checked <= now + CLOCK_SKEW && checked > now - 30 * MINUTE)) return null;
  const events: { global?: ResetEvent; banked?: ResetEvent } = {};
  for (const item of raw.events as unknown[]) {
    const row = obj(item);
    if (!row) continue;
    const at = timestamp(row.announced_at);
    if (!(at <= Math.min(now, checked) && at > now - RECENT) || row.preview !== false || !active(row) || row.confirmed === false) continue;
    if (row.group === "reset" && row.announcement_state === "announced" && row.scope === "global" && row.observation_result === "reset_observed") {
      if (!((events.global?.at ?? 0) >= at)) events.global = { kind: "global", at };
    } else if (row.group === "credits" && row.reset_kind === "banked") {
      const announced = row.source === "live" && ["announced", "arriving"].includes(String(row.banked_state)) && ["medium", "high"].includes(String(row.confidence));
      const observed = row.source === "observed" && row.banked_state === "available" && row.confidence === "high";
      const previous = events.banked;
      if ((announced || observed) && (!previous || at > previous.at || (at === previous.at && observed && previous.announced))) {
        events.banked = { kind: "banked", at, ...(announced ? { announced: true } : {}) };
      }
    }
  }
  return { checked, expiresAt: checked + FORECAST_TTL, events: Object.values(events).filter(Boolean) as ResetEvent[] };
}

function mergeFeed(forecast: ParsedForecast, feed: ParsedFeed, now: number): RadarData {
  const map = new Map<string, ResetEvent>(forecast.events.map((e) => [e.kind, e]));
  let expiresAt = forecast.expiresAt;
  for (const row of feed.events) {
    if (row.at > now - RECENT && row.at > (map.get(row.kind)?.at ?? 0)) {
      map.set(row.kind, row);
      expiresAt = Math.min(expiresAt, feed.expiresAt);
    }
  }
  const signal = forecast.announcement;
  const last = signal ? map.get(signal.kind) : undefined;
  const done = !!signal && !!last && !last.announced && last.at >= signal.at;
  return {
    fetchedAt: new Date(now).toISOString(),
    source: "codex-reset.com（公开镜像）",
    updatedAt: forecast.updatedAt,
    expiresAt,
    probability: forecast.probability ?? undefined,
    global: forecast.global ?? undefined,
    announcement: done ? null : forecast.announcement,
    events: [...map.values()].filter((e) => e.at > now - RECENT),
    feedCheckedAt: feed.checked,
    xUrl: TIBO_X_URL,
  };
}

async function fetchJson(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "TokenLens/2.0" }, signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** 拉取预测 + 事件流，任何一个失败都用另一个兜底；两个都失败返回带 error 的数据。 */
export async function fetchRadar(options: { fetchImpl?: typeof fetch; now?: number; timeoutMs?: number } = {}): Promise<RadarData> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const now = options.now ?? Date.now();
  const timeoutMs = options.timeoutMs ?? 12_000;
  const [fRes, feedRes] = await Promise.allSettled([
    fetchJson(RADAR_FORECAST_URL, fetchImpl, timeoutMs),
    fetchJson(RADAR_FEED_URL, fetchImpl, timeoutMs),
  ]);
  const forecast = fRes.status === "fulfilled" ? parseForecast(fRes.value, now) : null;
  const feed = feedRes.status === "fulfilled" ? parseResetFeed(feedRes.value, now) : null;
  if (forecast) {
    return feed ? mergeFeed(forecast, feed, now) : {
      fetchedAt: new Date(now).toISOString(), source: "codex-reset.com（公开镜像）", updatedAt: forecast.updatedAt,
      expiresAt: forecast.expiresAt, probability: forecast.probability ?? undefined, global: forecast.global ?? undefined,
      announcement: forecast.announcement, events: forecast.events, xUrl: TIBO_X_URL,
    };
  }
  if (feed) {
    return {
      fetchedAt: new Date(now).toISOString(), source: "codex-reset.com（公开镜像）", updatedAt: feed.checked,
      expiresAt: feed.expiresAt, announcement: null, events: feed.events, feedCheckedAt: feed.checked, xUrl: TIBO_X_URL,
    };
  }
  const reasons = [fRes, feedRes].map((r) => (r.status === "rejected" ? (r.reason as Error)?.message ?? "失败" : "数据过期或无有效信号"));
  return {
    fetchedAt: new Date(now).toISOString(), source: "codex-reset.com（公开镜像）", events: [], xUrl: TIBO_X_URL,
    error: "雷达数据暂不可用（" + reasons.join(" / ") + "）",
  };
}
