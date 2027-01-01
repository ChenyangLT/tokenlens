import type {
  ConnectionRecord,
  Currency,
  DeviceFlowPollResult,
  DeviceFlowStart,
  Money,
  QuotaWindow,
  TokenPlanAddon,
  TokenPlanDailyPoint,
  TokenPlanDetail,
  TokenPlanModel,
  UsageSnapshot,
} from "../types";
import {
  ProviderError,
  authHeaders,
  clampPct,
  describeHttpError,
  httpRequest,
  num,
  pickNum,
  toIso,
} from "../http";
import { getProvider } from "./definitions";
import { ALIYUN_BALANCE_ENDPOINT, QWEN_TOKEN_ENDPOINT, QWEN_USAGE_ENDPOINT, QWEN_USAGE_FORM, signAliyunRequest } from "../aliyun";
import { VOLCENGINE_ARK_REGION, signVolcengineRequest } from "../volcengine";

export interface CliResult {
  ok: boolean;
  stdout: string;
  stderr?: string;
  code?: number;
}

/** Runs a local CLI binary (injected by the desktop host). */
export type CliRunner = (command: string, args: string[], opts?: { timeoutMs?: number }) => Promise<CliResult>;

export interface AdapterContext {
  fetchImpl?: typeof fetch;
  now?: Date;
  timeoutMs?: number;
  execCli?: CliRunner;
}

type Fetch = typeof fetch;
const timeout = (ctx: AdapterContext) => ctx.timeoutMs ?? 20000;
const nowIso = (ctx: AdapterContext) => (ctx.now ?? new Date()).toISOString();

function requireSecret(record: ConnectionRecord): string {
  const secret = record.secret?.trim();
  if (!secret) throw new ProviderError("config", "缺少访问凭证，请重新连接并填写密钥。");
  return secret;
}

function baseSnapshot(ctx: AdapterContext, sourceLabel: string, partial: Partial<UsageSnapshot> = {}): UsageSnapshot {
  return {
    fetchedAt: nowIso(ctx),
    status: "ok",
    sourceLabel,
    confidence: "live",
    ...partial,
  };
}

function manualSnapshot(record: ConnectionRecord, ctx: AdapterContext): UsageSnapshot {
  const mp = record.manualPlan;
  const provider = getProvider(record.providerId);
  if (!mp || !mp.name) throw new ProviderError("config", "还没有选择订阅套餐。");
  return baseSnapshot(ctx, "手动记账", {
    confidence: "manual",
    plan: {
      id: mp.planId,
      name: mp.name,
      price: mp.price,
      currency: mp.currency ?? "CNY",
      cycle: mp.cycle ?? "monthly",
      renewAt: mp.renewAt,
      source: "manual",
      note: mp.note,
    },
    notes: [`由你手动记录的${provider.name}订阅，不会自动向服务商查询。`],
  });
}

async function deepseek(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const res = await httpRequest("https://api.deepseek.com/user/balance", { headers: authHeaders(key), timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "DeepSeek");
  const infos: any[] = Array.isArray(res.data?.balance_infos) ? res.data.balance_infos : [];
  if (!infos.length) throw new ProviderError("parse", "DeepSeek 未返回余额信息。");
  const info = infos.find((i) => i.currency === "CNY") ?? infos[0];
  const total = num(info.total_balance) ?? 0;
  const granted = num(info.granted_balance) ?? 0;
  const toppedUp = num(info.topped_up_balance) ?? 0;
  const breakdown: { label: string; amount: number }[] = [];
  if (granted > 0) breakdown.push({ label: "赠送余额", amount: granted });
  if (toppedUp > 0) breakdown.push({ label: "充值余额", amount: toppedUp });
  const notes: string[] = [];
  if (res.data?.is_available === false) notes.push("账户当前不可用，请检查是否欠费或被限制。");
  return baseSnapshot(ctx, "DeepSeek 官方余额接口", {
    balance: { amount: total, currency: info.currency ?? "CNY" },
    balanceBreakdown: breakdown,
    plan: { name: "API 按量付费", source: "api" },
    notes,
  });
}

async function deepseekCookie(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const raw = requireSecret(record);
  const auth = parseDeepSeekSecret(raw);
  const now = ctx.now ?? new Date();
  const tz = -now.getTimezoneOffset();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const localMidnightMs = new Date(y, m, d).getTime();
  const startSec = Math.floor((localMidnightMs - 29 * 86400000 - tz * 60000) / 1000);
  const endSec = Math.floor((localMidnightMs + 86400000 - tz * 60000) / 1000);
  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    Authorization: "Bearer " + auth.token,
    "x-client-platform": "web",
    "x-client-version": "1.0.0",
    Referer: "https://platform.deepseek.com/usage",
  };
  if (auth.cookie) headers.Cookie = auth.cookie;
  const call = async (path: string): Promise<any> => {
    let res = await httpRequest("https://platform.deepseek.com" + path, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    if (res.status === 202) {
      await new Promise((r) => setTimeout(r, 350));
      res = await httpRequest("https://platform.deepseek.com" + path, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    }
    if (res.status === 401 || res.status === 403) {
      throw new ProviderError("auth", "DeepSeek 平台登录状态已失效，请重新登录 platform.deepseek.com。");
    }
    if (res.status === 202 || (res.ok && !res.data && res.text && /html/i.test(res.text))) {
      throw new ProviderError("auth", "DeepSeek 平台触发了访问校验（WAF），请在桌面端重新登录 platform.deepseek.com 同步完整 Cookie。", { status: res.status });
    }
    if (!res.ok) throw describeHttpError(res, "DeepSeek 平台");
    const body = res.data ?? {};
    return body.biz_data ?? body.data ?? body;
  };
  const unwrap = (v: any) => {
    let cur = v;
    for (let i = 0; i < 3 && cur && typeof cur === "object" && !Array.isArray(cur) && cur.data && typeof cur.data === "object"; i += 1) cur = cur.data;
    return cur;
  };
  const [summaryRes, amountRes, costRes] = await Promise.allSettled([
    call("/api/v0/users/get_user_summary"),
    call("/api/v0/usage/by_api_key/amount?start=" + startSec + "&end=" + endSec + "&tz=" + tz),
    call("/api/v0/usage/by_api_key/cost?start=" + startSec + "&end=" + endSec + "&tz=" + tz),
  ]);

  let balance: Money | undefined;
  let balanceBreakdown: { label: string; amount: number }[] | undefined;
  let notes: string[] = [];
  if (summaryRes.status === "fulfilled") {
    const sum: any = unwrap(summaryRes.value) ?? {};
    const wallets = [
      ...(Array.isArray(sum.normal_wallets) ? sum.normal_wallets : []),
      ...(Array.isArray(sum.bonus_wallets) ? sum.bonus_wallets : []),
    ];
    let total = 0;
    let granted = 0;
    let topped = 0;
    let currency: Money["currency"] = "CNY";
    for (const w of wallets) {
      if (!w || typeof w !== "object") continue;
      const cur = String(w.currency ?? w.currency_code ?? "").toUpperCase();
      if (cur === "USD" || cur === "CNY") currency = cur;
      const val = num(w.balance ?? w.amount ?? w.total_balance ?? w.total ?? w.remaining) ?? 0;
      const top = num(w.topped_up_balance ?? w.toppedUpBalance ?? w.cash_balance) ?? 0;
      const gra = num(w.granted_balance ?? w.grantedBalance ?? w.bonus_balance) ?? 0;
      total += val;
      topped += top;
      granted += gra;
    }
    if (wallets.length > 0) {
      balance = { amount: total, currency };
      if (granted > 0 || topped > 0) balanceBreakdown = [...(granted > 0 ? [{ label: "赠送余额", amount: granted }] : []), ...(topped > 0 ? [{ label: "充值余额", amount: topped }] : [])];
    }
  } else {
    notes.push("余额读取失败：" + (summaryRes.reason instanceof Error ? summaryRes.reason.message : String(summaryRes.reason)));
  }

  const dayKey = (unix: number) => new Date((unix + tz * 60) * 1000).toISOString().slice(0, 10);
  const todayKey = dayKey(Math.floor(now.getTime() / 1000));
  const monthPrefix = todayKey.slice(0, 7);
  const dailyAmount = new Map<string, { tokens: number; requests: number }>();
  if (amountRes.status === "fulfilled") {
    const arr: any[] = Array.isArray(unwrap(amountRes.value)) ? unwrap(amountRes.value) : Array.isArray(amountRes.value?.series) ? amountRes.value.series : Array.isArray(unwrap(amountRes.value)?.series) ? unwrap(amountRes.value).series : [];
    for (const item of arr) {
      const buckets: any[] = Array.isArray(item?.buckets) ? item.buckets : [];
      for (const b of buckets) {
        const t = num(b?.time ?? b?.timestamp ?? b?.date);
        if (t === undefined) continue;
        const key = dayKey(t);
        const usage = b?.usage && typeof b.usage === "object" ? b.usage : {};
        let tokens = 0;
        let requests = 0;
        for (const [k, v] of Object.entries(usage)) {
          const n = num(v) ?? 0;
          if (k.toUpperCase() === "REQUEST" || k.toUpperCase() === "REQUESTS") requests += n;
          else tokens += n;
        }
        const prev = dailyAmount.get(key) ?? { tokens: 0, requests: 0 };
        prev.tokens += tokens;
        prev.requests += requests;
        dailyAmount.set(key, prev);
      }
    }
  } else {
    notes.push("用量读取失败：" + (amountRes.reason instanceof Error ? amountRes.reason.message : String(amountRes.reason)));
  }

  const costByDay = new Map<string, number>();
  let costCurrency: Money["currency"] = "CNY";
  if (costRes.status === "fulfilled") {
    const rawCost: any = unwrap(costRes.value);
    const variants: any[] = Array.isArray(rawCost) ? rawCost : [rawCost ?? {}];
    let chosen: any = variants.find((v) => String(v?.currency ?? "").toUpperCase() === "CNY") ?? variants.find((v) => String(v?.currency ?? "").toUpperCase() === "USD") ?? variants[0] ?? {};
    if (String(chosen?.currency ?? "").toUpperCase() === "USD") costCurrency = "USD";
    const series: any[] = Array.isArray(chosen?.series) ? chosen.series : [];
    for (const item of series) {
      const buckets: any[] = Array.isArray(item?.buckets) ? item.buckets : [];
      for (const b of buckets) {
        const t = num(b?.time ?? b?.timestamp ?? b?.date);
        if (t === undefined) continue;
        const key = dayKey(t);
        const val = num(b?.cost ?? b?.amount ?? b?.value) ?? 0;
        costByDay.set(key, (costByDay.get(key) ?? 0) + val);
      }
    }
  } else {
    notes.push("花费读取失败：" + (costRes.reason instanceof Error ? costRes.reason.message : String(costRes.reason)));
  }

  if (summaryRes.status === "rejected" && amountRes.status === "rejected" && costRes.status === "rejected") {
    const first = summaryRes.reason;
    if (first instanceof ProviderError) throw first;
    throw new ProviderError("auth", "DeepSeek 平台登录状态已失效，请重新登录 platform.deepseek.com 后重试。");
  }

  const dailyUsage: { date: string; cost?: number; currency?: Currency; tokens?: number; requests?: number }[] = [];
  const allDays = new Set<string>([...costByDay.keys(), ...dailyAmount.keys()]);
  for (const date of Array.from(allDays).sort()) {
    const amt = dailyAmount.get(date);
    const cost = costByDay.get(date);
    dailyUsage.push({ date, cost: cost !== undefined ? Number(cost.toFixed(6)) : undefined, currency: cost !== undefined ? costCurrency : undefined, tokens: amt?.tokens, requests: amt?.requests });
  }
  let todayCost = 0;
  let monthCost = 0;
  let todayTokens = 0;
  let monthTokens = 0;
  for (const [date, cost] of costByDay) {
    if (date === todayKey) todayCost += cost;
    if (date.startsWith(monthPrefix)) monthCost += cost;
  }
  for (const [date, amt] of dailyAmount) {
    if (date === todayKey) todayTokens += amt.tokens;
    if (date.startsWith(monthPrefix)) monthTokens += amt.tokens;
  }
  const hasCost = costByDay.size > 0;
  return baseSnapshot(ctx, "DeepSeek 平台官网用量", {
    balance,
    balanceBreakdown,
    spend: hasCost ? { today: Number(todayCost.toFixed(6)), month: Number(monthCost.toFixed(6)), currency: costCurrency, label: "DeepSeek 平台消费金额" } : undefined,
    tokens: dailyAmount.size > 0 ? { today: todayTokens, month: monthTokens } : undefined,
    plan: { name: "API 按量付费", source: "api" },
    dailyUsage: dailyUsage.length ? dailyUsage : undefined,
    notes: ["消费节奏与每日用量来自 platform.deepseek.com 官网接口。", ...notes],
  });
}

function parseDeepSeekSecret(rawInput: string): { token: string; cookie: string } {
  const raw = rawInput.trim();
  if (!raw) throw new ProviderError("config", "DeepSeek 登录凭证为空。");
  if (!raw.includes("=") && !raw.includes(";")) return { token: raw, cookie: "" };
  const parts = raw.replace(/^cookie\s*:\s*/i, "").split(";").map((p) => p.trim()).filter(Boolean);
  let token = "";
  const cookieParts: string[] = [];
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx);
    let value = part.slice(idx + 1);
    if (name === "ds_user_token" || name === "userToken" || name === "access_token") {
      let v = value;
      try { v = decodeURIComponent(v); } catch { /* keep */ }
      if (v.startsWith("{")) { try { const j = JSON.parse(v); if (j && typeof j.value === "string") v = j.value; } catch { /* keep */ } }
      if (v && !token) token = v;
    }
    if (name !== "ds_user_token") cookieParts.push(part);
  }
  if (!token) throw new ProviderError("config", "DeepSeek Cookie 中缺少 userToken，请在桌面端重新登录 platform.deepseek.com 自动获取。", { hint: "手动填写时请从平台 localStorage 复制 userToken 并写成 ds_user_token=... 追加到 Cookie。" });
  return { token, cookie: cookieParts.join("; ") };
}


