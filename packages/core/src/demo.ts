import type { AppData, ConnectionRecord, HistoryPoint, RadarData, Settings, UsageSnapshot } from "./types";
import { dayKey, uid } from "./format";
import { defaultSettings } from "./defaults";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function buildDemoData(now: Date = new Date(), base: Partial<Settings> = {}): AppData {
  const rand = rng(20261231);
  const iso = (d: Date) => d.toISOString();
  const daysAgo = (n: number, h = 10) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, h, 15 + Math.floor(rand() * 30));
  const at = iso(daysAgo(0, 9));
  const settings: Settings = { ...defaultSettings(), ...base, onboarded: true };
  settings.monthlyBudget = base.monthlyBudget && base.monthlyBudget > 0 ? base.monthlyBudget : 800;
  settings.lowBalanceCny = base.lowBalanceCny && base.lowBalanceCny > 0 ? base.lowBalanceCny : 50;
  const dsDaily = Array.from({ length: 30 }, (_, idx) => {
    const i = 29 - idx;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    return { date: dayKey(d), cost: Number((0.4 + rand() * 3.6).toFixed(2)), currency: "CNY" as const, tokens: Math.round(120000 + rand() * 1800000), requests: Math.round(8 + rand() * 60) };
  });
  const qwenDaily = Array.from({ length: 7 }, (_, idx) => {
    const i = 6 - idx;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    return { date: dayKey(d), total: Math.round(180000 + rand() * 900000), input: Math.round(120000 + rand() * 500000), output: Math.round(30000 + rand() * 220000) };
  });
  const currentMonthCost = dsDaily.filter((p) => p.date.slice(0, 7) === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`).reduce((a, b) => a + b.cost, 0);
  const todayCost = dsDaily.find((p) => p.date === dayKey(now))?.cost ?? 0;
  const todayTokens = dsDaily.find((p) => p.date === dayKey(now))?.tokens ?? 0;
  const connections: ConnectionRecord[] = [
    {
      id: "demo_deepseek", providerId: "deepseek", authMode: "apikey", label: "DeepSeek 主力", secret: "sk-demo-deepseek-000000", enabled: true, addedAt: iso(daysAgo(42)), lastSyncAt: at, meta: {},
      snapshot: {
        fetchedAt: at, status: "ok", balance: { amount: 24.93, currency: "CNY" }, balanceBreakdown: [{ label: "赠送余额", amount: 4.5 }, { label: "充值余额", amount: 20.43 }],
        plan: { name: "API 按量付费", source: "api" },
        spend: { today: Number(todayCost.toFixed(2)), month: Number(currentMonthCost.toFixed(2)), currency: "CNY", label: "DeepSeek 平台消费金额" },
        tokens: { today: todayTokens, month: dsDaily.reduce((a, b) => a + (b.tokens ?? 0), 0) },
        dailyUsage: dsDaily,
        sourceLabel: "DeepSeek 平台官网用量", confidence: "live", notes: ["消费节奏与每日用量来自 platform.deepseek.com 官网接口。"],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_qwen", providerId: "qwen", authMode: "cookie", label: "通义千问 Qwen", secret: "demo-cookie", enabled: true, addedAt: iso(daysAgo(34)), lastSyncAt: at, meta: {},
      snapshot: {
        fetchedAt: at, status: "ok", balance: { amount: 12.34, currency: "CNY" }, plan: { name: "千问 Token Plan Lite", source: "api" },
        quotas: [{ id: "monthly", label: "月度额度", windowLabel: "计费周期", kind: "credits", category: "monthly", usedPct: 5.54, used: 1108.53, limit: 20000, resetAt: new Date(now.getFullYear(), now.getMonth() + 1, 0, 0, 0).toISOString(), note: "剩余 18,891.47 Credits" }],
        tokenPlan: {
          region: "cn-beijing", edition: "个人版 · Lite 套餐", instanceCode: "sfm_tokenplansolo_public_cn-demo01", status: "生效中", specCode: "lite", specName: "千问 Token Plan Lite",
          startAt: new Date(now.getTime() - 3 * 86400000).toISOString(), endAt: new Date(now.getFullYear(), now.getMonth() + 1, 0, 0, 0).toISOString(), remainingDays: 28, autoRenew: false,
          updatedAt: at, remainingCredits: 18891.47, usedCredits: 1108.53, totalCredits: 20000, remainingPct: 94.5, usedPct: 5.54,
          resetAt: new Date(now.getFullYear(), now.getMonth() + 1, 0, 0, 0).toISOString(), usageUnit: "Credits",
          quotaConfig: { specCode: "lite", specName: "个人版 · Lite 套餐", fiveHour: 700, monthly: 20000, addonExtraBundle: 20000, tiers: [] },
          addons: [], addonTotal: 20000, dailyUsage: qwenDaily, models: [], modelTotal: 0,
        },
        sourceLabel: "千问控制台 Token Plan 接口", confidence: "live", notes: [],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_kimi", providerId: "kimi-code", authMode: "apikey", label: "Kimi Code 套餐", secret: "sk-demo-kimi-000000", enabled: true, addedAt: iso(daysAgo(36)), lastSyncAt: at, meta: { region: "cn" },
      snapshot: {
        fetchedAt: at, status: "ok", plan: { name: "Moderato", source: "api" },
        quotas: [
          { id: "session", label: "5 小时", kind: "percent", usedPct: 38, windowSeconds: 18000, resetAt: new Date(now.getTime() + 2.4 * 3600 * 1000).toISOString() },
          { id: "weekly", label: "每周", kind: "percent", usedPct: 62, windowSeconds: 604800, resetAt: new Date(now.getTime() + 3.6 * 86400 * 1000).toISOString() },
          { id: "monthly", label: "每月总额", kind: "percent", usedPct: 47, windowSeconds: 2592000, resetAt: new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0).toISOString() },
        ],
        sourceLabel: "Kimi Code 接口", confidence: "live", notes: ["本月总额度中 Kimi Code 已用 47%（与其他功能共享月度池）。"],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_zhipu", providerId: "zhipu", authMode: "apikey", label: "智谱 GLM Coding", secret: "demo-zhipu-000000", enabled: true, addedAt: iso(daysAgo(30)), lastSyncAt: at, meta: { region: "cn" },
      alert: { quotaWarnPct: 80, resetBeforeMinutes: 30 },
      snapshot: {
        fetchedAt: at, status: "ok", plan: { name: "GLM Coding Pro", source: "api" },
        quotas: [
          { id: "glm_tokens", label: "5 小时", kind: "tokens", usedPct: 84, windowSeconds: 18000, resetAt: new Date(now.getTime() + 1.3 * 3600 * 1000).toISOString() },
          { id: "glm_weekly", label: "每周", kind: "tokens", usedPct: 41, windowSeconds: 604800, resetAt: new Date(now.getTime() + 4.2 * 86400 * 1000).toISOString() },
        ],
        sourceLabel: "智谱 GLM 官方额度接口", confidence: "live", notes: [],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_openrouter", providerId: "openrouter", authMode: "apikey", label: "OpenRouter 备用", secret: "sk-or-v1-demo-000000", enabled: true, addedAt: iso(daysAgo(50)), lastSyncAt: at, meta: {},
      snapshot: {
        fetchedAt: at, status: "ok", balance: { amount: 23.6, currency: "USD" }, spend: { total: 18.42, currency: "USD", label: "累计消耗" },
        plan: { name: "按量付费", source: "api" },
        quotas: [{ id: "key_limit", label: "当前 Key 限额", kind: "credits", usedPct: 46, used: 9.2, limit: 20, remaining: 10.8, note: "Key 限额是账户余额之上的额外上限" }],
        sourceLabel: "OpenRouter 官方接口", confidence: "live", notes: [],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_claude", providerId: "claude-code", authMode: "local", label: "Claude Max 5×", secret: "demo-cookie", enabled: true, addedAt: iso(daysAgo(28)), lastSyncAt: at, meta: { subscriptionType: "max" },
      snapshot: {
        fetchedAt: at, status: "ok", plan: { name: "Claude Max", source: "api" },
        quotas: [
          { id: "five_hour", label: "5 小时", kind: "percent", usedPct: 28, windowSeconds: 18000, resetAt: new Date(now.getTime() + 3.1 * 3600 * 1000).toISOString() },
          { id: "seven_day", label: "每周", kind: "percent", usedPct: 71, windowSeconds: 604800, resetAt: new Date(now.getTime() + 2.2 * 86400 * 1000).toISOString() },
          { id: "seven_day_sonnet", label: "每周 · Sonnet", kind: "percent", usedPct: 58, windowSeconds: 604800, resetAt: new Date(now.getTime() + 2.2 * 86400 * 1000).toISOString() },
        ],
        sourceLabel: "Claude Code OAuth 用量接口", confidence: "live", notes: ["额度来自 Claude Code 当前登录的订阅账号，不包含 Anthropic API 按量计费。"],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_codex", providerId: "codex", authMode: "local", label: "Codex Plus", secret: "demo-codex-token", enabled: true, addedAt: iso(daysAgo(20)), lastSyncAt: at, meta: { accountId: "demo-account" },
      snapshot: {
        fetchedAt: at, status: "ok", plan: { name: "ChatGPT Plus", source: "api" },
        quotas: [
          { id: "primary", label: "5 小时", kind: "percent", usedPct: 52, windowSeconds: 18000, resetAt: new Date(now.getTime() + 4.2 * 3600 * 1000).toISOString() },
          { id: "secondary", label: "每周", kind: "percent", usedPct: 33, windowSeconds: 604800, resetAt: new Date(now.getTime() + 5.4 * 86400 * 1000).toISOString() },
        ],
        sourceLabel: "Codex 登录用量接口", confidence: "live", notes: [],
      } satisfies UsageSnapshot,
    },
    {
      id: "demo_chatgpt", providerId: "chatgpt", authMode: "manual", label: "ChatGPT Plus", enabled: true, addedAt: iso(daysAgo(45)), lastSyncAt: at, meta: {},
      manualPlan: { planId: "plus", name: "ChatGPT Plus", price: 20, currency: "USD", cycle: "monthly", renewAt: new Date(now.getTime() + 6 * 86400000).toISOString() },
      snapshot: { fetchedAt: at, status: "ok", plan: { id: "plus", name: "ChatGPT Plus", price: 20, currency: "USD", cycle: "monthly", renewAt: new Date(now.getTime() + 6 * 86400000).toISOString(), source: "manual" }, sourceLabel: "手动记账", confidence: "manual", notes: ["由你手动记录的 ChatGPT 订阅，不会自动向服务商查询。"] },
    },
    {
      id: "demo_cursor", providerId: "cursor", authMode: "manual", label: "Cursor Pro", enabled: true, addedAt: iso(daysAgo(25)), lastSyncAt: at, meta: {},
      manualPlan: { planId: "pro", name: "Cursor Pro", price: 20, currency: "USD", cycle: "monthly", renewAt: new Date(now.getTime() + 12 * 86400000).toISOString() },
      snapshot: { fetchedAt: at, status: "ok", plan: { id: "pro", name: "Cursor Pro", price: 20, currency: "USD", cycle: "monthly", renewAt: new Date(now.getTime() + 12 * 86400000).toISOString(), source: "manual" }, sourceLabel: "手动记账", confidence: "manual", notes: [] },
    },
    {
      id: "demo_minimax", providerId: "minimax", authMode: "apikey", label: "MiniMax 编程套餐", secret: "sk-demo-minimax-000000", enabled: true, addedAt: iso(daysAgo(15)), lastSyncAt: at, meta: { region: "cn" },
      alert: { lowBalance: 30, quotaWarnPct: 85 },
      snapshot: {
        fetchedAt: at, status: "ok",
        plan: { name: "MiniMax Coding Plan", price: 99, currency: "CNY", cycle: "monthly", renewAt: new Date(now.getTime() + 9 * 86400000).toISOString(), source: "api", note: "参考价，可自行修改" },
        quotas: [
          { id: "current_interval", label: "5 小时", kind: "percent", usedPct: 22, windowSeconds: 18000, resetAt: new Date(now.getTime() + 1.8 * 3600 * 1000).toISOString() },
          { id: "current_weekly", label: "每周", kind: "percent", usedPct: 57, windowSeconds: 604800, resetAt: new Date(now.getTime() + 2.6 * 86400 * 1000).toISOString() },
          { id: "monthly", label: "每月总额", kind: "percent", usedPct: 34, windowSeconds: 2592000, resetAt: new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0).toISOString() },
        ],
        sourceLabel: "MiniMax Token Plan 接口", confidence: "live", notes: ["剩余百分比已换算为已用百分比。"],
      } satisfies UsageSnapshot,
    },
  ];
  const history: HistoryPoint[] = [];
  let deepseekBal = 186;
  let openrouterBal = 28.4;
  for (let i = 44; i >= 0; i -= 1) {
    const d = daysAgo(i, 23);
    const dsSpend = 1.2 + rand() * 4.5;
    deepseekBal = Math.max(12, deepseekBal - dsSpend + (i % 15 === 0 ? 50 : 0));
    const orSpend = 0.3 + rand() * 1.1;
    openrouterBal = Math.max(6, openrouterBal - orSpend + (i % 18 === 0 ? 20 : 0));
    // 最后一天与当前快照余额对齐，避免趋势表与总览出现两个不同的「当前余额」
    const dsNow = i === 0 ? 24.93 : Number(deepseekBal.toFixed(2));
    const orNow = i === 0 ? 23.6 : Number(openrouterBal.toFixed(2));
    history.push({ id: uid("h"), connectionId: "demo_deepseek", providerId: "deepseek", at: iso(d), balance: { amount: dsNow, currency: "CNY" }, todaySpend: { amount: Number(dsSpend.toFixed(2)), currency: "CNY" } });
    history.push({ id: uid("h"), connectionId: "demo_openrouter", providerId: "openrouter", at: iso(d), balance: { amount: orNow, currency: "USD" }, todaySpend: { amount: Number(orSpend.toFixed(2)), currency: "USD" } });
    history.push({ id: uid("h"), connectionId: "demo_qwen", providerId: "qwen", at: iso(d), balance: { amount: 12.34, currency: "CNY" } });
    if (i < 15) {
      history.push({ id: uid("h"), connectionId: "demo_kimi", providerId: "kimi-code", at: iso(d), quotaSig: `${30 + Math.round(rand() * 40)}/${45 + Math.round(rand() * 25)}` });
      history.push({ id: uid("h"), connectionId: "demo_claude", providerId: "claude-code", at: iso(d), quotaSig: `${20 + Math.round(rand() * 30)}/${55 + Math.round(rand() * 30)}` });
    }
  }
  history.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const radar: RadarData = {
    fetchedAt: at,
    source: "demo",
    updatedAt: now.getTime() - 4 * 60000,
    expiresAt: now.getTime() + 26 * 60000,
    probability: { p24: 34, p48: 57, combined: false },
    global: { p24: 21, p48: 39 },
    announcement: { kind: "banked", at: now.getTime() - 32 * 60000, deadline: now.getTime() + 22 * 3600 * 1000, score: 72, strong: false },
    events: [
      { kind: "banked", at: now.getTime() - 32 * 60000 },
      { kind: "global", at: now.getTime() + 5.5 * 3600 * 1000 },
    ],
    feedCheckedAt: now.getTime() - 4 * 60000,
    xUrl: "https://x.com/thsottiaux",
  };
  return { version: 1, connections, history, settings, demo: true, radar };
}