async function moonshot(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const region = record.meta.region === "global" ? "global" : "cn";
  const base = region === "global" ? "https://api.moonshot.ai" : "https://api.moonshot.cn";
  const res = await httpRequest(`${base}/v1/users/me/balance`, { headers: authHeaders(key), timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "Moonshot");
  const data = res.data?.data ?? {};
  const available = num(data.available_balance);
  if (available === undefined) throw new ProviderError("parse", "Moonshot 返回格式异常：缺少可用余额。");
  const cash = num(data.cash_balance) ?? 0;
  const voucher = num(data.voucher_balance) ?? 0;
  const breakdown = [
    { label: "现金余额", amount: cash },
    { label: "代金券", amount: voucher },
  ].filter((x) => x.amount > 0);
  return baseSnapshot(ctx, region === "global" ? "Moonshot 国际区余额接口" : "Moonshot 中国区余额接口", {
    balance: { amount: available, currency: region === "global" ? "USD" : "CNY" },
    balanceBreakdown: breakdown,
    plan: { name: "API 按量付费", source: "api" },
  });
}

function kimiWindowLabel(minutes: number): string {
  if (minutes === 300) return "5 小时";
  if (minutes === 10080) return "每周";
  if (minutes === 43200 || minutes === 40320) return "每月";
  if (minutes % 1440 === 0) return `${minutes / 1440} 天`;
  if (minutes % 60 === 0) return `${minutes / 60} 小时`;
  return `${minutes} 分钟`;
}

function kimiPlanName(level?: string, version?: string): string | undefined {
  if (!level || level === "LEVEL_UNSPECIFIED") return undefined;
  if (version && version !== "GOODS_VERSION_V1") return level;
  const map: Record<string, string> = {
    LEVEL_FREE: "Adagio",
    LEVEL_TRIAL: "Andante",
    LEVEL_BASIC: "Moderato",
    LEVEL_INTERMEDIATE: "Allegretto",
    LEVEL_ADVANCED: "Allegro",
  };
  return map[level] ?? level;
}

async function kimiCode(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const region = record.meta.region === "global" ? "global" : "cn";
  const base = region === "global" ? "https://api.kimi.ai" : "https://api.kimi.com";
  const res = await httpRequest(`${base}/coding/v1/usages`, { headers: authHeaders(key), timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "Kimi Code");
  const root = res.data ?? {};
  const quotas: QuotaWindow[] = [];
  const pools = root.usages ?? {};
  const addPool = (pool: any, id: string, label: string, windowSeconds: number) => {
    if (!pool) return;
    const ratio = num(pool.used_ratio);
    if (ratio === undefined || ratio < 0) return;
    quotas.push({
      id,
      label,
      kind: "percent",
      usedPct: clampPct(ratio * 100),
      windowSeconds,
      resetAt: toIso(pool.reset_time),
    });
  };
  addPool(pools.limit_5h, "session", "5 小时", 5 * 3600);
  addPool(pools.limit_7d, "weekly", "每周", 7 * 86400);
  addPool(pools.limit_month_total, "monthly", "每月总额", 30 * 86400);
  const monthlyCode = pools.limit_month_code;
  const notes: string[] = [];
  const codeRatio = num(monthlyCode?.used_ratio);
  if (codeRatio !== undefined) notes.push(`本月总额度中 Kimi Code 已用 ${(clampPct(codeRatio * 100)).toFixed(0)}%（与其他功能共享月度池）。`);

  // Older count-based limits (also fill windows the ratio pools do not report).
  const legacyLimits: any[] = Array.isArray(root.limits) ? root.limits : [];
  const units: Record<string, number> = { TIME_UNIT_MINUTE: 1, TIME_UNIT_HOUR: 60, TIME_UNIT_DAY: 1440 };
  for (const raw of legacyLimits) {
    const minutes = (num(raw?.window?.duration) ?? 0) * (units[raw?.window?.timeUnit] ?? 0);
    if (!minutes) continue;
    const windowSeconds = minutes * 60;
    if (quotas.some((q) => q.windowSeconds === windowSeconds)) continue;
    const d = raw.detail ?? {};
    const limit = num(d.limit);
    const used = num(d.used);
    const remaining = num(d.remaining);
    if (!limit || limit <= 0) continue;
    const usedCount = used ?? (remaining !== undefined ? limit - remaining : undefined);
    if (usedCount === undefined) continue;
    quotas.push({
      id: `legacy_${minutes}`,
      label: kimiWindowLabel(minutes),
      kind: "requests",
      usedPct: clampPct((usedCount / limit) * 100),
      used: usedCount,
      limit,
      remaining: remaining ?? Math.max(0, limit - usedCount),
      unit: "次",
      windowSeconds,
      resetAt: toIso(d.resetTime ?? d.reset_time ?? d.reset_at),
    });
  }
  if (!quotas.length && root.usage) {
    const d = root.usage;
    const limit = num(d.limit);
    const used = num(d.used);
    const remaining = num(d.remaining);
    if (limit && limit > 0 && used !== undefined) {
      quotas.push({
        id: "session",
        label: kimiWindowLabel(300),
        kind: "requests",
        usedPct: clampPct((used / limit) * 100),
        used,
        limit,
        remaining: remaining ?? Math.max(0, limit - used),
        unit: "次",
        windowSeconds: 300 * 60,
        resetAt: toIso(d.resetTime ?? d.reset_time ?? d.reset_at),
      });
    }
  }
  if (!quotas.length) throw new ProviderError("parse", "Kimi Code 未返回可识别的额度窗口，可能是接口已更新。");
  const planName = kimiPlanName(root.user?.membership?.level, root.version) ?? "Kimi Code";
  return baseSnapshot(ctx, region === "global" ? "Kimi Code 国际区接口" : "Kimi Code 接口", {
    plan: { name: planName, source: "api" },
    quotas,
    notes,
  });
}

async function siliconflow(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const region = record.meta.region === "cn" ? "cn" : "global";
  if (region === "cn") {
    throw new ProviderError(
      "region_retired",
      "硅基流动中国区余额接口已于 2026-08-14 下线。",
      { hint: "请改用国际区（.com）账号的 API Key；中国区账号可在官网控制台查看余额。" }
    );
  }
  const res = await httpRequest("https://api.siliconflow.com/v1/user/info", { headers: authHeaders(key), timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "SiliconFlow");
  const data = res.data?.data ?? {};
  const total = num(data.totalBalance) ?? num(data.balance);
  if (total === undefined) throw new ProviderError("parse", "SiliconFlow 返回格式异常：缺少余额。");
  const charge = num(data.chargeBalance);
  const gift = num(data.balance);
  const breakdown: { label: string; amount: number }[] = [];
  if (charge !== undefined && charge > 0) breakdown.push({ label: "充值余额", amount: charge });
  if (gift !== undefined && gift > 0) breakdown.push({ label: "赠送余额", amount: gift });
  return baseSnapshot(ctx, "SiliconFlow 国际区官方接口", {
    balance: { amount: total, currency: "USD" },
    balanceBreakdown: breakdown,
    plan: { name: "API 按量付费", source: "api" },
  });
}

async function openrouter(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const opts = { headers: { ...authHeaders(key), "X-Title": "TokenLens" }, timeoutMs: timeout(ctx) };
  const [creditsRes, keyRes] = await Promise.all([
    httpRequest("https://openrouter.ai/api/v1/credits", opts, ctx.fetchImpl),
    httpRequest("https://openrouter.ai/api/v1/key", opts, ctx.fetchImpl),
  ]);
  if (!creditsRes.ok && !keyRes.ok) throw describeHttpError(creditsRes, "OpenRouter");
  let balanceValue: number | undefined;
  let currency = "USD";
  let totalCredits: number | undefined;
  let totalUsage: number | undefined;
  if (creditsRes.ok) {
    const c = creditsRes.data?.data ?? creditsRes.data ?? {};
    totalCredits = num(c.total_credits);
    totalUsage = num(c.total_usage);
    if (totalCredits !== undefined && totalUsage !== undefined) balanceValue = totalCredits - totalUsage;
  }
  const k = keyRes.ok ? keyRes.data?.data ?? keyRes.data ?? {} : {};
  const keyLimit = num(k.limit);
  const keyUsage = num(k.usage);
  const keyRemaining = num(k.limit_remaining) ?? (keyLimit !== undefined && keyUsage !== undefined ? keyLimit - keyUsage : undefined);
  if (balanceValue === undefined && keyRemaining !== undefined) balanceValue = keyRemaining;
  if (balanceValue === undefined) throw new ProviderError("parse", "OpenRouter 未返回可识别的额度信息。");
  const quotas: QuotaWindow[] = [];
  if (keyLimit !== undefined && keyLimit > 0 && keyUsage !== undefined) {
    quotas.push({
      id: "key_limit",
      label: "当前 Key 限额",
      kind: "credits",
      usedPct: clampPct((keyUsage / keyLimit) * 100),
      used: keyUsage,
      limit: keyLimit,
      remaining: keyRemaining ?? Math.max(0, keyLimit - keyUsage),
      note: "Key 限额是账户余额之上的额外上限",
    });
  }
  const isFree = k.is_free_tier === true;
  return baseSnapshot(ctx, "OpenRouter 官方接口", {
    balance: { amount: balanceValue, currency },
    spend: totalUsage !== undefined ? { total: totalUsage, currency, label: "累计消耗" } : undefined,
    plan: { name: isFree ? "免费层" : "按量付费", source: "api" },
    quotas,
    accountLabel: typeof k.label === "string" ? k.label : undefined,
    notes: isFree ? ["当前为 OpenRouter 免费层，可能有更低的限流额度。"] : [],
  });
}

function parseGlmQuota(raw: any, idx: number): QuotaWindow | null {
  if (!raw || typeof raw !== "object") return null;
  const type = String(raw.type ?? "");
  if (!["TOKENS_LIMIT", "TIME_LIMIT", "CREDIT_LIMIT"].includes(type)) return null;
  const pct = num(raw.percentage);
  if (pct === undefined && num(raw.usage) === undefined) return null;
  const usageLimit = num(raw.usage);
  const current = num(raw.currentValue);
  const remaining = num(raw.remaining);
  let usedPct = clampPct(pct ?? 0);
  let used: number | undefined;
  if (usageLimit !== undefined && usageLimit > 0) {
    if (remaining !== undefined) used = Math.max(usageLimit - remaining, current ?? 0);
    else if (current !== undefined) used = current;
    if (used !== undefined) usedPct = clampPct((Math.max(0, Math.min(usageLimit, used)) / usageLimit) * 100);
  }
  const unitMap: Record<number, number> = { 1: 1440, 3: 60, 5: 1, 6: 10080 };
  const unit = num(raw.unit);
  const amount = num(raw.number);
  const minutes = unit && amount && unitMap[unit] ? amount * unitMap[unit] : undefined;
  let label: string;
  if (type === "TIME_LIMIT") {
    label = "MCP 工具额度";
  } else if (minutes) {
    label = /minutes?/.test(String(raw.describe ?? raw.name ?? "")) || !/(hours?|days?|weeks?)/.test(String(raw.describe ?? raw.name ?? ""))
      ? kimiWindowLabel(minutes)
      : String(raw.describe ?? raw.name);
  } else {
    label = type === "CREDIT_LIMIT" ? "点数额度" : "Coding Plan 额度";
  }
  return {
    id: `glm_${type.toLowerCase()}_${idx}`,
    label,
    kind: type === "CREDIT_LIMIT" ? "credits" : type === "TIME_LIMIT" ? "mcp" : "tokens",
    usedPct,
    used,
    limit: usageLimit,
    remaining,
    windowSeconds: minutes ? minutes * 60 : undefined,
    resetAt: toIso(raw.nextResetTime),
  };
}

async function zhipu(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const region = record.meta.region === "global" ? "global" : "cn";
  const base = region === "global" ? "https://api.z.ai" : "https://open.bigmodel.cn";
  const org = record.meta.organizationId?.trim();
  const project = record.meta.projectId?.trim();
  const team = Boolean(org && project);
  let url = `${base}/api/monitor/usage/quota/limit`;
  if (team) url += "?type=2";
  const headers: Record<string, string> = { ...authHeaders(key) };
  if (team) {
    headers["Bigmodel-Organization"] = org!;
    headers["Bigmodel-Project"] = project!;
  }
  const res = await httpRequest(url, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, region === "global" ? "Z.ai" : "智谱 GLM");
  const root = res.data ?? {};
  const msg = String(root.msg ?? "");
  if (root.success === false) {
    if (region === "cn" && root.code === 500 && msg.includes("coding plan")) {
      throw new ProviderError("no_plan", "当前账号未开通 GLM Coding Plan。", {
        hint: "该接口只提供编码套餐额度。按量计费余额请在智谱开放平台控制台查看。",
      });
    }
    throw new ProviderError("api", msg || "智谱额度接口返回失败。", { status: 200 });
  }
  if (root.success !== true || !root.data || !Array.isArray(root.data.limits)) {
    throw new ProviderError("parse", "智谱返回了无法识别的额度格式，接口可能已更新。");
  }
  const data = root.data;
  const quotas = data.limits.map((l: any, i: number) => parseGlmQuota(l, i)).filter(Boolean) as QuotaWindow[];
  if (!quotas.length) throw new ProviderError("parse", "智谱账号没有可展示的 Coding Plan 额度窗口。");
  const planName = [data.planName, data.plan, data.plan_type, data.packageName, data.level].find((v) => typeof v === "string" && v.trim()) ?? (region === "cn" ? "GLM Coding Plan" : "Z.ai Coding Plan");
  return baseSnapshot(ctx, region === "cn" ? "智谱 GLM 官方额度接口" : "Z.ai 官方额度接口", {
    plan: { name: String(planName), source: "api" },
    quotas,
    notes: [`共 ${data.limits.length} 个额度项${team ? "（团队空间）" : "（个人空间）"}。`],
  });
}

function startOfUtcDay(d: Date): number {
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000);
}
function startOfUtcMonth(d: Date): number {
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
}

async function openaiApi(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const now = ctx.now ?? new Date();
  const monthStart = startOfUtcMonth(now);
  const todayStart = startOfUtcDay(now);
  const headers = authHeaders(key);
  const [costRes, usageRes, legacyRes] = await Promise.all([
    httpRequest(`https://api.openai.com/v1/organization/costs?start_time=${monthStart}&bucket_width=1d&limit=31`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl),
    httpRequest(`https://api.openai.com/v1/organization/usage/completions?start_time=${monthStart}&bucket_width=1d&limit=31`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl),
    httpRequest("https://api.openai.com/v1/dashboard/billing/credit_grants", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl),
  ]);
  const legacy = legacyRes.ok && legacyRes.data && num(legacyRes.data.total_available) !== undefined ? legacyRes.data : null;
  const legacyBalance = legacy ? num(legacy.total_granted) ?? 0 : undefined;
  const balance: Money | undefined = legacy
    ? { amount: num(legacy.total_available) ?? 0, currency: "USD" }
    : undefined;
  const breakdown = legacy
    ? [
        { label: "已充值/授信", amount: num(legacy.total_granted) ?? 0 },
        { label: "已使用", amount: num(legacy.total_used) ?? 0 },
      ].filter((x) => x.amount > 0)
    : undefined;
  if (costRes.ok) {
    const buckets: any[] = Array.isArray(costRes.data?.data) ? costRes.data.data : [];
    let month = 0;
    let today = 0;
    let currency = "USD";
    for (const b of buckets) {
      const start = num(b.start_time) ?? 0;
      for (const r of Array.isArray(b.results) ? b.results : []) {
        const value = num(r?.amount?.value) ?? 0;
        if (typeof r?.amount?.currency === "string") currency = r.amount.currency.toUpperCase();
        month += value;
        if (start >= todayStart) today += value;
      }
    }
    let tokens: UsageSnapshot["tokens"];
    if (usageRes.ok) {
      const ub: any[] = Array.isArray(usageRes.data?.data) ? usageRes.data.data : [];
      let monthTokens = 0;
      let todayTokens = 0;
      let requests = 0;
      for (const b of ub) {
        const start = num(b.start_time) ?? 0;
        for (const r of Array.isArray(b.results) ? b.results : []) {
          const t = (num(r.input_tokens) ?? 0) + (num(r.output_tokens) ?? 0);
          monthTokens += t;
          if (start >= todayStart) todayTokens += t;
          requests += num(r.num_model_requests) ?? 0;
        }
      }
      tokens = { month: monthTokens, today: todayTokens, requests };
    }
    const notes: string[] = [];
    if (!legacy) notes.push("组织成本接口不提供充值余额；可前往 OpenAI Platform 控制台查看剩余额度。");
    return baseSnapshot(ctx, "OpenAI 组织用量接口", {
      status: usageRes.ok ? "ok" : "partial",
      balance,
      balanceBreakdown: breakdown,
      spend: { month, today, currency, label: "本月 API 花费" },
      tokens,
      plan: { name: "API 按量付费", source: "api" },
      notes,
    });
  }
  const costStatus = costRes.status;
  if (costStatus === 401 || costStatus === 403 || costStatus === 404) {
    if (legacy) {
      return baseSnapshot(ctx, "OpenAI 账户余额（旧版接口）", {
        status: "partial",
        balance,
        balanceBreakdown: breakdown,
        plan: { name: "API 按量付费", source: "api" },
        notes: ["已读取账户余额；组织级用量与成本需要 Admin Key 才能查看。"],
      });
    }
    const modelsRes = await httpRequest("https://api.openai.com/v1/models", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    if (modelsRes.ok) {
      return baseSnapshot(ctx, "OpenAI API（已验证 Key）", {
        status: "partial",
        plan: { name: "API 按量付费", source: "api" },
        notes: ["Key 可正常调用，但余额与用量接口需要组织 Admin Key。请到 OpenAI Platform 控制台查看余额。"],
      });
    }
    throw describeHttpError(costRes, "OpenAI", "OpenAI Key 无效，或没有读取组织用量的权限（需要 Admin Key）。");
  }
  throw describeHttpError(costRes, "OpenAI");
}

async function anthropicApi(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const now = ctx.now ?? new Date();
  const monthStartIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const endingIso = now.toISOString();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).getTime();
  const headers = { "x-api-key": key, "anthropic-version": "2023-06-01" };
  const baseParams = `starting_at=${encodeURIComponent(monthStartIso)}&ending_at=${encodeURIComponent(endingIso)}&bucket_width=1d&limit=31`;
  const [costRes, usageRes] = await Promise.all([
    httpRequest(`https://api.anthropic.com/v1/organizations/cost_report?${baseParams}`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl),
    httpRequest(`https://api.anthropic.com/v1/organizations/usage_report/messages?${baseParams}`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl),
  ]);
  if (costRes.ok) {
    const data: any[] = Array.isArray(costRes.data?.data) ? costRes.data.data : [];
    let month = 0;
    let today = 0;
    let currency = "USD";
    for (const b of data) {
      const start = new Date(b.starting_at ?? b.starting_time ?? "").getTime();
      for (const r of Array.isArray(b.results) ? b.results : []) {
        const value = num(r.amount) ?? 0;
        if (typeof r.currency === "string") currency = r.currency.toUpperCase();
        month += value;
        if (start >= todayStart) today += value;
      }
    }
    let tokens: UsageSnapshot["tokens"] | undefined;
    if (usageRes.ok) {
      const ud: any[] = Array.isArray(usageRes.data?.data) ? usageRes.data.data : [];
      let monthTokens = 0;
      let todayTokens = 0;
      for (const b of ud) {
        const start = new Date(b.starting_at ?? b.starting_time ?? "").getTime();
        for (const r of Array.isArray(b.results) ? b.results : []) {
          const t =
            (num(r.uncached_input_tokens) ?? 0) +
            (num(r.cache_creation_input_tokens) ?? 0) +
            (num(r.cache_read_input_tokens) ?? 0) +
            (num(r.output_tokens) ?? 0);
          monthTokens += t;
          if (start >= todayStart) todayTokens += t;
        }
      }
      tokens = { month: monthTokens, today: todayTokens };
    }
    const notes: string[] = ["Anthropic Admin API 只提供用量与成本，不提供预付余额；余额请在 Console 的 Billing 页面查看。"];
    if (!usageRes.ok) notes.push("Token 用量报告暂时不可用，仅展示成本。");
    return baseSnapshot(ctx, "Anthropic 组织成本接口", {
      status: usageRes.ok ? "ok" : "partial",
      spend: { month, today, currency, label: "本月 API 花费" },
      tokens,
      plan: { name: "API 按量付费", source: "api" },
      notes,
    });
  }
  if (costRes.status === 401 || costRes.status === 403 || costRes.status === 404) {
    const modelsRes = await httpRequest("https://api.anthropic.com/v1/models", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    if (modelsRes.ok) {
      return baseSnapshot(ctx, "Anthropic API（已验证 Key）", {
        status: "partial",
        plan: { name: "API 按量付费", source: "api" },
        notes: ["Key 可正常调用，但组织用量接口需要 Admin Key（sk-ant-admin...）。请到 Anthropic Console 查看消费。"],
      });
    }
    throw describeHttpError(costRes, "Anthropic", "Anthropic Key 无效，或没有读取组织用量的权限（需要 Admin Key）。");
  }
  throw describeHttpError(costRes, "Anthropic");
}

async function xai(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const teamId = record.meta.teamId?.trim();
  if (!teamId) throw new ProviderError("config", "xAI 需要填写 Team ID。", { hint: "在 xAI Console 的 Team 设置或 URL 中找到 Team ID。" });
  const root = `https://management-api.x.ai/v1/billing/teams/${encodeURIComponent(teamId)}`;
  const headers = authHeaders(key);
  const res = await httpRequest(`${root}/prepaid/balance`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "xAI Management API");
  const rawVal = res.data?.total?.val;
  const cents = num(rawVal);
  if (cents === undefined) throw new ProviderError("parse", "xAI 返回格式异常：缺少 total.val（预付余额）。");
  const balanceValue = -cents / 100;
  const notes: string[] = ["这是已入账的预付余额；账单周期内尚未入账的消耗可能让实际可用余额略低。"];
  const previewRes = await httpRequest(`${root}/postpaid/invoice/preview`, { headers, timeoutMs: Math.min(timeout(ctx), 8000) }, ctx.fetchImpl).catch(() => null);
  if (previewRes?.ok) {
    const invoice = previewRes.data?.coreInvoice ?? previewRes.data?.core_invoice;
    const due = num(invoice?.amountAfterVat);
    const prepaidUsedRaw = invoice?.prepaidCreditsUsed;
    const prepaidUsed = prepaidUsedRaw == null ? 0 : num(prepaidUsedRaw?.val);
    if (due !== undefined && prepaidUsed !== undefined) {
      const live = balanceValue - (due - prepaidUsed) / 100;
      notes.push(`按当前账单估算，实时可用约 $${live.toFixed(2)}。`);
    }
  }
  return baseSnapshot(ctx, "xAI Management API", {
    balance: { amount: balanceValue, currency: "USD" },
    plan: { name: "API 按量付费（预付）", source: "api" },
    notes,
  });
}

function normalizeGithubHost(input?: string): string {
  let host = (input ?? "").trim();
  if (!host) return "github.com";
  if (!host.includes("://")) host = "https://" + host;
  try {
    const u = new URL(host);
    return u.host.toLowerCase().replace(/\.$/, "");
  } catch {
    return "github.com";
  }
}

export async function startGitHubDeviceFlow(enterpriseHost?: string, fetchImpl: Fetch = fetch): Promise<DeviceFlowStart> {
  const host = normalizeGithubHost(enterpriseHost);
  const body = new URLSearchParams({ client_id: "Iv1.b507a08c87ecfe98", scope: "read:user" });
  const res = await httpRequest<any>(`https://${host}/login/device/code`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    timeoutMs: 20000,
  }, fetchImpl);
  const raw = res.data ?? {};
  if (!res.ok || !raw.device_code) {
    throw describeHttpError(res, "GitHub 登录");
  }
  return {
    deviceCode: String(raw.device_code),
    userCode: String(raw.user_code ?? ""),
    verificationUri: String(raw.verification_uri ?? `https://${host}/login/device`),
    verificationUriComplete: raw.verification_uri_complete ? String(raw.verification_uri_complete) : undefined,
    expiresIn: num(raw.expires_in) ?? 900,
    interval: num(raw.interval) ?? 5,
  };
}

export async function pollGitHubDeviceFlow(deviceCode: string, interval = 5, enterpriseHost?: string, fetchImpl: Fetch = fetch): Promise<DeviceFlowPollResult> {
  const host = normalizeGithubHost(enterpriseHost);
  const body = new URLSearchParams({
    client_id: "Iv1.b507a08c87ecfe98",
    device_code: deviceCode,
    grant_type: "urn:ietf:params:oauth:grant-type:device_code",
  });
  const res = await httpRequest<any>(`https://${host}/login/oauth/access_token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    timeoutMs: 20000,
  }, fetchImpl);
  const data = res.data ?? {};
  if (res.ok && data.access_token) {
    return { status: "success", accessToken: data.access_token, scope: data.scope };
  }
  const err = String(data.error ?? "");
  if (err === "authorization_pending") return { status: "pending", interval };
  if (err === "slow_down") return { status: "slow_down", interval: num(data.interval) ?? interval + 5 };
  if (err === "expired_token") return { status: "error", code: err, message: "登录码已过期，请重新获取。" };
  if (err === "access_denied") return { status: "error", code: err, message: "已取消 GitHub 授权。" };
  if (!res.ok) return { status: "error", code: String(res.status), message: describeHttpError(res, "GitHub 登录").message };
  return { status: "error", code: err || "unknown", message: data.error_description ?? "GitHub 登录失败，请重试。" };
}

function copilotLabel(key: string): string {
  const map: Record<string, string> = {
    premium_interactions: "高级请求",
    premiumInteractions: "高级请求",
    chat: "Copilot Chat",
    completions: "代码补全",
  };
  return map[key] ?? key;
}

async function copilot(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const token = requireSecret(record);
  const enterpriseHost = record.meta.enterpriseHost?.trim();
  const apiBase = enterpriseHost ? `https://api.${normalizeGithubHost(enterpriseHost)}` : "https://api.github.com";
  const headers: Record<string, string> = {
    Authorization: `token ${token}`,
    Accept: "application/json",
    "Editor-Version": "vscode/1.96.2",
    "Editor-Plugin-Version": "copilot-chat/0.26.7",
    "User-Agent": "GitHubCopilotChat/0.26.7",
    "X-Github-Api-Version": "2025-04-01",
  };
  const res = await httpRequest(`${apiBase}/copilot_internal/user`, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "GitHub Copilot", res.status === 401 || res.status === 403 ? "GitHub 登录已失效，或该账号没有 Copilot 权限。请重新登录。" : undefined);
  const root = res.data ?? {};
  if (root.access_type_sku === "subscription_ended") {
    throw new ProviderError("no_subscription", "GitHub Copilot 订阅已结束。");
  }
  const qs = root.quota_snapshots ?? root.quotaSnapshots ?? {};
  const quotas: QuotaWindow[] = [];
  const resetAt = toIso(root.quota_reset_date ?? root.quotaResetDate ?? root.limited_user_reset_date);
  const keys = ["premium_interactions", "premiumInteractions", "chat", "completions"];
  const seen = new Set<string>();
  for (const rawKey of keys) {
    if (seen.has(rawKey.replace(/_/g, "").toLowerCase())) continue;
    const snap = qs[rawKey];
    if (!snap || typeof snap !== "object") continue;
    seen.add(rawKey.replace(/_/g, "").toLowerCase());
    const unlimited = snap.unlimited === true;
    let remainingPct = num(snap.percent_remaining ?? snap.percentRemaining);
    const entitlement = num(snap.entitlement);
    const remaining = num(snap.remaining);
    if (remainingPct === undefined && entitlement && entitlement > 0 && remaining !== undefined) {
      remainingPct = (remaining / entitlement) * 100;
    }
    if (unlimited) {
      quotas.push({ id: rawKey, label: copilotLabel(rawKey), kind: "requests", usedPct: 0, resetAt, unlimited: true, note: "当前套餐为无限额度" });
      continue;
    }
    if (remainingPct === undefined) continue;
    quotas.push({
      id: rawKey,
      label: copilotLabel(rawKey),
      kind: "requests",
      usedPct: clampPct(100 - remainingPct),
      used: entitlement !== undefined && remaining !== undefined ? Math.max(0, entitlement - remaining) : undefined,
      limit: entitlement,
      remaining,
      resetAt,
      note: snap.overage_count ? `${snap.overage_count} 次超额` : undefined,
    });
  }
  const planRaw = String(root.copilot_plan ?? root.copilotPlan ?? root.access_type_sku ?? "Copilot");
  const planName = planRaw
    .replace(/^individual_/, "")
    .replace(/^business_/, "Business ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/^Pro$/, "Copilot Pro")
    .replace(/^Free$/, "Copilot Free");
  const notes: string[] = [];
  if (!quotas.length) notes.push("已登录，但 Copilot 未返回额度快照；可能是新账号或接口调整。");
  return baseSnapshot(ctx, "GitHub Copilot 内部用量接口", {
    status: quotas.length ? "ok" : "partial",
    plan: { name: planName.startsWith("Copilot") ? planName : `Copilot ${planName}`, source: "api" },
    quotas,
    accountLabel: typeof root.login === "string" ? root.login : undefined,
    notes,
  });
}

function codexWindowLabel(seconds: number): string {
  if (seconds === 18000) return "5 小时";
  if (seconds === 604800) return "每周";
  if (seconds === 86400) return "每日";
  if (seconds % 86400 === 0) return `${seconds / 86400} 天`;
  if (seconds % 3600 === 0) return `${seconds / 3600} 小时`;
  return `${Math.round(seconds / 60)} 分钟`;
}

async function codex(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const token = requireSecret(record);
  const accountId = record.meta.accountId?.trim();
  if (!accountId) throw new ProviderError("config", "缺少 ChatGPT Account ID，无法读取 Codex 额度。");
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "ChatGPT-Account-Id": accountId,
    "User-Agent": "codex-cli",
    Accept: "application/json",
  };
  const res = await httpRequest("https://chatgpt.com/backend-api/wham/usage", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (res.status === 401 || res.status === 403) {
    throw new ProviderError("auth", "Codex 登录已过期或无效。", { hint: "打开 Codex CLI 重新登录后，再次在「发现本机密钥」中导入。" });
  }
  if (!res.ok) throw describeHttpError(res, "Codex");
  const root = res.data ?? {};
  const quotas: QuotaWindow[] = [];
  const addWindow = (w: any, id: string, fallbackLabel: string) => {
    if (!w) return;
    const usedPct = num(w.used_percent ?? w.usedPercent);
    if (usedPct === undefined) return;
    const seconds = num(w.limit_window_seconds ?? w.limitWindowSeconds);
    quotas.push({
      id,
      label: seconds ? codexWindowLabel(seconds) : fallbackLabel,
      kind: "percent",
      usedPct: clampPct(usedPct),
      windowSeconds: seconds,
      resetAt: toIso(w.reset_at ?? w.resetAt),
    });
  };
  addWindow(root.rate_limit?.primary_window ?? root.rateLimit?.primaryWindow, "primary", "主额度窗口");
  addWindow(root.rate_limit?.secondary_window ?? root.rateLimit?.secondaryWindow, "secondary", "次额度窗口");
  const planRaw = String(root.plan_type ?? root.planType ?? "ChatGPT");
  const planName = planRaw.charAt(0).toUpperCase() + planRaw.slice(1).replace(/_/g, " ");
  const notes: string[] = ["额度来自 Codex 当前登录账号；不包含 API 按量计费。"];
  const credits = root.credits;
  if (credits && credits.has_credits === true && credits.balance !== undefined) {
    notes.push(`Codex 额外积分余额：${credits.balance}${credits.unlimited ? "（无限）" : ""}。`);
  }
  if (!quotas.length) notes.push("Codex 未返回可识别的额度窗口，可能接口已有调整。");
  return baseSnapshot(ctx, "Codex 登录用量接口", {
    status: quotas.length ? "ok" : "partial",
    plan: { name: planName.includes("ChatGPT") ? planName : `ChatGPT ${planName}`, source: "api" },
    quotas,
    notes,
  });
}

async function claudeCode(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const token = requireSecret(record);
  const baseHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "anthropic-beta": "oauth-2025-04-20",
    "User-Agent": "claude-cli/2.1.0 (external, cli)",
  };
  let res = await httpRequest("https://api.anthropic.com/api/oauth/usage?cedar_ember=1", { headers: baseHeaders, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (res.status === 400 || res.status === 403) {
    res = await httpRequest("https://api.anthropic.com/api/oauth/usage", {
      headers: { ...baseHeaders, "User-Agent": "claude-code/2.1.0" },
      timeoutMs: timeout(ctx),
    }, ctx.fetchImpl);
  }
  if (res.status === 401) {
    throw new ProviderError("auth", "Claude Code 登录已过期或无效。", { hint: "在终端运行 claude 重新登录后，再次「发现本机密钥」导入。" });
  }
  if (!res.ok) throw describeHttpError(res, "Claude Code 用量接口");
  const root = res.data ?? {};
  const quotas: QuotaWindow[] = [];
  const add = (key: string, id: string, label: string, seconds: number, kind: QuotaWindow["kind"] = "percent") => {
    const w = root[key];
    if (!w || typeof w !== "object") return;
    const u = num(w.utilization);
    if (u === undefined) return;
    quotas.push({
      id,
      label,
      kind,
      usedPct: clampPct(u),
      windowSeconds: seconds,
      resetAt: toIso(w.resets_at ?? w.resetsAt),
    });
  };
  add("five_hour", "five_hour", "5 小时", 5 * 3600);
  add("seven_day", "seven_day", "每周", 7 * 86400);
  add("seven_day_sonnet", "seven_day_sonnet", "每周 · Sonnet", 7 * 86400);
  add("seven_day_opus", "seven_day_opus", "每周 · Opus", 7 * 86400);
  const extra = root.extra_usage;
  if (extra && typeof extra === "object") {
    const u = num(extra.utilization);
    if (u !== undefined) {
      quotas.push({
        id: "extra_usage",
        label: "额外用量",
        kind: "credits",
        usedPct: clampPct(u),
        used: num(extra.used_credits),
        limit: num(extra.monthly_limit),
        resetAt: toIso(extra.resets_at ?? extra.resetsAt),
      });
    }
  }
  const sub = record.meta.subscriptionType?.toLowerCase();
  const planName = sub ? `Claude ${sub.replace(/^./, (c) => c.toUpperCase())}` : "Claude Code 套餐";
  const notes: string[] = ["额度来自 Claude Code 当前登录的订阅账号，不包含 Anthropic API 按量计费。"];
  if (!quotas.length) notes.push("Claude 未返回额度窗口，接口可能已调整。");
  return baseSnapshot(ctx, "Claude Code OAuth 用量接口", {
    status: quotas.length ? "ok" : "partial",
    plan: { name: planName, source: "api" },
    quotas,
    notes,
  });
}


// ═══════════════════════════════════════════════════════════════════════════
// v2 adapters — more platforms, real balances and fine-grained quota windows
// ═══════════════════════════════════════════════════════════════════════════

function firstFinite(...vals: unknown[]): number | undefined {
  for (const v of vals) {
    const n = num(v);
    if (n !== undefined && Number.isFinite(n)) return n;
  }
  return undefined;
}

function parsePercentValue(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const m = v.trim().match(/^(-?\d+(?:\.\d+)?)\s*%?$/);
    if (m) return Number(m[1]);
  }
  return undefined;
}

/** Parses a naive CN timestamp ("yyyy-MM-dd HH:mm:ss") as Asia/Shanghai time. */
function isoFromShanghai(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    const withSec = /\d{2}:\d{2}:\d{2}$/.test(s) ? s : s + ":00";
    const d = new Date(withSec.replace(" ", "T") + "+08:00");
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  return toIso(s);
}

function cleanJsonStdout(stdout: string): any {
  const t = stdout.trim();
  if (!t) return null;
  try { return JSON.parse(t); } catch {}
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try { return JSON.parse(t.slice(start, end + 1)); } catch {}
  }
  return null;
}

// ── MiniMax Token Plan ──────────────────────────────────────────────────────
const MINIMAX_CN_ENDPOINTS = [
  "https://api.minimaxi.com/v1/token_plan/remains",
  "https://www.minimax.cn/v1/token_plan/remains",
  "https://www.minimaxi.com/v1/token_plan/remains",
  "https://api.minimaxi.com/v1/api/openplatform/coding_plan/remains",
  "https://api.minimaxi.com/backend/account/token_plan/remains_percent",
  "https://www.minimax.cn/v1/api/openplatform/coding_plan/remains",
  "https://www.minimaxi.com/v1/api/openplatform/coding_plan/remains",
];
const MINIMAX_GLOBAL_ENDPOINTS = [
  "https://www.minimax.io/v1/token_plan/remains",
  "https://api.minimax.io/v1/token_plan/remains",
  "https://www.minimax.io/v1/api/openplatform/coding_plan/remains",
  "https://www.minimaxi.com/v1/token_plan/remains",
  "https://api.minimaxi.com/v1/token_plan/remains",
];

function minimaxRowWindows(row: any): QuotaWindow[] {
  const quotas: QuotaWindow[] = [];
  if (!row || typeof row !== "object") return quotas;
  const intervalStatus = num(row.current_interval_status);
  if (intervalStatus === 3) {
    quotas.push({
      id: "5h", label: "5 小时窗口", windowLabel: "5 小时", kind: "requests", category: "short",
      usedPct: 0, unlimited: true, note: "不限量", windowSeconds: 18000,
      resetAt: toIso(row.current_interval_end_time ?? row.end_time ?? row.reset_time ?? row.next_reset_time),
    });
  } else {
    const remDirect = firstFinite(row.current_interval_remaining_percent);
    const usedRaw = parsePercentValue(row.current_interval_used_percent);
    let usedPct: number | undefined;
    if (remDirect !== undefined) usedPct = clampPct(100 - remDirect);
    else if (usedRaw !== undefined) usedPct = clampPct(100 - usedRaw);
    const totalCnt = firstFinite(row.current_interval_total_count, row.current_interval_total, row.total);
    const usedCnt = firstFinite(row.current_interval_usage_count, row.current_interval_used, row.used);
    if (usedPct === undefined && totalCnt !== undefined && totalCnt > 0 && usedCnt !== undefined) usedPct = clampPct((usedCnt / totalCnt) * 100);
    if (usedPct !== undefined || totalCnt !== undefined) {
      quotas.push({
        id: "5h", label: "5 小时窗口", windowLabel: "5 小时", kind: "requests", category: "short",
        usedPct: clampPct(usedPct ?? 0), used: usedCnt, limit: totalCnt, windowSeconds: 18000,
        resetAt: toIso(row.current_interval_end_time ?? row.end_time ?? row.reset_time ?? row.next_reset_time),
      });
    }
  }
  const weeklyStatus = num(row.current_weekly_status);
  if (weeklyStatus === 3) {
    quotas.push({
      id: "7d", label: "7 天窗口", windowLabel: "7 天", kind: "requests", category: "weekly",
      usedPct: 0, unlimited: true, note: "不限量", windowSeconds: 604800,
      resetAt: toIso(row.current_weekly_end_time ?? row.weekly_end_time ?? row.weekly_reset_time),
    });
  } else {
    const remW = firstFinite(row.current_weekly_remaining_percent);
    const usedWRaw = parsePercentValue(row.current_weekly_used_percent);
    let usedPctW: number | undefined;
    if (remW !== undefined) usedPctW = clampPct(100 - remW);
    else if (usedWRaw !== undefined) usedPctW = clampPct(100 - usedWRaw);
    const totalW = firstFinite(row.current_weekly_total_count, row.weekly_total_count);
    const usedW = firstFinite(row.current_weekly_usage_count, row.weekly_usage_count);
    if (usedPctW === undefined && totalW !== undefined && totalW > 0 && usedW !== undefined) usedPctW = clampPct((usedW / totalW) * 100);
    if (usedPctW !== undefined || totalW !== undefined) {
      quotas.push({
        id: "7d", label: "7 天窗口", windowLabel: "7 天", kind: "requests", category: "weekly",
        usedPct: clampPct(usedPctW ?? 0), used: usedW, limit: totalW, windowSeconds: 604800,
        resetAt: toIso(row.current_weekly_end_time ?? row.weekly_end_time ?? row.weekly_reset_time),
      });
    }
  }
  return quotas;
}

function parseMiniMaxPayload(data: any): { quotas: QuotaWindow[]; modelName?: string } | null {
  const baseResp = data?.base_resp ?? data?.data?.base_resp;
  if (baseResp && num(baseResp.status_code) !== undefined && num(baseResp.status_code) !== 0) {
    throw new ProviderError("upstream", "MiniMax 返回错误：" + (baseResp.status_msg || "状态码 " + baseResp.status_code));
  }
  const payload = data?.data && typeof data.data === "object" && !Array.isArray(data.data) ? data.data : data;
  const rows: any[] = Array.isArray(data?.model_remains) ? data.model_remains
    : Array.isArray(payload?.model_remains) ? payload.model_remains
    : Array.isArray(payload?.modelRemains) ? payload.modelRemains : [];
  const usable = rows.filter((r) => r && !/^(video|speech|audio|image|music|realtime)([-_]|$)/i.test(String(r.model_name ?? r.modelName ?? "")));
  const ordered = [
    ...usable.filter((r) => String(r.model_name ?? r.modelName ?? "").toLowerCase() === "general"),
    ...usable.filter((r) => /^minimax-m/i.test(String(r.model_name ?? r.modelName ?? ""))),
    ...usable.filter((r) => {
      const n = String(r.model_name ?? r.modelName ?? "").toLowerCase();
      return n !== "general" && !/^minimax-m/i.test(n);
    }),
  ];
  for (const row of ordered) {
    const w = minimaxRowWindows(row);
    if (w.length) return { quotas: w, modelName: String(row.model_name ?? row.modelName ?? "") || undefined };
  }
  // Flat payload (older / backend percent endpoint)
  const flat = minimaxRowWindows(payload);
  if (flat.length) return { quotas: flat };
  // Array-based plan remains
  const arr: any[] = Array.isArray(payload?.token_plan_remains) ? payload.token_plan_remains
    : Array.isArray(payload?.plan_remains) ? payload.plan_remains
    : Array.isArray(payload?.remains) ? payload.remains
    : Array.isArray(payload?.windows) ? payload.windows : [];
  if (arr.length) {
    const quotas: QuotaWindow[] = [];
    arr.forEach((row, i) => {
      if (!row || typeof row !== "object") return;
      const total = firstFinite(row.total, row.limit, row.total_count);
      const used = firstFinite(row.used, row.usage, row.used_count);
      const remain = firstFinite(row.remain, row.remaining, row.left);
      let usedPct: number | undefined;
      if (total !== undefined && total > 0) {
        if (used !== undefined) usedPct = clampPct((used / total) * 100);
        else if (remain !== undefined) usedPct = clampPct((1 - remain / total) * 100);
      }
      if (usedPct === undefined) {
        const u = firstFinite(row.utilization, row.used_pct, row.used_percent);
        if (u !== undefined) usedPct = u <= 1 && u >= 0 ? clampPct(u * 100) : clampPct(u);
      }
      if (usedPct === undefined) return;
      const rawLabel = String(row.interval ?? row.interval_type ?? row.window_type ?? row.type ?? row.name ?? "额度");
      const id = rawLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "window_" + i;
      const isWeek = /week|7d/i.test(rawLabel);
      const isMonth = /month|30d|bill/i.test(rawLabel);
      quotas.push({
        id, label: rawLabel, kind: "requests",
        category: isMonth ? "monthly" : isWeek ? "weekly" : "short",
        usedPct, used, limit: total,
        windowLabel: /^5h$/i.test(rawLabel) ? "5 小时" : /^7d$/i.test(rawLabel) ? "7 天" : undefined,
        resetAt: toIso(row.end_time ?? row.reset_time ?? row.resets_at ?? row.resetAt),
      });
    });
    if (quotas.length) return { quotas };
  }
  return null;
}

async function minimax(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const region = record.meta.region === "global" ? "global" : "cn";
  const primary = region === "global" ? MINIMAX_GLOBAL_ENDPOINTS : MINIMAX_CN_ENDPOINTS;
  const secondary = region === "global" ? MINIMAX_CN_ENDPOINTS : MINIMAX_GLOBAL_ENDPOINTS;
  const urls = [...primary, ...secondary];
  const headers: Record<string, string> = {
    Authorization: "Bearer " + key,
    "User-Agent": "TokenLens/0.2 (desktop; +https://github.com/tokenlens)",
    Accept: "application/json",
  };
  let lastAuth: ProviderError | null = null;
  let lastParse: ProviderError | null = null;
  let lastHttp: ProviderError | null = null;
  for (const url of urls) {
    let res;
    try {
      res = await httpRequest(url, { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    } catch (e: any) {
      lastHttp = e instanceof ProviderError ? e : new ProviderError("network", String(e?.message ?? e));
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      lastAuth = describeHttpError(res, "MiniMax");
      continue;
    }
    if (!res.ok) { lastHttp = describeHttpError(res, "MiniMax"); continue; }
    try {
      const parsed = parseMiniMaxPayload(res.data);
      if (parsed && parsed.quotas.length) {
        const notes: string[] = [];
        if (parsed.quotas.some((q) => q.unlimited)) notes.push("MiniMax 该窗口当前显示为不限量。");
        return baseSnapshot(ctx, "MiniMax Token Plan 接口", {
          plan: { name: parsed.modelName && parsed.modelName !== "general" ? "MiniMax " + parsed.modelName + " Token Plan" : "MiniMax Token Plan", source: "api" },
          quotas: parsed.quotas,
          notes,
        });
      }
      lastParse = new ProviderError("parse", "MiniMax 未返回可识别的额度窗口（接口可能已调整）。");
    } catch (e: any) {
      if (e instanceof ProviderError) { if (e.code === "auth") throw e; lastParse = e; } else lastParse = new ProviderError("parse", String(e?.message ?? e));
    }
  }
  if (lastAuth) throw lastAuth;
  if (lastParse) throw lastParse;
  throw lastHttp ?? new ProviderError("upstream", "MiniMax 暂时没有返回额度数据，请稍后重试。");
}

// ── Qwen / Bailian (CLI + Aliyun AK) ────────────────────────────────────────
interface QwenWindowSpec { prefix: string; id: string; label: string; windowLabel: string; category: "short" | "weekly" | "monthly"; windowSeconds: number }
const QWEN_USAGE_WINDOWS: QwenWindowSpec[] = [
  { prefix: "per5Hour", id: "5h", label: "5 小时窗口", windowLabel: "5 小时", category: "short", windowSeconds: 18000 },
  { prefix: "per1Week", id: "7d", label: "7 天窗口", windowLabel: "7 天", category: "weekly", windowSeconds: 604800 },
  { prefix: "per1Month", id: "monthly", label: "月度额度", windowLabel: "每月", category: "monthly", windowSeconds: 2592000 },
];

function parseQwenUsage(data: any, opts: { ratio?: boolean } = {}): { quotas: QuotaWindow[]; monthlyUsed?: number; monthlyTotal?: number } | null {
  const env = data?.env ?? data;
  const root = data?.data ?? data ?? {};
  const candidates = [env, root, root?.DataV2, root?.DataV2?.data, root?.DataV2?.data?.data, root?.data];
  for (const c of candidates) {
    const ec = String(c?.errorCode ?? c?.data?.errorCode ?? "");
    if (/notlog|nologin|login/i.test(ec)) {
      throw new ProviderError("auth", "千问控制台登录状态已失效，请重新登录 platform.qianwenai.com 并复制新的 Cookie。");
    }
    if (c && typeof c === "object" && (c.successResponse === false || c.success === false || c.Success === false)) {
      throw new ProviderError("auth", "千问侧返回权限不足，请确认 AccessKey 拥有 Token Plan 只读权限，或改用控制台 Cookie / CLI。");
    }
  }
  const payloads = [root?.DataV2?.data?.data, root?.DataV2?.data, root?.data, root, root?.DataV2];
  const hasUsage = (p: any) => p && typeof p === "object" && QWEN_USAGE_WINDOWS.some((w) => p[w.prefix + "Percentage"] !== undefined && p[w.prefix + "Percentage"] !== null && p[w.prefix + "Percentage"] !== "");
  const payload = payloads.find(hasUsage);
  if (!payload) return null;
  const quotas: QuotaWindow[] = [];
  for (const w of QWEN_USAGE_WINDOWS) {
    const raw = payload[w.prefix + "Percentage"];
    const v = num(raw);
    if (v === undefined) continue;
    const usedPct = opts.ratio || v <= 1 ? clampPct(Math.round(v * 1e8) / 1e6) : clampPct(v);
    quotas.push({
      id: w.id, label: w.label, windowLabel: w.windowLabel, kind: "credits", category: w.category, windowSeconds: w.windowSeconds,
      usedPct, resetAt: toIso(payload[w.prefix + "ResetTime"]),
      used: num(payload[w.prefix + "UsedCredits"]) ?? num(payload[w.prefix + "Used"]),
      limit: num(payload[w.prefix + "TotalCredits"]) ?? num(payload[w.prefix + "Total"]),
    });
  }
  if (!quotas.length) return null;
  return {
    quotas,
    monthlyUsed: num(payload.per1MonthUsedCredits),
    monthlyTotal: num(payload.per1MonthTotalCredits),
  };
}

function qwenCreditsWindow(id: string, label: string, windowLabel: string, category: "weekly" | "monthly", obj: any): QuotaWindow | null {
  if (!obj || typeof obj !== "object") return null;
  const rawPct = firstFinite(obj.usedPct, obj.used_percent, obj.percentage, obj.percent);
  let usedPct: number | undefined;
  if (rawPct !== undefined) usedPct = rawPct <= 1 && rawPct >= 0 && obj.usedPct === undefined && obj.used_percent === undefined ? clampPct(rawPct * 100) : clampPct(rawPct);
  const total = firstFinite(obj.total, obj.totalCredits, obj.limit, obj.totalQuota);
  const used = firstFinite(obj.used, obj.usedCredits, obj.usedQuota);
  if (usedPct === undefined && total !== undefined && total > 0 && used !== undefined) usedPct = clampPct((used / total) * 100);
  if (usedPct === undefined) return null;
  return {
    id, label, windowLabel: windowLabel || undefined, kind: "credits", category,
    usedPct, used, limit: total, resetAt: toIso(obj.resetTime ?? obj.resetAt ?? obj.resets_at),
  };
}

async function qwenCli(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  if (!ctx.execCli) {
    throw new ProviderError("config", "读取千问 CLI 额度需要在桌面端运行，或改用阿里云 AccessKey / 控制台 Cookie 方式。");
  }
  const cli = record.meta.cli === "bl" ? "bl" : "qianwen";
  const notes: string[] = [];
  if (cli === "qianwen") {
    const run = async (args: string[], timeoutMs: number): Promise<any | null> => {
      try {
        const r = await ctx.execCli!("qianwen", args, { timeoutMs });
        if (!r.ok) return null;
        return cleanJsonStdout(r.stdout);
      } catch { return null; }
    };
    const summary = await run(["usage", "summary", "--format", "json"], 15000);
    const tp = summary?.token_plan ?? summary?.data?.token_plan ?? (summary && ("subscribed" in summary || "totalCredits" in summary) ? summary : null);
    if (tp && typeof tp === "object" && tp.subscribed === true) {
      const total = num(tp.totalCredits);
      const remaining = num(tp.remainingCredits);
      const status = String(tp.status ?? "").toLowerCase();
      const okStatus = !status || status === "valid" || status === "exhaust";
      if (okStatus && total !== undefined && total > 0 && remaining !== undefined && remaining >= 0 && remaining <= total) {
        const quotas: QuotaWindow[] = [{
          id: "monthly", label: "Token Plan 月度额度", windowLabel: "每月", kind: "credits", category: "monthly", windowSeconds: 2592000,
          usedPct: clampPct(((total - remaining) / total) * 100), used: total - remaining, limit: total,
          note: "已用 " + (total - remaining) + " / " + total + " Credits" + (status === "exhaust" ? "（已用尽）" : ""),
        }];
        const addon = num(tp.addonRemaining);
        if (addon !== undefined && addon > 0) notes.push("加油包剩余 " + addon + " Credits。");
        const renewAt = isoFromShanghai(tp.resetDate);
        return baseSnapshot(ctx, "千问 CLI usage summary", {
          plan: { name: "千问 Token Plan", source: "api", renewAt },
          quotas, notes,
        });
      }
    }
    const sub = await run(["subscription", "status", "--format", "json"], 60000);
    const ind = sub?.individual ?? sub?.data?.individual;
    if (ind && typeof ind === "object" && ind.status === "active") {
      const quotas: QuotaWindow[] = [];
      const m = qwenCreditsWindow("monthly", "月度积分", "每月", "monthly", ind.monthlyCredits);
      const w = qwenCreditsWindow("weekly", "每周积分", "每周", "weekly", ind.weeklyCredits);
      if (m) quotas.push(m);
      if (w) quotas.push(w);
      if (quotas.length) {
        return baseSnapshot(ctx, "千问 CLI subscription status", {
          plan: { name: ind.tier ? "千问 " + String(ind.tier) : "千问订阅", source: "api" },
          quotas, notes,
        });
      }
    }
    throw new ProviderError("auth", "未检测到有效的千问 Token Plan 订阅，或本机尚未登录千问 CLI（请先执行 qianwen login）。");
  }
  // Bailian CLI ("bl")
  const runBl = async (args: string[]): Promise<any | null> => {
    try {
      const r = await ctx.execCli!("bl", args, { timeoutMs: 30000 });
      if (!r.ok) return null;
      return cleanJsonStdout(r.stdout);
    } catch { return null; }
  };
  const tokenRaw = await runBl(["usage", "token-plan", "--output", "json", "--quiet"]);
  const codingRaw = await runBl(["usage", "coding-plan", "--output", "json", "--quiet"]);
  if (!tokenRaw && !codingRaw) throw new ProviderError("auth", "未检测到百炼登录状态，请先在终端执行 bl login。");
  const quotas: QuotaWindow[] = [];
  const seen = new Set<string>();
  let hasToken = false;
  let hasCoding = false;
  if (tokenRaw) {
    try {
      const parsed = parseQwenUsage(tokenRaw);
      if (parsed) {
        hasToken = true;
        for (const q of parsed.quotas) { if (!seen.has(q.id)) { quotas.push(q); seen.add(q.id); } }
        if (parsed.monthlyUsed !== undefined && parsed.monthlyTotal !== undefined && parsed.monthlyTotal > 0) {
          notes.push("本月已用 " + parsed.monthlyUsed + " / " + parsed.monthlyTotal + " Credits。");
        }
      }
    } catch (e: any) {
      if (e instanceof ProviderError && e.code === "auth") notes.push("Token Plan 无权限或未订阅。");
    }
  }
  if (codingRaw) {
    const root = codingRaw?.data ?? codingRaw?.response?.data ?? codingRaw;
    const payloads = [root?.DataV2?.data?.data, root?.DataV2?.data, root?.data?.data, root?.data, root?.DataV2, root];
    const payload = payloads.find((p: any) => p && typeof p === "object" && (p.per5Hour || p.perWeek || p.perBillMonth));
    if (payload) {
      hasCoding = true;
      const specs: Array<[string, string, string, string, "short" | "weekly" | "monthly", number]> = [
        ["per5Hour", "5h", "5 小时窗口", "5 小时", "short", 18000],
        ["perWeek", "7d", "7 天窗口", "7 天", "weekly", 604800],
        ["perBillMonth", "monthly", "月度额度", "每月", "monthly", 2592000],
      ];
      for (const [key, id, label, wl, cat, ws] of specs) {
        if (seen.has(id)) continue;
        const w = payload[key];
        if (!w || typeof w !== "object") continue;
        const totalQuota = num(w.totalQuota);
        if (totalQuota === undefined || totalQuota <= 0) continue;
        let usedPct: number | undefined;
        const pct = num(w.percentage);
        const usedQ = num(w.usedQuota);
        if (usedQ !== undefined) usedPct = clampPct((usedQ / totalQuota) * 100);
        else if (pct !== undefined) usedPct = pct > 1 && pct <= 100 ? clampPct(pct) : clampPct(pct * 100);
        if (usedPct === undefined) continue;
        quotas.push({ id, label, windowLabel: wl, kind: "credits", category: cat, windowSeconds: ws, usedPct, used: usedQ, limit: totalQuota, resetAt: toIso(w.resetTime) });
        seen.add(id);
      }
    }
  }
  if (!quotas.length) throw new ProviderError("parse", "百炼 CLI 未返回可识别的额度窗口。");
  const planName = hasCoding && hasToken ? "百炼 Coding Plan + Token Plan" : hasCoding ? "百炼 Coding Plan" : "百炼 Token Plan";
  return baseSnapshot(ctx, "百炼 CLI usage 接口", { plan: { name: planName, source: "api" }, quotas, notes });
}

async function qwenAk(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const secret = requireSecret(record);
  const accessKeyId = record.meta.accessKeyId?.trim();
  if (!accessKeyId) throw new ProviderError("config", "使用阿里云 AccessKey 查询千问额度时，需要填写 Access Key ID 与 Access Key Secret。");
  const tokenReq = await signAliyunRequest({
    accessKeyId, accessKeySecret: secret, securityToken: record.meta.securityToken?.trim() || undefined,
    action: "GenerateCLIAccessToken", version: "2026-02-10", endpoint: QWEN_TOKEN_ENDPOINT, contentType: "application/json",
    now: ctx.now, nonce: undefined,
  });
  const tokenRes = await httpRequest(tokenReq.url, { method: "POST", headers: { ...tokenReq.headers, Accept: "application/json" }, body: tokenReq.body || undefined, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!tokenRes.ok) throw describeHttpError(tokenRes, "千问（阿里云 AK）");
  const session = tokenRes.data?.session ?? tokenRes.data;
  if (session && (session.success === false || session.successResponse === false || (session.Code && session.Code !== "Success"))) {
    throw new ProviderError("auth", "阿里云 AccessKey 生成千问 CLI 令牌失败：" + (session.message || session.Message || session.Code || "权限不足"), { hint: "请确认 AccessKey 已开通千问 Token Plan 权限。" });
  }
  const token = session?.cliAccessToken ?? session?.data?.cliAccessToken ?? tokenRes.data?.data?.cliAccessToken;
  if (typeof token !== "string" || !token || /[\r\n]/.test(token)) {
    throw new ProviderError("auth", "阿里云未返回有效的千问 CLI 访问令牌。", { hint: "请确认该 AccessKey 属于已订阅千问 Token Plan 的阿里云账号。" });
  }
  const usageRes = await httpRequest(QWEN_USAGE_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Bearer " + token, Accept: "application/json" },
    body: QWEN_USAGE_FORM, timeoutMs: timeout(ctx),
  }, ctx.fetchImpl);
  if (!usageRes.ok) throw describeHttpError(usageRes, "千问 Token Plan");
  const parsed = parseQwenUsage(usageRes.data);
  if (!parsed) throw new ProviderError("parse", "千问未返回可识别的额度窗口。");
  const notes: string[] = [];
  if (parsed.monthlyUsed !== undefined && parsed.monthlyTotal !== undefined && parsed.monthlyTotal > 0) {
    notes.push("本月已用 " + parsed.monthlyUsed + " / " + parsed.monthlyTotal + " Credits。");
  }
  return baseSnapshot(ctx, "千问 Token Plan（阿里云 AK 签名）", {
    plan: { name: "千问 Token Plan", source: "api" }, quotas: parsed.quotas, notes,
  });
}

// ── Qwen Token Plan individual (console cookie) ─────────────────────────────
const QWEN_INFO_URL = "https://platform-home.qianwenai.com/tool/user/info.json";
const QWEN_HOME_API_URL = "https://platform-home.qianwenai.com/data/api.json";
const QWEN_API_URL = "https://cn-beijing-cs-data.qianwenai.com/data/api.json";
const QWEN_REFERER = "https://platform.qianwenai.com/home/analytics/token-plan/individual?region=cn-beijing";
const QWEN_API_USAGE = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage";
const QWEN_API_SUB = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/subscription";
const QWEN_API_QUOTA_CONFIG = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/quota-config";
const QWEN_API_ADDONS = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/addon/list";
const QWEN_API_MODELS = "zeldaHttp.dashscopeModel./zelda/api/v1/modelCenter/listTokenPlanModels";
const QWEN_API_TELEMETRY = "zeldaEasy.bailian-telemetry.platform-model.getModelMonitorDataWithOss";
const QWEN_COMMODITY_SOLO = "sfm_tokenplansolo_public_cn";
const QWEN_COMMODITY_ADDON = "sfm_tokenplansoloaddon_public_cn";
const QWEN_SPEC_NAMES: Record<string, string> = { lite: "Lite", essential: "Essential", standard: "Standard", pro: "Pro", max: "Max" };
const QWEN_CAPABILITY_LABELS: Record<string, string> = {
  TG: "文本生成", Reasoning: "推理模型", VU: "视觉理解", IG: "图片生成", VG: "视频生成",
  ASR: "语音识别", TTS: "语音合成", "Realtime-Chatting": "实时对话", "Function-Calling": "工具调用", FC: "工具调用",
  Embedding: "向量嵌入", Rerank: "重排序", WebSearch: "联网搜索",
};

function qwenPayload(raw: any): any {
  const candidates = [raw?.DataV2?.data?.data, raw?.data?.DataV2?.data?.data, raw?.DataV2?.data, raw?.data, raw];
  return candidates.find((x) => x && typeof x === "object" && !Array.isArray(x)) ?? {};
  }

function qwenLocalizedText(v: any): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string") {
    const s = v.trim();
    if (!s) return undefined;
    if (s.startsWith("{")) {
      try { return qwenLocalizedText(JSON.parse(s)); } catch { return s; }
    }
    return s;
  }
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    const chosen = o["zh-CN"] ?? o["zh_CN"] ?? o.zh ?? o["en-US"] ?? o.en ?? Object.values(o)[0];
    return typeof chosen === "string" && chosen.trim() ? chosen.trim() : undefined;
  }
  return undefined;
}

function qwenStatusText(code: string | undefined): string | undefined {
  if (!code) return undefined;
  const c = code.toUpperCase();
  const map: Record<string, string> = { VALID: "生效中", ACTIVE: "生效中", NORMAL: "生效中", EXPIRED: "已过期", INVALID: "已失效", CLOSED: "已关闭", RELEASED: "已释放" };
  return map[c] ?? code;
}

function qwenApiErrorText(res: any): string {
  const env = res?.env ?? res;
  const d = res?.data ?? {};
  return String(env?.message ?? env?.msg ?? env?.errorMsg ?? d?.message ?? d?.msg ?? d?.errorMsg ?? env?.errorCode ?? d?.errorCode ?? "未知错误");
}

async function qwenCookie(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const cookie = normalizeConsoleCookie(requireSecret(record), "千问控制台");
  const nowMs = () => (ctx.now instanceof Date ? ctx.now.getTime() : Date.now());
  const headers = { accept: "application/json, text/plain, */*", cookie, origin: "https://platform.qianwenai.com", referer: QWEN_REFERER };
  const infoRes = await httpRequest(QWEN_INFO_URL + "?_t=" + nowMs(), {
    method: "GET", headers: { accept: "application/json, text/plain, */*", cookie, referer: QWEN_REFERER }, timeoutMs: timeout(ctx),
  }, ctx.fetchImpl);
  if (!infoRes.ok) {
    throw describeHttpError(infoRes, "千问控制台", infoRes.status === 401 || infoRes.status === 403 ? "千问控制台登录状态已失效，请重新登录 platform.qianwenai.com 并复制新的 Cookie。" : undefined);
  }
  const env = infoRes.data?.env ?? infoRes.data;
  if (env && env.successResponse === false) {
    throw new ProviderError("auth", "读取千问控制台信息失败：" + qwenApiErrorText(infoRes.data));
  }
  const secToken = String(infoRes.data?.data?.secToken ?? "").trim();
  if (!secToken) throw new ProviderError("auth", "千问控制台登录状态已失效（未获取到 secToken），请重新登录 platform.qianwenai.com 并复制新的 Cookie。");
  const callApi = async (api: string, data?: Record<string, unknown>): Promise<any> => {
    const params = {
      Api: api,
      Data: {
        ...(data ?? {}),
        cornerstoneParam: { domain: "platform.qianwenai.com", consoleSite: "QIANWENAI", console: "ONE_CONSOLE", xsp_lang: "zh-CN", protocol: "V2", productCode: "p_efm" },
      },
      V: "1.0",
    };
    const qs = new URLSearchParams({ product: "sfm_bailian", action: "BroadScopeAspnGateway", _t: String(nowMs()), api }).toString();
    const body = new URLSearchParams({ product: "sfm_bailian", action: "BroadScopeAspnGateway", sec_token: secToken, region: "cn-beijing", params: JSON.stringify(params), api }).toString();
    const res = await httpRequest(QWEN_API_URL + "?" + qs, {
      method: "POST",
      headers: { ...headers, "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache, no-store, max-age=0", pragma: "no-cache" },
      body, timeoutMs: timeout(ctx),
    }, ctx.fetchImpl);
    if (!res.ok) {
      throw describeHttpError(res, "千问控制台", res.status === 401 || res.status === 403 ? "千问控制台登录状态已失效，请重新登录后复制新的 Cookie。" : undefined);
    }
    const raw = res.data ?? {};
    const e = raw.env ?? raw;
    const code = e?.code !== undefined ? String(e.code) : raw.code !== undefined ? String(raw.code) : "";
    const okCode = code === "" || code === "200" || code === "0";
    if (e?.successResponse === false || raw.successResponse === false || !okCode) {
      const msg = qwenApiErrorText(raw);
      if (/notlog|nologin|login|unauth|401/i.test(msg + " " + JSON.stringify(e?.errorCode ?? raw.errorCode ?? ""))) {
        throw new ProviderError("auth", "千问控制台登录状态已失效，请重新登录 platform.qianwenai.com 并复制新的 Cookie。");
      }
      throw new ProviderError("auth", "千问控制台接口调用失败：" + msg, { hint: "请确认该账号已订阅千问 Token Plan（个人版），且 Cookie 从 platform.qianwenai.com 复制。" });
    }
    return raw.data ?? raw;
  };
  const safeCall = async (api: string, data?: Record<string, unknown>): Promise<any | null> => {
    try { return await callApi(api, data); } catch { return null; }
  };

  // Token Plan 用量窗口：未订阅套餐时接口可能报错或返回空，不阻断余额读取。
  let usageRaw: any = null;
  let usageErrorMessage = "";
  try {
    usageRaw = await callApi(QWEN_API_USAGE);
  } catch (err) {
    usageErrorMessage = err instanceof Error ? err.message : "读取 Token Plan 用量失败";
  }
  const parsed = usageRaw ? parseQwenUsage(usageRaw, { ratio: true }) : null;

  // 阿里云 BSS 账户可用余额（与千问控制台「余额」一致）
  let balance: Money | undefined;
  let balanceErrorMessage = "";
  try {
    const balAction = "GetBillingAccountAvailableAmount";
    const balQs = new URLSearchParams({ product: "BssOpenAPI-V3", action: balAction, _t: String(nowMs()) }).toString();
    const balBody = new URLSearchParams({ product: "BssOpenAPI-V3", action: balAction, sec_token: secToken, region: "cn-beijing", params: "{}" }).toString();
    const balRes = await httpRequest(QWEN_HOME_API_URL + "?" + balQs, {
      method: "POST",
      headers: { ...headers, "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache, no-store, max-age=0", pragma: "no-cache" },
      body: balBody, timeoutMs: timeout(ctx),
    }, ctx.fetchImpl);
    if (!balRes.ok) throw describeHttpError(balRes, "千问余额");
    const raw = balRes.data ?? {};
    const e = raw.env ?? raw;
    const code = e?.code !== undefined ? String(e.code) : raw.code !== undefined ? String(raw.code) : "";
    if (raw.successResponse === false || e?.successResponse === false || (code !== "" && code !== "200" && code !== "0")) {
      throw new ProviderError("upstream", "千问余额接口返回错误：" + qwenApiErrorText(raw));
    }
    const bd = raw.data ?? e?.data ?? raw;
    const amount = num(bd?.AvailableAmount);
    if (amount === undefined) throw new ProviderError("parse", "千问余额接口未返回可用余额。");
    balance = { amount, currency: String(bd?.Currency || "CNY") };
  } catch (err) {
    balanceErrorMessage = err instanceof Error ? err.message : "读取千问余额失败";
  }
  if (!parsed && !balance) {
    throw new ProviderError("parse", "千问控制台未返回 Token Plan 额度窗口，也未读取到账户余额。" + (usageErrorMessage || balanceErrorMessage ? "（" + (balanceErrorMessage || usageErrorMessage) + "）" : "可能未订阅个人版 Token Plan，或接口字段已调整。"));
  }

  // 计算控制台同样的北京时间 7 天窗口（endTime 为次日 0 点）
  const DAY = 86400000;
  const OFF = 8 * 3600000;
  const nowVal = nowMs();
  const endLocal = Math.floor((nowVal + OFF) / DAY) * DAY + DAY;
  const endTime = endLocal - OFF;
  const startTime = endTime - 7 * DAY;

  const [subRaw, cfgRaw, addonRaw, modelsRaw, teleRaw] = await Promise.all([
    safeCall(QWEN_API_SUB, { commodityCode: QWEN_COMMODITY_SOLO }),
    safeCall(QWEN_API_QUOTA_CONFIG),
    safeCall(QWEN_API_ADDONS, { commodityCode: QWEN_COMMODITY_ADDON, status: ["ACTIVE"], pageNum: 1, pageSize: 20 }),
    safeCall(QWEN_API_MODELS, { input: { pageNo: 1, pageSize: 100, edition: "PERSONAL" } }),
    safeCall(QWEN_API_TELEMETRY, {
      reqDTO: {
        productMode: "TokenPlanPersonal",
        startTime,
        endTime,
        step: 86400,
        metricFilters: [{ aggMethod: "sum", metricName: "model_usage" }],
      },
    }),
  ]);

  // 订阅详情
  const sd = qwenPayload(subRaw);
  const specCode = String(sd?.specCode ?? "").trim();
  const specName = specCode ? QWEN_SPEC_NAMES[specCode] ?? specCode.charAt(0).toUpperCase() + specCode.slice(1) : undefined;
  const startAt = toIso(sd?.startTime);
  const endAt = toIso(sd?.endTime);
  const renewAt = endAt;
  const remainingDays = num(sd?.remainingDays);
  const autoRenew = typeof sd?.autoRenewFlag === "boolean" ? sd.autoRenewFlag : undefined;
  const statusCode = sd?.status !== undefined ? String(sd.status) : undefined;
  const statusText = qwenStatusText(statusCode);
  const planName = "千问 Token Plan" + (specName ? " " + specName : "");

  // 套餐上限配置
  let quotaConfig: NonNullable<TokenPlanDetail["quotaConfig"]> | undefined;
  if (cfgRaw) {
    const cfg = qwenPayload(cfgRaw);
    const tiers: { specCode: string; fiveHour?: number; monthly?: number }[] = [];
    if (cfg && typeof cfg === "object") {
      for (const [key, value] of Object.entries(cfg)) {
        if (key === "addon_quota" || !value || typeof value !== "object") continue;
        const v = value as any;
        const five = num(v.five_hour ?? v.fiveHour);
        const monthly = num(v.monthly);
        if (five !== undefined && monthly !== undefined) tiers.push({ specCode: key, fiveHour: five, monthly });
      }
      const activeKey = specCode && (cfg as any)[specCode] ? specCode : "standard";
      const active = (cfg as any)[activeKey] ?? {};
      const addonQuota = (cfg as any).addon_quota ?? {};
      quotaConfig = {
        specCode: specCode || undefined,
        specName,
        fiveHour: num(active.five_hour ?? active.fiveHour),
        monthly: num(active.monthly),
        addonExtraBundle: num(addonQuota.extrabundle ?? addonQuota.extraBundle),
        tiers: tiers.length ? tiers : undefined,
      };
    }
  }

  // 加油包列表
  let addons: TokenPlanAddon[] | undefined;
  let addonTotal: number | undefined;
  if (addonRaw) {
    const ad = qwenPayload(addonRaw);
    const items: any[] = Array.isArray(ad?.items) ? ad.items : Array.isArray(ad?.list) ? ad.list : [];
    addonTotal = num(ad?.total) ?? items.length;
    addons = items.map((it) => {
      const total = num(it.totalCredits ?? it.total_credits ?? it.total ?? it.quota ?? it.totalQuota ?? it.extrabundle);
      const used = num(it.usedCredits ?? it.used_credits ?? it.used ?? it.usedQuota);
      const remaining = num(it.remainingCredits ?? it.remaining_credits ?? it.remain ?? it.remainCredits ?? it.balance) ?? (total !== undefined && used !== undefined ? Math.max(0, total - used) : undefined);
      const idRaw = it.addonId ?? it.id ?? it.instanceCode ?? it.instanceId ?? it.commodityCode;
      return {
        id: idRaw !== undefined ? String(idRaw) : undefined,
        name: String(it.name ?? it.addonName ?? it.planName ?? it.title ?? it.commodityName ?? it.commodity_code ?? "Token Plan 加油包"),
        status: it.status !== undefined ? String(it.status) : it.instanceStatus !== undefined ? String(it.instanceStatus) : it.statusDesc !== undefined ? String(it.statusDesc) : undefined,
        totalCredits: total,
        usedCredits: used,
        remainingCredits: remaining,
        startAt: toIso(it.startTime ?? it.start_time ?? it.createTime ?? it.gmtCreate ?? it.effectiveTime),
        expireAt: toIso(it.endTime ?? it.end_time ?? it.expireTime ?? it.expiredTime ?? it.expire_at),
        note: it.note ?? it.description,
      } satisfies TokenPlanAddon;
    });
  }

  // 支持模型目录
  let models: TokenPlanModel[] | undefined;
  let modelTotal: number | undefined;
  if (modelsRaw) {
    const md = qwenPayload(modelsRaw);
    const list: any[] = Array.isArray(md?.list) ? md.list : Array.isArray(md?.items) ? md.items : [];
    modelTotal = num(md?.total) ?? list.length;
    models = list.map((m) => {
      const id = String(m.modelId ?? m.id ?? m.name ?? "");
      const caps: string[] | undefined = Array.isArray(m.capabilities)
        ? m.capabilities.map((c: unknown) => {
            const code = String(c);
            return QWEN_CAPABILITY_LABELS[code] ?? code;
          })
        : undefined;
      return {
        id,
        name: qwenLocalizedText(m.name) ?? id,
        provider: m.provider !== undefined ? String(m.provider) : undefined,
        capabilities: caps,
        description: qwenLocalizedText(m.description),
        badgeLabel: m.badgeLabel !== undefined && m.badgeLabel !== null && m.badgeLabel !== "" ? String(m.badgeLabel) : undefined,
        badgeDescription: qwenLocalizedText(m.badgeDescription ?? m.badgeDesc),
        isNew: m.isNew === true || m.is_new === true,
        editions: Array.isArray(m.editions) ? m.editions.map(String) : undefined,
      } satisfies TokenPlanModel;
    });
  }

  // 近 7 天用量遥测
  let dailyUsage: TokenPlanDailyPoint[] | undefined;
  let usageUnit: string | undefined;
  if (teleRaw) {
    const td = qwenPayload(teleRaw);
    const origin: any[] = Array.isArray(td?.originData) ? td.originData : [];
    const byTs = new Map<number, TokenPlanDailyPoint>();
    for (const series of origin) {
      const kind = String(series?.labels?.usage_type ?? "");
      const unit = series?.labels?.unit;
      if (!usageUnit && unit) usageUnit = String(unit);
      const key: keyof TokenPlanDailyPoint | null = kind === "total_tokens" ? "total" : kind === "input_tokens" ? "input" : kind === "output_tokens" ? "output" : kind === "image_tokens" ? "image" : kind === "cached_tokens" ? "cached" : null;
      if (!key) continue;
      for (const pt of Array.isArray(series?.points) ? series.points : []) {
        const ts = num(pt?.timestamp);
        const val = num(pt?.value);
        if (ts === undefined || val === undefined) continue;
        const ms = ts < 1e12 ? ts * 1000 : ts;
        // 控制台遥测以 16:00Z（北京时间次日 0 点）作为当天桶的端点，最后一桶正好等于 endTime
        if (ms <= startTime || ms > endTime) continue;
        let row = byTs.get(ms);
        if (!row) {
          row = { date: new Date(ms).toISOString().slice(0, 10) };
          byTs.set(ms, row);
        }
        row[key] = (row[key] ?? 0) + val;
      }
    }
    dailyUsage = [...byTs.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, row]) => row);
    // 若只有输入/输出没有 total，补一个 total
    if (dailyUsage.length) {
      for (const row of dailyUsage) {
        if (row.total === undefined && (row.input !== undefined || row.output !== undefined)) row.total = (row.input ?? 0) + (row.output ?? 0);
      }
    }
  }

  const notes: string[] = [];
  let tokenPlan: TokenPlanDetail | undefined;
  if (parsed) {
    const monthlyQuota = parsed.quotas.find((q) => q.id === "monthly");
    const usedCredits = monthlyQuota?.used ?? parsed.monthlyUsed;
    const totalCredits = monthlyQuota?.limit ?? parsed.monthlyTotal;
    const remainingCredits = totalCredits !== undefined && usedCredits !== undefined ? Math.max(0, totalCredits - usedCredits) : undefined;
    const usedPct = monthlyQuota?.usedPct;
    const remainingPct = usedPct !== undefined ? Math.max(0, 100 - usedPct) : totalCredits && usedCredits !== undefined ? Math.max(0, 100 - (usedCredits / totalCredits) * 100) : undefined;
    tokenPlan = {
      region: "cn-beijing",
      edition: "个人版",
      instanceCode: sd?.instanceCode !== undefined ? String(sd.instanceCode) : undefined,
      status: statusText,
      statusCode,
      specCode: specCode || undefined,
      specName,
      startAt,
      endAt,
      remainingDays,
      autoRenew,
      updatedAt: nowIso(ctx),
      remainingCredits,
      usedCredits,
      totalCredits,
      remainingPct,
      usedPct,
      resetAt: monthlyQuota?.resetAt,
      quotaConfig,
      addons,
      addonTotal,
      dailyUsage,
      usageUnit,
      models,
      modelTotal,
    };
    if (remainingDays !== undefined) notes.push("套餐剩余 " + remainingDays + " 天。");
    if (usedCredits !== undefined && totalCredits !== undefined && totalCredits > 0) {
      notes.push("本月已用 " + Math.round(usedCredits * 100) / 100 + " / " + totalCredits + " Credits。");
    }
  } else {
    notes.push("未查询到千问 Token Plan 套餐（未订阅或接口未返回额度窗口）。");
  }
  if (balance) notes.push("账户可用余额 " + balance.amount + " " + balance.currency + "。");
  return baseSnapshot(ctx, "千问 Token Plan 控制台接口", {
    plan: parsed ? { id: specCode || undefined, name: planName, source: "api", renewAt } : undefined,
    quotas: parsed ? parsed.quotas : [], balance, notes, tokenPlan,
  });
}

// ── Aliyun fund account balance ─────────────────────────────────────────────
async function aliyun(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const secret = requireSecret(record);
  const accessKeyId = record.meta.accessKeyId?.trim();
  if (!accessKeyId) throw new ProviderError("config", "请填写阿里云 Access Key ID（与 Access Key Secret 成对使用）。");
  const req = await signAliyunRequest({
    accessKeyId, accessKeySecret: secret, securityToken: record.meta.securityToken?.trim() || undefined,
    action: "GetFundAccountAvailableAmount", version: "2023-09-30", endpoint: ALIYUN_BALANCE_ENDPOINT, now: ctx.now,
  });
  const res = await httpRequest(req.url, { method: "POST", headers: { ...req.headers, Accept: "application/json" }, body: req.body || undefined, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) {
    const err = describeHttpError(res, "阿里云");
    if (err.code === "auth") err.message = "阿里云认证失败：AccessKey 无效或没有查询资金账户的权限（bss:DescribeAccountBalance）。";
    throw err;
  }
  const data = res.data;
  if (data?.Code && data.Code !== "Success" && !data.data) {
    throw new ProviderError("upstream", "阿里云返回错误：" + data.Code + (data.Message ? " - " + data.Message : ""));
  }
  const body = data?.data ?? data;
  const rawAmount = body?.AvailableAmount;
  const amount = typeof rawAmount === "number" || (typeof rawAmount === "string" && /^-?\d+(\.\d+)?$/.test(rawAmount.trim())) ? Number(rawAmount) : undefined;
  if (amount === undefined || !Number.isFinite(amount)) throw new ProviderError("parse", "阿里云未返回可用的账户余额。");
  const currency = ["CNY", "USD", "EUR"].includes(String(body?.Currency)) ? String(body.Currency) : "CNY";
  return baseSnapshot(ctx, "阿里云资金账户余额接口（BSS）", {
    balance: { amount, currency },
    plan: { name: "阿里云资金账户", source: "api" },
    notes: ["可用额度取自阿里云 BSS 资金账户（GetFundAccountAvailableAmount），含信用额度与代金券抵扣后的可用金额。"],
  });
}

// ── Baidu Qianfan Token Plan (console cookie) ───────────────────────────────
function normalizeConsoleCookie(raw: string, label: string): string {
  const s = raw.trim().replace(/^cookie\s*:\s*/i, "").trim();
  if (!s) throw new ProviderError("config", label + " Cookie 为空。");
  if (s.length > 16384) throw new ProviderError("config", label + " Cookie 过长，请只复制必需项。");
  if (/[\r\n\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)) throw new ProviderError("config", label + " Cookie 包含非法换行或控制字符，请粘贴单行 Cookie。");
  const parts = s.split(";").map((p) => p.trim()).filter(Boolean);
  if (!parts.length || !parts.every((p) => /^[^=\s;]+=[^;]*$/.test(p))) {
    throw new ProviderError("config", label + " Cookie 格式不正确，应为 name=value; name2=value2 的形式。");
  }
  return parts.join("; ");
}

async function baiduQianfan(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const cookie = normalizeConsoleCookie(requireSecret(record), "百度智能云控制台");
  const res = await httpRequest("https://console.bce.baidu.com/api/qianfan/charge/tokenPlanPersonal/resource", {
    headers: { cookie, accept: "application/json", "X-Requested-With": "XMLHttpRequest" }, timeoutMs: timeout(ctx),
  }, ctx.fetchImpl);
  if (res.status === 401 || res.status === 403 || (res.status >= 300 && res.status < 400)) {
    throw new ProviderError("auth", "百度智能云登录状态已过期，请重新登录控制台并复制新的 Cookie。");
  }
  if (!res.ok) throw describeHttpError(res, "百度智能云千帆");
  const data = res.data;
  const code = num(data?.code) ?? data?.code;
  if (data?.message?.redirect || code === 401 || code === 403 || code === "401" || code === "403") {
    throw new ProviderError("auth", "百度智能云登录状态已过期，请重新登录控制台并复制新的 Cookie。");
  }
  if (data?.success !== true) {
    throw new ProviderError("upstream", "百度智能云返回失败：" + (data?.msg || data?.message?.message || data?.message || "未知错误"));
  }
  const items: any[] = Array.isArray(data?.result?.items) ? data.result.items : [];
  const now = (ctx.now ?? new Date()).getTime();
  const expiry = (row: any) => isoFromShanghai(row.expiresAt);
  const active = items.filter((row) => {
    if (!row || row.resourceStatus === "Released") return false;
    const exp = expiry(row);
    return !exp || new Date(exp).getTime() > now;
  });
  const row = active.find((r) => ["credit", "token", undefined, ""].includes(r.billingMode)) ?? active[0];
  if (!row) throw new ProviderError("parse", "未找到生效中的百度千帆 Token Plan 资源。");
  const credit = row.billingMode === "credit";
  const total = credit ? firstFinite(row.totalCredits, row.total) : firstFinite(row.totalTokens, row.total);
  const used = credit ? firstFinite(row.usedCredits, row.used) : firstFinite(row.usedTokens, row.used);
  if (total === undefined || total <= 0 || used === undefined) throw new ProviderError("parse", "百度千帆 Token Plan 未返回用量明细。");
  const quotas: QuotaWindow[] = [{
    id: "plan", label: credit ? "积分额度" : "Token 额度", kind: credit ? "credits" : "tokens",
    category: "monthly", windowLabel: "套餐周期",
    usedPct: clampPct((used / total) * 100), used, limit: total,
    note: "套餐到期时间 " + (expiry(row) ?? "未知"),
  }];
  const usageStr = typeof row.usage === "string" ? row.usage : typeof row.usageText === "string" ? row.usageText : undefined;
  const notes: string[] = [];
  if (usageStr) notes.push("原始用量：" + usageStr);
  if (row.billingMode) notes.push("计费模式：" + (credit ? "积分" : "Token"));
  return baseSnapshot(ctx, "百度智能云千帆控制台接口", {
    plan: {
      name: String(row.planName || row.resourceName || row.planType || (credit ? "千帆 Token Plan（积分）" : "千帆 Token Plan")),
      source: "api", renewAt: expiry(row),
      id: row.planType || row.resourceType,
    },
    quotas, notes,
  });
}

// ── Xiaomi MiMo Token Plan ──────────────────────────────────────────────────
async function mimo(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const raw = requireSecret(record);
  const cleaned = raw.trim().replace(/^(cookie|set-cookie)\s*:\s*/i, "").replace(/[\r\n]+/g, " ").replace(/^"|"$/g, "");
  const parts = cleaned.split(";").map((p) => p.trim()).filter(Boolean);
  const jar: Record<string, string> = {};
  for (const p of parts) {
    const m = p.match(/^([^\s=]+)=([^;]*)$/);
    if (!m || !m[2]) throw new ProviderError("config", "MiMo Cookie 格式不正确，需包含 userId 与 serviceToken 两项（name=value; 分隔）。");
    jar[m[1]] = m[2];
  }
  if (!jar.userId || !jar.serviceToken) {
    throw new ProviderError("config", "MiMo Cookie 缺少 userId 或 serviceToken，请从 mimo.mi.com 请求头复制完整的 Cookie。");
  }
  const cookie = "userId=" + jar.userId + "; serviceToken=" + jar.serviceToken + (jar["mimo-user-id"] ? "; mimo-user-id=" + jar["mimo-user-id"] : "");
  const headers = { cookie, accept: "application/json" };
  const base = "https://mimo.mi.com/platform/api/v1";
  const usageRes = await httpRequest(base + "/tokenPlan/usage", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!usageRes.ok) throw describeHttpError(usageRes, "MiMo", usageRes.status === 401 || usageRes.status === 403 ? "MiMo Cookie 已失效，请重新登录 mimo.mi.com 并复制新的 Cookie。" : undefined);
  const ur = usageRes.data?.data ?? usageRes.data;
  const items: any[] = Array.isArray(ur?.monthUsage?.items) ? ur.monthUsage.items : Array.isArray(ur?.usage?.items) ? ur.usage.items : Array.isArray(ur?.items) ? ur.items : Array.isArray(ur?.root?.items) ? ur.root.items : [];
  if (!items.length) throw new ProviderError("parse", "MiMo 未返回 Token Plan 用量明细。");
  const quotas: QuotaWindow[] = [];
  let planName = "MiMo Token Plan";
  let periodEnd: string | undefined;
  let expired = false;
  let partial = false;
  const detailRes = await httpRequest(base + "/tokenPlan/detail", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl).catch(() => null);
  if (detailRes && detailRes.ok) {
    const d = detailRes.data?.data ?? detailRes.data;
    if (d?.planCode) planName = "MiMo " + String(d.planCode);
    if (d?.expired === true) expired = true;
    periodEnd = isoFromShanghai(d?.currentPeriodEnd);
  } else partial = true;
  let seenPlan = false;
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const name = String(it.name ?? "");
    const limit = firstFinite(it.limit, it.total);
    const used = firstFinite(it.used);
    const pctRaw = num(it.percent);
    let usedPct: number | undefined;
    if (limit !== undefined && limit > 0 && used !== undefined) usedPct = clampPct((used / limit) * 100);
    else if (pctRaw !== undefined) usedPct = clampPct(pctRaw <= 1 ? pctRaw * 100 : pctRaw);
    if (usedPct === undefined) continue;
    if (name === "month_total_token" || name === "plan_total_token" || (!seenPlan && quotas.length === 0 && !name)) {
      seenPlan = true;
      quotas.unshift({
        id: "plan", label: "Token Plan 月度额度", windowLabel: "每月", kind: "tokens", category: "monthly", windowSeconds: 2592000,
        usedPct, used, limit, resetAt: periodEnd, note: "当前套餐周期至 " + (periodEnd ? periodEnd.slice(0, 10) : "未知"),
      });
    } else if (name === "compensation_total_token") {
      quotas.push({ id: "compensation", label: "补偿 Token", kind: "tokens", category: "addon", usedPct, used, limit, note: "因故障补偿的 Token 额度" });
    } else {
      quotas.push({ id: name ? "item_" + name.replace(/[^a-z0-9_]+/gi, "_") : "item_" + quotas.length, label: name || "其他 Token 额度", kind: "tokens", category: "addon", usedPct, used, limit });
    }
  }
  if (!quotas.length) throw new ProviderError("parse", "MiMo 未返回可识别的 Token 窗口。");
  const notes: string[] = [];
  if (expired) notes.push("当前 Token Plan 已过期。");
  if (partial) notes.push("套餐详情接口暂时不可用，到期时间可能缺失。");
  let balance: Money | undefined;
  const breakdown: { label: string; amount: number }[] = [];
  const balanceRes = await httpRequest(base + "/balance", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl).catch(() => null);
  if (balanceRes && balanceRes.ok) {
    const b = balanceRes.data?.data ?? balanceRes.data;
    const amount = firstFinite(b?.balance, b?.cashBalance);
    if (amount !== undefined) {
      const cur = String(b?.currency ?? "CNY");
      balance = { amount, currency: ["CNY", "USD", "EUR", "HKD"].includes(cur) ? cur : "CNY" };
      const gift = firstFinite(b?.giftBalance);
      if (gift !== undefined && gift !== 0) breakdown.push({ label: "赠送余额", amount: gift });
    }
  }
  return baseSnapshot(ctx, "小米 MiMo 控制台接口", {
    status: partial ? "partial" : "ok",
    plan: { name: planName, source: "api", renewAt: periodEnd },
    quotas, balance, balanceBreakdown: breakdown.length ? breakdown : undefined, notes,
  });
}

// ── TokenRhythm wallet ──────────────────────────────────────────────────────
async function tokenRhythm(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const raw = requireSecret(record);
  let trimmed = raw.trim().replace(/^cookie\s*:\s*/i, "").replace(/[\r\n]+/g, " ");
  let cookie: string;
  let bearer: string | undefined;
  if (trimmed.includes("=")) {
    const m = trimmed.match(/(?:^|;\s*)tr_session=([^;]+)/);
    const val = m ? m[1] : trimmed;
    cookie = trimmed.includes("tr_session=") ? trimmed : "tr_session=" + trimmed;
    if (val.startsWith("sess_")) bearer = val;
  } else {
    cookie = "tr_session=" + trimmed;
    if (trimmed.startsWith("sess_")) bearer = trimmed;
  }
  const headers: Record<string, string> = { cookie, accept: "application/json" };
  if (bearer) headers.authorization = "Bearer " + bearer;
  const res = await httpRequest("https://tokenrhythm.studio/api/wallet/summary", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "TokenRhythm", res.status === 401 || res.status === 403 ? "TokenRhythm 会话已失效，请重新登录后复制新的 tr_session Cookie。" : undefined);
  const root = res.data?.data ?? res.data;
  const available = firstFinite(root?.availableBalanceCny, root?.available_balance_cny, root?.balanceCny, root?.balance_cny, root?.availableBalance);
  if (available === undefined) throw new ProviderError("parse", "TokenRhythm 未返回钱包余额。");
  const frozen = firstFinite(root?.frozenBalanceCny, root?.frozen_balance_cny, root?.frozenBalance);
  const expiring = firstFinite(root?.expiringBalanceCny, root?.expiring_balance_cny, root?.expiringBalance);
  const nextExpiryAt = toIso(root?.nextExpiryAt ?? root?.next_expiry_at);
  const breakdown: { label: string; amount: number }[] = [];
  if (frozen !== undefined && frozen > 0) breakdown.push({ label: "冻结余额", amount: frozen });
  if (expiring !== undefined && expiring > 0) breakdown.push({ label: "即将到期", amount: expiring });
  const notes: string[] = [];
  if (frozen !== undefined && frozen > 0) notes.push("另有冻结余额 ¥" + frozen.toFixed(2) + "。");
  if (expiring !== undefined && expiring > 0) {
    notes.push("有 ¥" + expiring.toFixed(2) + " 额度即将到期" + (nextExpiryAt ? "（" + nextExpiryAt.slice(0, 10) + "）" : "") + "。");
  }
  return baseSnapshot(ctx, "TokenRhythm 钱包接口", {
    balance: { amount: available, currency: "CNY" },
    balanceBreakdown: breakdown.length ? breakdown : undefined,
    plan: { name: "TokenRhythm 钱包", source: "api" },
    notes,
  });
}

// ── Factory (Droid) ─────────────────────────────────────────────────────────
async function factory(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const headers: Record<string, string> = {
    authorization: "Bearer " + key,
    "x-client-version": "0.231.0",
    "x-factory-client": "cli",
    accept: "application/json",
  };
  const orgId = record.meta.orgId?.trim();
  if (orgId) {
    if (!/^[A-Za-z0-9_.:-]{1,128}$/.test(orgId)) throw new ProviderError("config", "Factory 组织 ID（orgId）格式不正确。");
    headers["x-factory-org-id"] = orgId;
  }
  const res = await httpRequest("https://api.factory.ai/api/billing/limits", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "Factory");
  const limits = res.data?.limits;
  if (!limits || typeof limits !== "object") throw new ProviderError("parse", "Factory 未返回额度限额。");
  const now = (ctx.now ?? new Date()).getTime();
  const quotas: QuotaWindow[] = [];
  const windowSpecs: Array<[string, string, string, string, "short" | "weekly" | "monthly", number]> = [
    ["fiveHour", "5h", "5 小时窗口", "5 小时", "short", 18000],
    ["weekly", "7d", "7 天窗口", "7 天", "weekly", 604800],
    ["monthly", "monthly", "月度额度", "每月", "monthly", 2592000],
  ];
  for (const [poolKey, poolLabel] of [["standard", "Standard"], ["core", "Core"]] as const) {
    const pool = limits[poolKey];
    if (!pool || typeof pool !== "object") continue;
    for (const [winKey, id, label, wl, cat, ws] of windowSpecs) {
      const w = pool[winKey];
      if (!w || typeof w !== "object") continue;
      const pct = num(w.usedPercent ?? w.used_percent);
      if (pct === undefined || pct < 0 || pct > 100) continue;
      const resetAt = toIso(w.windowEnd ?? w.window_end ?? w.resetAt) ?? (() => {
        const sec = firstFinite(w.secondsRemaining, w.seconds_remaining);
        return sec !== undefined && sec >= 0 ? new Date(now + sec * 1000).toISOString() : undefined;
      })();
      quotas.push({
        id: poolKey === "core" ? "core_" + id : id, label: label.replace("窗口", poolLabel + " 窗口").replace("月度额度", poolLabel + " 月度额度").replace("7 天窗口", "7 天 " + poolLabel + " 窗口").replace("5 小时窗口", "5 小时 " + poolLabel + " 窗口"),
        windowLabel: wl, kind: "requests", category: cat, windowSeconds: ws, usedPct: clampPct(pct), resetAt, pool: poolLabel,
      });
    }
  }
  if (!quotas.length) throw new ProviderError("parse", "Factory 未返回可用的额度窗口。");
  return baseSnapshot(ctx, "Factory billing/limits 接口", {
    plan: { name: "Factory (Droid)", source: "api" },
    quotas,
    notes: ["Standard 与 Core 为 Factory 的两套额度池，分别展示。"],
  });
}

// ── Cline ───────────────────────────────────────────────────────────────────
async function cline(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const res = await httpRequest("https://api.cline.bot/api/v1/users/me/plan/usage-limits", {
    headers: { Authorization: "Bearer " + key, accept: "application/json" }, timeoutMs: timeout(ctx),
  }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "Cline");
  const root = res.data?.data ?? res.data;
  const limits: any[] = Array.isArray(root?.limits) ? root.limits : [];
  const quotas: QuotaWindow[] = [];
  const map: Record<string, { id: string; label: string; wl: string; cat: "short" | "weekly" | "monthly"; ws: number }> = {
    five_hour: { id: "5h", label: "5 小时窗口", wl: "5 小时", cat: "short", ws: 18000 },
    weekly: { id: "7d", label: "7 天窗口", wl: "7 天", cat: "weekly", ws: 604800 },
    monthly: { id: "monthly", label: "月度额度", wl: "每月", cat: "monthly", ws: 2592000 },
  };
  for (const lim of limits) {
    if (!lim || typeof lim !== "object") continue;
    const spec = map[String(lim.type ?? "")];
    if (!spec) continue;
    const pct = num(lim.percentUsed ?? lim.percent_used);
    if (pct === undefined) continue;
    quotas.push({ ...spec, kind: "requests", usedPct: clampPct(pct), resetAt: toIso(lim.resetsAt ?? lim.resets_at) });
  }
  if (!quotas.length) throw new ProviderError("parse", "Cline 未返回可识别的用量限额窗口。");
  const planName = root?.planName || root?.plan?.name || "Cline";
  return baseSnapshot(ctx, "Cline 用量限额接口", { plan: { name: String(planName), source: "api" }, quotas });
}

// ── Ollama Cloud ────────────────────────────────────────────────────────────
async function ollama(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const res = await httpRequest("https://ollama.com/api/balance", { headers: { Authorization: "Bearer " + key, accept: "application/json" }, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "Ollama");
  const d = res.data ?? {};
  const inc = d.included ?? {};
  const pur = d.purchased ?? {};
  const balanceUsd = num(inc.balance_usd ?? inc.balanceUsd);
  const allowance = num(inc.allowance_usd ?? inc.allowanceUsd);
  const purchased = num(pur.balance_usd ?? pur.balanceUsd);
  const quotas: QuotaWindow[] = [];
  const sess = inc.session ?? {};
  const remS = num(sess.remaining_percent ?? sess.remainingPercent);
  if (remS !== undefined && remS >= 0 && remS <= 100) {
    quotas.push({ id: "session", label: "5 小时会话额度", windowLabel: "5 小时", kind: "requests", category: "short", windowSeconds: 18000, usedPct: clampPct(100 - remS), resetAt: toIso(sess.resets_at ?? sess.resetsAt) });
  }
  const wk = inc.weekly ?? {};
  const remW = num(wk.remaining_percent ?? wk.remainingPercent);
  if (remW !== undefined && remW >= 0 && remW <= 100) {
    quotas.push({ id: "weekly", label: "每周额度", windowLabel: "每周", kind: "requests", category: "weekly", windowSeconds: 604800, usedPct: clampPct(100 - remW), resetAt: toIso(wk.resets_at ?? wk.resetsAt) });
  }
  if (allowance !== undefined && allowance > 0 && balanceUsd !== undefined) {
    quotas.unshift({
      id: "monthly", label: "月度额度", windowLabel: "每月", kind: "credits", category: "monthly", windowSeconds: 2592000,
      usedPct: clampPct((1 - balanceUsd / allowance) * 100), used: Math.max(0, allowance - balanceUsd), limit: allowance, unit: "USD",
      resetAt: toIso(inc.period?.until ?? inc.period?.resets_at),
    });
  }
  if (balanceUsd === undefined && purchased === undefined && !quotas.length) throw new ProviderError("parse", "Ollama 未返回余额信息。");
  const breakdown: { label: string; amount: number }[] = [];
  if (balanceUsd !== undefined) breakdown.push({ label: "订阅包含额度", amount: balanceUsd });
  if (purchased !== undefined && purchased > 0) breakdown.push({ label: "额外购买额度", amount: purchased });
  const notes: string[] = [];
  if (purchased !== undefined && purchased > 0) notes.push("另有额外购买额度 $" + purchased.toFixed(2) + "，不受订阅周期重置影响。");
  return baseSnapshot(ctx, "Ollama Cloud 余额接口", {
    balance: { amount: balanceUsd ?? purchased ?? 0, currency: "USD" },
    balanceBreakdown: breakdown.length ? breakdown : undefined,
    plan: { name: "Ollama Cloud", source: "api" }, quotas, notes,
  });
}

// ── OpenKodo ────────────────────────────────────────────────────────────────
async function openKodo(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const res = await httpRequest("https://api.openkodo.dev/api/plugin/usage", { headers: { Authorization: "Bearer " + key, accept: "application/json" }, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "OpenKodo");
  const d = res.data ?? {};
  if (d.api_version !== 1) throw new ProviderError("parse", "OpenKodo 返回了不支持的接口版本（api_version=" + String(d.api_version) + "）。");
  const quotas: QuotaWindow[] = [];
  const p5 = num(d.window_5h_used_pct);
  if (p5 !== undefined) quotas.push({ id: "5h", label: "5 小时窗口", windowLabel: "5 小时", kind: "requests", category: "short", windowSeconds: 18000, usedPct: clampPct(p5), resetAt: toIso(d.resets_5h_at) });
  const p7 = num(d.window_7d_used_pct);
  if (p7 !== undefined) quotas.push({ id: "7d", label: "7 天窗口", windowLabel: "7 天", kind: "requests", category: "weekly", windowSeconds: 604800, usedPct: clampPct(p7), resetAt: toIso(d.resets_7d_at) });
  const pm = num(d.plan_used_pct);
  if (pm !== undefined) quotas.push({ id: "monthly", label: "周期额度", windowLabel: "周期", kind: "requests", category: "monthly", usedPct: clampPct(pm), resetAt: toIso(d.period_end) });
  const micros = num(d.credits_remaining_micros);
  const balanceAmount = micros !== undefined ? Math.round(micros) / 1e6 : undefined;
  if (balanceAmount === undefined && !quotas.length) throw new ProviderError("parse", "OpenKodo 未返回可识别的用量数据。");
  return baseSnapshot(ctx, "OpenKodo 用量接口", {
    balance: balanceAmount !== undefined ? { amount: balanceAmount, currency: "USD" } : undefined,
    plan: { name: "OpenKodo", source: "api" }, quotas,
  });
}

// ── CommandCode ─────────────────────────────────────────────────────────────
async function commandCode(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const key = requireSecret(record);
  const base = "https://api.commandcode.ai/alpha";
  const headers = { Authorization: "Bearer " + key, accept: "application/json" };
  const res = await httpRequest(base + "/billing/credits", { headers, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
  if (!res.ok) throw describeHttpError(res, "CommandCode");
  const d = res.data ?? {};
  const root = d.data && typeof d.data === "object" ? { ...d, ...d.data } : d;
  const windowLimits = root.windowLimits ?? root.window_limits ?? {};
  const quotas: QuotaWindow[] = [];
  const nameMap: Record<string, { id: string; label: string; wl?: string; cat: "short" | "weekly" | "monthly" | "other"; ws?: number }> = {
    fiveHour: { id: "5h", label: "5 小时窗口", wl: "5 小时", cat: "short", ws: 18000 },
    five_hour: { id: "5h", label: "5 小时窗口", wl: "5 小时", cat: "short", ws: 18000 },
    weekly: { id: "7d", label: "7 天窗口", wl: "7 天", cat: "weekly", ws: 604800 },
    monthly: { id: "monthly", label: "月度额度", wl: "每月", cat: "monthly", ws: 2592000 },
  };
  if (windowLimits && typeof windowLimits === "object") {
    for (const [k, w] of Object.entries<any>(windowLimits)) {
      if (!w || typeof w !== "object") continue;
      const cap = num(w.cap) ?? num(w.limit);
      const used = num(w.used);
      if (cap === undefined || cap <= 0 || used === undefined) continue;
      const spec = nameMap[k] ?? { id: k.replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase(), label: k, cat: "other" as const };
      quotas.push({ ...spec, kind: "requests", usedPct: clampPct((used / cap) * 100), used, limit: cap, resetAt: toIso(w.resetAt ?? w.reset_at) });
    }
  }
  const credits = root.credits ?? {};
  const monthlyCredits = num(credits.monthlyCredits ?? credits.monthly_credits);
  const purchasedCredits = num(credits.purchasedCredits ?? credits.purchased_credits);
  const freeCredits = num(credits.freeCredits ?? credits.free_credits);
  let planId: string | undefined;
  const notes: string[] = [];
  // Best-effort: enrich monthly window with billing-period spend.
  try {
    const subRes = await httpRequest(base + "/billing/subscriptions", { headers, timeoutMs: 8000 }, ctx.fetchImpl);
    if (subRes.ok) {
      const sd = subRes.data?.data ?? subRes.data ?? {};
      planId = sd.planId ? String(sd.planId) : undefined;
      const periodStart = toIso(sd.currentPeriodStart);
      const periodEnd = toIso(sd.currentPeriodEnd);
      if (periodStart && periodEnd && monthlyCredits !== undefined) {
        const startMs = new Date(periodStart).getTime();
        const usRes = await httpRequest(base + "/usage/summary?since=" + encodeURIComponent(periodStart), { headers, timeoutMs: 8000 }, ctx.fetchImpl);
        if (usRes.ok) {
          const ud = usRes.data?.data ?? usRes.data ?? {};
          const totalCost = firstFinite(ud.totalCost, ud.total_cost);
          const uStart = toIso(ud.periodStart ?? ud.period_start) ?? periodStart;
          const pool = (totalCost ?? 0) + monthlyCredits + (purchasedCredits ?? 0) + (freeCredits ?? 0);
          if (totalCost !== undefined && pool > 0 && Math.abs(new Date(uStart).getTime() - startMs) < 60000) {
            const usedPct = clampPct((totalCost / pool) * 100);
            const existing = quotas.find((q) => q.id === "monthly");
            const q: QuotaWindow = {
              id: "monthly", label: "本月额度", windowLabel: "计费周期", kind: "credits", category: "monthly",
              usedPct, used: totalCost, limit: pool, resetAt: periodEnd,
              note: "本周期已消耗 $" + totalCost.toFixed(2) + " / 额度池 $" + pool.toFixed(2),
            };
            if (existing) Object.assign(existing, q); else quotas.unshift(q);
          }
        }
      }
    }
  } catch { /* enrichment is optional */ }
  if (monthlyCredits === undefined && !quotas.length) throw new ProviderError("parse", "CommandCode 未返回额度信息。");
  const breakdown: { label: string; amount: number }[] = [];
  if (purchasedCredits !== undefined && purchasedCredits > 0) breakdown.push({ label: "额外购买 Credits", amount: purchasedCredits });
  if (freeCredits !== undefined && freeCredits > 0) breakdown.push({ label: "赠送 Credits", amount: freeCredits });
  return baseSnapshot(ctx, "CommandCode 账单接口", {
    balance: monthlyCredits !== undefined ? { amount: monthlyCredits, currency: "USD" } : undefined,
    balanceBreakdown: breakdown.length ? breakdown : undefined,
    plan: { id: planId, name: planId ? "CommandCode " + planId : "CommandCode", source: "api" },
    quotas, notes,
  });
}


export async function refreshConnection(record: ConnectionRecord, ctx: AdapterContext = {}): Promise<UsageSnapshot> {
const VOLC_ACTIONS: Record<string, string> = { coding: "GetCodingPlanUsage", agent: "GetAgentPlanAFPUsage" };

function volcWindowLabel(raw: string): string {
  const key = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (key === "5h" || key === "5hour" || key === "fivehour") return "5 小时";
  if (key === "daily" || key === "day" || key === "24h") return "每日";
  if (key === "weekly" || key === "week") return "每周";
  if (key === "monthly" || key === "month") return "每月";
  if (key === "session" || key === "current") return "当前会话";
  return raw || "套餐";
}

function parseVolcengineUsage(data: any): { planId: string; planName: string; quotas: QuotaWindow[] } | null {
  const root = data && typeof data === "object" ? data : {};
  const result = root.Result && typeof root.Result === "object" ? root.Result : root;
  const quotas: QuotaWindow[] = [];
  const afpWindows: Array<[string, string, string]> = [
    ["AFPFiveHour", "afp-5h", "5 小时额度"],
    ["AFPWeekly", "afp-weekly", "每周额度"],
    ["AFPMonthly", "afp-monthly", "每月额度"],
  ];
  for (const [key, id, label] of afpWindows) {
    const item = result[key];
    if (!item || typeof item !== "object") continue;
    const limit = num(item.Quota);
    const used = num(item.Used);
    const resetMs = num(item.ResetTime);
    const usedPct = limit && limit > 0 ? clampPct(((used ?? 0) / limit) * 100) : used && used > 0 ? 100 : 0;
    const q: QuotaWindow = {
      id,
      label,
      kind: limit !== undefined ? "credits" : "percent",
      usedPct,
      resetAt: resetMs && resetMs > 0 ? toIso(resetMs) : undefined,
    };
    if (limit !== undefined) q.limit = limit;
    if (used !== undefined) q.used = used;
    if (limit !== undefined) q.unit = "Credits";
    quotas.push(q);
  }
  if (quotas.length) {
    return { planId: "agent-plan", planName: "火山方舟 Agent Plan", quotas };
  }
  const usage = Array.isArray(result.QuotaUsage) ? result.QuotaUsage : [];
  for (let i = 0; i < usage.length; i++) {
    const item = usage[i];
    if (!item || typeof item !== "object") continue;
    const rawLevel = String(item.Level ?? item.level ?? "plan");
    const usedPct = clampPct(num(item.Percent ?? item.percent) ?? 0);
    const resetSec = num(item.ResetTimestamp ?? item.resetTimestamp ?? item.ResetTime);
    quotas.push({
      id: `coding-${i}-${rawLevel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      label: `${volcWindowLabel(rawLevel)}额度`,
      kind: "percent",
      usedPct,
      resetAt: resetSec && resetSec > 0 ? toIso(resetSec) : undefined,
    });
  }
  if (quotas.length) {
    return { planId: "coding-plan", planName: "火山方舟 Coding Plan", quotas };
  }
  return null;
}

async function volcengine(record: ConnectionRecord, ctx: AdapterContext): Promise<UsageSnapshot> {
  const rawSecret = requireSecret(record);
  let accessKeyId = record.meta.accessKeyId?.trim() ?? "";
  let accessKeySecret = rawSecret;
  if (!accessKeyId && rawSecret.includes(":")) {
    const idx = rawSecret.indexOf(":");
    accessKeyId = rawSecret.slice(0, idx).trim();
    accessKeySecret = rawSecret.slice(idx + 1).trim();
  }
  if (!accessKeyId || !accessKeySecret) {
    throw new ProviderError("config", "缺少火山方舟 AccessKey ID / AccessKey Secret，请在连接中填写 AccessKey ID 并重新粘贴 Secret。", { hint: "在火山引擎控制台「访问控制 → 密钥管理」创建 AK/SK，并确认已开通方舟 Coding Plan 或 Agent Plan。" });
  }
  const requested = (record.meta.planType ?? "auto").trim().toLowerCase();
  const order = requested === "coding" ? ["coding"] : requested === "agent" ? ["agent"] : ["coding", "agent"];
  const region = record.meta.region?.trim() || VOLCENGINE_ARK_REGION;
  let lastError: unknown;
  for (const type of order) {
    const signed = await signVolcengineRequest({ accessKeyId, accessKeySecret, action: VOLC_ACTIONS[type], region, now: ctx.now });
    const res = await httpRequest(signed.url, { method: signed.method, headers: signed.headers, body: signed.body, timeoutMs: timeout(ctx) }, ctx.fetchImpl);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        lastError = new ProviderError("auth", "火山方舟认证失败：AccessKey 无效、已禁用或没有读取套餐用量的权限。", { status: res.status, hint: (res.text || "").slice(0, 200) || undefined });
        break;
      }
      lastError = describeHttpError(res, "火山方舟");
      continue;
    }
    const apiError = res.data?.ResponseMetadata?.Error;
    if (apiError && typeof apiError === "object") {
      const code = String(apiError.Code ?? apiError.code ?? "Error");
      const message = String(apiError.Message ?? apiError.message ?? "");
      const authLike = /auth|credential|signature|accessdenied|forbidden|unauthorized/i.test(code);
      lastError = new ProviderError(authLike ? "auth" : "upstream", `火山方舟返回错误 ${code}${message ? "：" + message.slice(0, 180) : ""}`);
      if (authLike) break;
      continue;
    }
    const parsed = parseVolcengineUsage(res.data);
    if (!parsed) {
      lastError = new ProviderError("parse", "火山方舟未返回可识别的套餐额度，可能当前账号未订阅 Coding Plan / Agent Plan 或接口已调整。");
      continue;
    }
    return baseSnapshot(ctx, `火山方舟 ${parsed.planName} 用量接口`, {
      plan: { id: parsed.planId, name: parsed.planName, source: "api" },
      quotas: parsed.quotas,
      notes: [
        "额度来自火山方舟 AK/SK 调用的套餐用量接口；不包含按量计费账单余额。",
        type === "agent" ? "使用 Agent Plan 额度接口（5 小时 / 每周 / 每月）。" : "使用 Coding Plan 额度接口（窗口由官方 Level 返回）。",
      ],
    });
  }
  throw lastError ?? new ProviderError("parse", "火山方舟额度查询失败。");
}


  if (record.authMode === "manual") return manualSnapshot(record, ctx);
  switch (record.providerId) {
    case "deepseek": return record.authMode === "cookie" ? deepseekCookie(record, ctx) : deepseek(record, ctx);
    case "moonshot": return moonshot(record, ctx);
    case "kimi-code": return kimiCode(record, ctx);
    case "siliconflow": return siliconflow(record, ctx);
    case "openrouter": return openrouter(record, ctx);
    case "zhipu": return zhipu(record, ctx);
    case "openai-api": return openaiApi(record, ctx);
    case "anthropic-api": return anthropicApi(record, ctx);
    case "xai": return xai(record, ctx);
    case "copilot": return copilot(record, ctx);
    case "codex": return codex(record, ctx);
    case "claude-code": return claudeCode(record, ctx);
    case "minimax": return minimax(record, ctx);
    case "qwen": return record.authMode === "cookie" ? qwenCookie(record, ctx) : record.authMode === "apikey" ? qwenAk(record, ctx) : qwenCli(record, ctx);
    case "aliyun": return aliyun(record, ctx);
    case "baidu-qianfan": return baiduQianfan(record, ctx);
    case "mimo": return mimo(record, ctx);
    case "volcengine": return volcengine(record, ctx);
    case "tokenrhythm": return tokenRhythm(record, ctx);
    case "factory": return factory(record, ctx);
    case "cline": return cline(record, ctx);
    case "ollama": return ollama(record, ctx);
    case "openkodo": return openKodo(record, ctx);
    case "commandcode": return commandCode(record, ctx);
    default:
      throw new ProviderError("unsupported", `暂不支持自动查询${getProvider(record.providerId).name}，请使用手动记账。`);
  }
}
