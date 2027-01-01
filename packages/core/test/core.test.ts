import { describe, expect, it } from "vitest";
import {
  buildDemoData, buildSeries, computeOverview, countdown, convert, createLocalBackend,
  displayAmountCny, formatMoney, formatNumber, formatPct, getProvider, maskedSecret,
  PROVIDERS, relativeTime, subscriptionList, systemAlerts, defaultSettings,
  evaluatePeak, peakStatusFor, PEAK_RULES, refreshConnection,
  parseStatusResponse, checkForUpdate, compareVersions, createPluginRegistrar, loadedToSummary,
  refreshStatusesWithPlugins, applyShowOffView, normalizeShowOff, cleanShowOffConfig,
  parseStatusHistory, statusHistoryUrl, incidentStatusLabel,
} from "../src/index";
import type { StorageLike } from "../src/index";

const NOW = new Date(2026, 11, 31, 18, 0, 0);

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value); },
    removeItem: (key) => { map.delete(key); },
  };
}

describe("providers", () => {
  it("ships a rich, duplicate-free provider catalog", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(21);
    const ids = PROVIDERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PROVIDERS) {
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.methods.length).toBeGreaterThan(0);
    }
    expect(getProvider("codex").fields?.some((f) => f.key === "accountId")).toBe(true);
    expect(getProvider("claude-code").methods).not.toContain("manual");
  });
});

describe("format", () => {
  it("converts currencies and formats values for display", () => {
    expect(convert(2, "USD", "CNY", 7.2)).toBeCloseTo(14.4);
    expect(formatMoney(256.34, "CNY", { decimals: 2 })).toBe("¥256.34");
    expect(formatMoney(123456789, "CNY", { compact: true })).toBe("¥1.23亿");
    expect(formatMoney(12345, "CNY", { compact: true })).toBe("¥1.2万");
    expect(formatMoney(10, "USD", { hide: true })).toBe("••••");
    expect(formatPct(49.4)).toBe("49%");
    expect(formatNumber(15000)).toBe("1.5万");
    expect(displayAmountCny(72, { ...defaultSettings(), currency: "USD", fxUSDCNY: 7.2 })).toBe("$10.00");
    expect(relativeTime(new Date(NOW.getTime() - 2 * 3600 * 1000).toISOString(), NOW)).toBe("2 小时前");
    expect(countdown(new Date(NOW.getTime() + 90 * 60 * 1000).toISOString(), NOW)).toBe("1 小时 30 分后");
  });
});

describe("demo data + analytics", () => {
  it("builds a coherent demo vault", () => {
    const demo = buildDemoData(NOW);
    expect(demo.connections).toHaveLength(10);
    expect(demo.settings.monthlyBudget).toBe(800);
    expect(demo.settings.lowBalanceCny).toBe(50);
    const overview = computeOverview(demo.connections, demo.settings);
    expect(overview.activeCount).toBe(10);
    expect(overview.totalBalanceCny).toBeCloseTo(207.19, 2);
    expect(overview.subscriptionMonthlyCny).toBeCloseTo(387, 1);
    expect(overview.budgetPct).toBeCloseTo(74.1, 0);
  });

  it("keeps subscription renewal dates in the future", () => {
    const demo = buildDemoData(NOW);
    const subs = subscriptionList(demo.connections, demo.settings);
    expect(subs).toHaveLength(3);
    for (const s of subs) {
      expect(new Date(s.renewAt!).getTime()).toBeGreaterThan(NOW.getTime());
    }
  });

  it("matches the last chart point with the live snapshot total", () => {
    const demo = buildDemoData(NOW);
    const overview = computeOverview(demo.connections, demo.settings);
    const series = buildSeries(demo.connections, demo.history, demo.settings, 30, NOW);
    expect(series).toHaveLength(30);
    expect(series[series.length - 1].balanceCny).toBeCloseTo(overview.totalBalanceCny, 2);
  });

  it("spend composition adds up to total spend on every day", () => {
    const demo = buildDemoData(NOW);
    const series = buildSeries(demo.connections, demo.history, demo.settings, 30, NOW);
    for (const point of series) {
      const sum = Object.values(point.byProvider).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(point.spendCny, 4);
    }
  });

  it("produces non-empty insights and alerts for the demo vault", () => {
    const demo = buildDemoData(NOW);
    const alerts = systemAlerts(demo.connections, demo.settings);
    expect(alerts.length).toBeGreaterThan(0);
  });

  it("detects Token Plan low percentage separately from recharge balance", () => {
    const demo = buildDemoData(NOW);
    const base = demo.connections.find((c) => c.providerId === "qwen")!;
    expect(base).toBeTruthy();
    const make = (balance: number, remainingPct: number) => {
      const clone = JSON.parse(JSON.stringify(base));
      clone.snapshot.balance = { amount: balance, currency: "CNY" };
      clone.snapshot.tokenPlan.remainingPct = remainingPct;
      clone.snapshot.tokenPlan.usedPct = 100 - remainingPct;
      clone.alert = undefined;
      return clone;
    };
    const settings = { ...demo.settings, lowBalanceCny: 50, tokenPlanAlertPct: 20 };
    const tpOnly = make(100, 15);
    const alerts1 = systemAlerts([tpOnly], settings);
    expect(alerts1.some((a) => a.id === `tp_${tpOnly.id}`)).toBe(true);
    expect(alerts1.some((a) => a.id === `low_${tpOnly.id}`)).toBe(false);
    expect(alerts1.find((a) => a.id === `tp_${tpOnly.id}`)!.body).toContain("15.0%");
    // 余额和 Token Plan 同时偏低时，两条告警分开产生
    const both = make(10, 10);
    const alerts2 = systemAlerts([both], settings);
    expect(alerts2.some((a) => a.id === `tp_${both.id}`)).toBe(true);
    expect(alerts2.some((a) => a.id === `low_${both.id}`)).toBe(true);
    expect(alerts2.find((a) => a.id === `low_${both.id}`)!.title).toContain("充值余额");
    // 关闭 Token Plan 百分比提醒不影响充值余额提醒
    const off = make(10, 5);
    const alerts3 = systemAlerts([off], { ...settings, tokenPlanAlertPct: 0 });
    expect(alerts3.some((a) => a.id === `tp_${off.id}`)).toBe(false);
    expect(alerts3.some((a) => a.id === `low_${off.id}`)).toBe(true);
    // 账户级覆盖优先于全局
    const custom = make(100, 15);
    custom.alert = { tokenPlanPct: 10 };
    expect(systemAlerts([custom], settings).some((a) => a.id === `tp_${custom.id}`)).toBe(false);
    custom.snapshot.tokenPlan.remainingPct = 8;
    expect(systemAlerts([custom], settings).some((a) => a.id === `tp_${custom.id}`)).toBe(true);
    custom.alert = { tokenPlanPct: null };
    expect(systemAlerts([custom], settings).some((a) => a.id === `tp_${custom.id}`)).toBe(false);
    // 概览风险计数和低余额计数相互独立
    const ov = computeOverview([make(100, 15), make(10, 90)], settings);
    expect(ov.lowBalanceCount).toBe(1);
    expect(ov.tokenPlanLowCount).toBe(1);
  });
});

describe("peak schedule", () => {
  it("computes DeepSeek official peak windows (Beijing weekdays, holidays off-peak) and Ollama", () => {
    const t = Date.parse("2026-12-31T12:16:00Z");
    // 北京时间周四 20:16：谷时，之后是元旦假期 + 周末，下一次高峰为 1/4 周一 09:00（01:00Z）
    const ds = peakStatusFor("deepseek", t);
    expect(ds).not.toBeNull();
    expect(ds!.inPeak).toBe(false);
    expect(ds!.label).toBe("谷时");
    expect(ds!.start).toBe(Date.parse("2026-12-31T10:00:00Z"));
    expect(ds!.end).toBe(Date.parse("2027-01-04T01:00:00Z"));
    // 北京时间周四 10:00：高峰 09:00–12:00
    const peak = peakStatusFor("deepseek", Date.parse("2026-12-31T02:00:00Z"));
    expect(peak!.inPeak).toBe(true);
    expect(peak!.start).toBe(Date.parse("2026-12-31T01:00:00Z"));
    expect(peak!.end).toBe(Date.parse("2026-12-31T04:00:00Z"));
    // 午间谷时 12:00–14:00
    const noon = peakStatusFor("deepseek", Date.parse("2026-12-31T05:00:00Z"));
    expect(noon!.inPeak).toBe(false);
    expect(noon!.start).toBe(Date.parse("2026-12-31T04:00:00Z"));
    expect(noon!.end).toBe(Date.parse("2026-12-31T06:00:00Z"));
    // 周六中午全天谷时
    const weekend = peakStatusFor("deepseek", Date.parse("2027-01-02T04:00:00Z"));
    expect(weekend!.inPeak).toBe(false);
    const ol = peakStatusFor("ollama", t);
    expect(ol!.inPeak).toBe(false);
    expect(ol!.end).toBe(Date.parse("2026-12-31T18:00:00Z"));
    const rules = PEAK_RULES.map((rule) => evaluatePeak(rule, t));
    expect(rules.every((s) => !!s && s.end > t && s.start <= t)).toBe(true);
  });
});

describe("qwen cookie adapter", () => {
  it("reads personal Token Plan usage and full plan details through console cookie APIs", async () => {
    const calls: Array<{ url: string; init: any }> = [];
    const ok = (data: unknown) => new Response(JSON.stringify({ successResponse: true, code: "200", data: { DataV2: { data: { data } } } }), { status: 200 });
    const fetchImpl = async (url: any, init: any) => {
      const u = String(url);
      calls.push({ url: u, init });
      if (u.includes("info.json")) {
        return new Response(JSON.stringify({ successResponse: true, data: { secToken: "sec-123" } }), { status: 200 });
      }
      if (u.includes("GetBillingAccountAvailableAmount")) {
        return new Response(JSON.stringify({ successResponse: true, code: "200", data: { AvailableAmount: "12.34", Currency: "CNY" } }), { status: 200 });
      }
      const body = decodeURIComponent(String(init?.body ?? "").replace(/\+/g, " "));
      if (body.includes("tokenplan/personal/api/v2/usage")) {
        return ok({
          per1MonthPercentage: 0.5, per1MonthUsedCredits: 500, per1MonthTotalCredits: 1000,
          per1MonthResetTime: Date.parse("2027-01-30T00:00:00Z"),
        });
      }
      if (body.includes("tokenplan/personal/api/v2/subscription")) {
        return ok({
          instanceCode: "inst-1", specCode: "lite", remainingDays: 29,
          startTime: Date.parse("2026-12-29T15:41:26Z"), endTime: Date.parse("2027-01-29T16:00:00Z"),
          autoRenewFlag: true, status: "VALID",
        });
      }
      if (body.includes("tokenplan/personal/api/v2/quota-config")) {
        return ok({ standard: { five_hour: 3000, monthly: 80000 }, addon_quota: { extrabundle: 20000 }, lite: { five_hour: 700, monthly: 20000 } });
      }
      if (body.includes("tokenplan/personal/api/v2/addon/list")) {
        return ok({ total: 1, items: [{ id: "addon-1", name: "Token Plan 加油包", status: "ACTIVE", totalCredits: 20000, usedCredits: 1000, remainingCredits: 19000, expireTime: Date.parse("2027-01-29T16:00:00Z") }] });
      }
      if (body.includes("listTokenPlanModels")) {
        return ok({ total: 1, list: [{ modelId: "qwen-max", name: JSON.stringify({ "zh-CN": "千问 Max", "en-US": "Qwen Max" }), provider: "qwen", capabilities: ["TG", "Reasoning"], editions: ["PERSONAL"], isNew: true, badgeLabel: "限时夜间4折" }] });
      }
      if (body.includes("getModelMonitorDataWithOss")) {
        const t1 = Date.parse("2026-12-30T16:00:00Z");
        const t2 = Date.parse("2026-12-31T16:00:00Z");
        return ok({ originData: [
          { labels: { unit: "tokens", usage_type: "total_tokens" }, points: [{ value: 100, timestamp: t1 }, { value: 200, timestamp: t2 }] },
          { labels: { unit: "tokens", usage_type: "input_tokens" }, points: [{ value: 80, timestamp: t1 }, { value: 150, timestamp: t2 }] },
          { labels: { unit: "tokens", usage_type: "output_tokens" }, points: [{ value: 20, timestamp: t1 }, { value: 50, timestamp: t2 }] },
        ] });
      }
      return ok({});
    };
    const snap = await refreshConnection({
      id: "q1", providerId: "qwen", authMode: "cookie", label: "千问", secret: "login_ticket=abc; cookie2=def", meta: {},
      enabled: true, addedAt: NOW.getTime(), createdAt: NOW.getTime(), updatedAt: NOW.getTime(),
    } as any, { fetchImpl: fetchImpl as any, now: NOW });
    expect(calls.length).toBe(8);
    expect(decodeURIComponent(calls[1].url)).toContain("tokenplan/personal/api/v2/usage");
    expect(String(calls[1].init.body)).toContain("sec_token=sec-123");
    expect(String(calls[1].init.body)).toContain("region=cn-beijing");
    expect(calls[1].init.headers.cookie).toBe("login_ticket=abc; cookie2=def");
    const monthly = snap.quotas?.find((w) => w.id === "monthly");
    expect(monthly?.usedPct).toBe(50);
    expect(monthly?.used).toBe(500);
    expect(monthly?.limit).toBe(1000);
    expect(monthly?.resetAt).toBe("2027-01-30T00:00:00.000Z");
    expect(snap.plan?.name).toBe("千问 Token Plan Lite");
    expect(snap.plan?.renewAt).toBe("2027-01-29T16:00:00.000Z");
    const tp = snap.tokenPlan!;
    expect(tp).toBeTruthy();
    expect(tp.status).toBe("生效中");
    expect(tp.instanceCode).toBe("inst-1");
    expect(tp.remainingDays).toBe(29);
    expect(tp.autoRenew).toBe(true);
    expect(snap.balance?.amount).toBe(12.34);
    expect(snap.balance?.currency).toBe("CNY");
    const balanceCall = calls.find((c) => c.url.includes("action=GetBillingAccountAvailableAmount"))!;
    expect(balanceCall).toBeTruthy();
    expect(String(balanceCall.init.body)).toContain("product=BssOpenAPI-V3");
    expect(String(balanceCall.init.body)).toContain("sec_token=sec-123");
    expect(tp.region).toBe("cn-beijing");
    expect(tp.edition).toBe("个人版");
    expect(tp.totalCredits).toBe(1000);
    expect(tp.usedCredits).toBe(500);
    expect(tp.remainingCredits).toBe(500);
    expect(tp.usedPct).toBe(50);
    expect(tp.remainingPct).toBe(50);
    expect(tp.quotaConfig).toMatchObject({ fiveHour: 700, monthly: 20000, addonExtraBundle: 20000 });
    expect(tp.quotaConfig?.tiers?.length).toBe(2);
    expect(tp.addons).toHaveLength(1);
    expect(tp.addons?.[0]).toMatchObject({ id: "addon-1", name: "Token Plan 加油包", totalCredits: 20000, remainingCredits: 19000 });
    expect(tp.addonTotal).toBe(1);
    expect(tp.models).toHaveLength(1);
    expect(tp.models?.[0]).toMatchObject({ id: "qwen-max", name: "千问 Max", capabilities: ["文本生成", "推理模型"], isNew: true, badgeLabel: "限时夜间4折" });
    expect(tp.dailyUsage).toEqual([
      { date: "2026-12-30", total: 100, input: 80, output: 20 },
      { date: "2026-12-31", total: 200, input: 150, output: 50 },
    ]);
    expect(tp.usageUnit).toBe("tokens");
  });

  it("still reads account balance when no Token Plan is subscribed", async () => {
    const fetchImpl = async (url: any, init: any) => {
      const u = String(url);
      if (u.includes("info.json")) {
        return new Response(JSON.stringify({ successResponse: true, data: { secToken: "sec-123" } }), { status: 200 });
      }
      if (u.includes("GetBillingAccountAvailableAmount")) {
        return new Response(JSON.stringify({ successResponse: true, code: "200", data: { AvailableAmount: 0, Currency: "CNY" } }), { status: 200 });
      }
      const body = decodeURIComponent(String(init?.body ?? "").replace(/\+/g, " "));
      if (body.includes("tokenplan/personal/api/v2/usage")) {
        return new Response(JSON.stringify({ successResponse: false, code: "400", message: "not subscribed" }), { status: 200 });
      }
      return new Response(JSON.stringify({ successResponse: true, code: "200", data: { DataV2: { data: { data: {} } } } }), { status: 200 });
    };
    const snap = await refreshConnection({
      id: "q2", providerId: "qwen", authMode: "cookie", label: "千问", secret: "login_ticket=abc", meta: {},
      enabled: true, addedAt: NOW.getTime(), createdAt: NOW.getTime(), updatedAt: NOW.getTime(),
    } as any, { fetchImpl: fetchImpl as any, now: NOW });
    expect(snap.balance).toEqual({ amount: 0, currency: "CNY" });
    expect(snap.tokenPlan).toBeUndefined();
    expect(snap.plan).toBeUndefined();
    expect(snap.quotas).toEqual([]);
    expect(snap.notes?.some((n) => n.includes("未查询到千问 Token Plan"))).toBe(true);
  });
});

describe("local backend", () => {

describe("volcengine ark adapter", () => {
  const rec = (meta: Record<string, string>) => ({
    id: "v1", providerId: "volcengine", authMode: "apikey", label: "火山方舟", secret: "secret-key", meta,
    enabled: true, addedAt: NOW.getTime(), createdAt: NOW.getTime(), updatedAt: NOW.getTime(),
  } as any);

  it("reads Coding Plan quota windows with a signed request", async () => {
    let seen: { url: string; init: any } | null = null;
    const fetchImpl = async (url: any, init: any) => {
      seen = { url: String(url), init };
      return new Response(JSON.stringify({ ResponseMetadata: { RequestId: "r1" }, Result: { QuotaUsage: [
        { Level: "5h", Percent: 25, ResetTimestamp: 1893456000 },
        { Level: "monthly", Percent: 60, ResetTimestamp: 1893542400 },
      ] } }), { status: 200 });
    };
    const snap = await refreshConnection(rec({ accessKeyId: "AKTEST" }), { fetchImpl: fetchImpl as any, now: NOW });
    expect(seen!.url).toContain("Action=GetCodingPlanUsage");
    expect(seen!.url).toContain("Version=2024-01-01");
    expect(seen!.init.method).toBe("POST");
    expect(seen!.init.headers.Authorization).toMatch(/^HMAC-SHA256 Credential=AKTEST\/\d{8}\/cn-beijing\/ark\/request, SignedHeaders=content-type;host;x-content-sha256;x-date, Signature=[0-9a-f]{64}$/);
    expect(seen!.init.headers["X-Content-Sha256"]).toHaveLength(64);
    expect(snap.plan?.name).toBe("火山方舟 Coding Plan");
    expect(snap.plan?.source).toBe("api");
    expect(snap.quotas).toHaveLength(2);
    expect(snap.quotas![0]).toMatchObject({ label: "5 小时额度", kind: "percent", usedPct: 25 });
    expect(snap.quotas![0].resetAt).toBe(new Date(1893456000 * 1000).toISOString());
    expect(snap.quotas![1]).toMatchObject({ label: "每月额度", usedPct: 60 });
  });

  it("falls back to Agent Plan windows when Coding Plan is not available", async () => {
    const actions: string[] = [];
    const fetchImpl = async (url: any) => {
      const action = new URL(String(url)).searchParams.get("Action") ?? "";
      actions.push(action);
      if (action === "GetCodingPlanUsage") {
        return new Response(JSON.stringify({ ResponseMetadata: { Error: { Code: "InvalidActionOrVersion", Message: "not subscribed" } } }), { status: 400 });
      }
      return new Response(JSON.stringify({ Result: {
        AFPFiveHour: { Quota: 1000, Used: 250, ResetTime: 1893456000 },
        AFPWeekly: { Quota: 10000, Used: 4000, ResetTime: 1893542400 },
        AFPMonthly: { Quota: 50000, Used: 10000, ResetTime: 1896134400 },
      } }), { status: 200 });
    };
    const snap = await refreshConnection(rec({ accessKeyId: "AKTEST", planType: "auto" }), { fetchImpl: fetchImpl as any, now: NOW });
    expect(actions).toEqual(["GetCodingPlanUsage", "GetAgentPlanAFPUsage"]);
    expect(snap.plan?.name).toBe("火山方舟 Agent Plan");
    expect(snap.quotas).toHaveLength(3);
    expect(snap.quotas![0]).toMatchObject({ label: "5 小时额度", kind: "credits", usedPct: 25, used: 250, limit: 1000, unit: "Credits" });
    expect(snap.quotas![1].usedPct).toBe(40);
    expect(snap.quotas![2].usedPct).toBe(20);
  });

  it("requires AccessKey ID when no AK/SK pair is embedded", async () => {
    await expect(refreshConnection(rec({}), { fetchImpl: (async () => { throw new Error("should not fetch"); }) as any, now: NOW }))
      .rejects.toMatchObject({ code: "config" });
  });
});

  it("hides secrets in views but can export them explicitly", async () => {
    const storage = memoryStorage();
    const backend = createLocalBackend({ storage, now: () => NOW });
    const view = await backend.importDemo();
    expect(view.connections).toHaveLength(10);
    let withSecret = 0;
    for (const c of view.connections) {
      expect((c as unknown as Record<string, unknown>).secret).toBeUndefined();
      if (c.hasSecret) {
        withSecret += 1;
        expect(c.secretHint).toContain("••");
        expect(c.secretHint).not.toContain("secret");
      }
    }
    expect(withSecret).toBeGreaterThan(0);
    const plain = JSON.parse(await backend.exportVault(false));
    expect(JSON.stringify(plain)).not.toContain("sk-demo-deepseek-000000");
    const withSecrets = JSON.parse(await backend.exportVault(true));
    expect(JSON.stringify(withSecrets)).toContain("sk-demo-deepseek-000000");
    const masked = maskedSecret("sk-demo-deepseek-000000");
    expect(masked).toContain("••");
    expect(masked).not.toBe("sk-demo-deepseek-000000");
  });

  it("adds manual subscriptions without touching the network", async () => {
    const storage = memoryStorage();
    const backend = createLocalBackend({
      storage,
      now: () => NOW,
      fetchImpl: (async () => { throw new Error("network must not be called"); }) as typeof fetch,
    });
    const view = await backend.addConnection({
      providerId: "chatgpt",
      authMode: "manual",
      label: "ChatGPT Plus",
      manualPlan: {
        planId: "plus", name: "ChatGPT Plus", price: 20, currency: "USD",
        cycle: "monthly", renewAt: new Date(NOW.getTime() + 5 * 86400000).toISOString(),
      },
    });
    expect(view.connections).toHaveLength(1);
    const subs = subscriptionList(view.connections as never, view.settings);
    expect(subs).toHaveLength(1);
    expect(subs[0].planName).toBe("ChatGPT Plus");
    expect(subs[0].monthlyCny).toBeCloseTo(144, 5);
    const refreshed = await backend.saveSettings({ currency: "USD", monthlyBudget: 1200 });
    expect(refreshed.settings.currency).toBe("USD");
    expect(refreshed.settings.monthlyBudget).toBe(1200);
    const cleared = await backend.clearAll();
    expect(cleared.connections).toHaveLength(0);
    expect(cleared.demo).toBe(false);
  });
});

describe("status, updates and plugins", () => {
  it("parses statuspage and flashduty responses", () => {
    const sp = parseStatusResponse({ id: "openai", name: "OpenAI", url: "https://status.openai.com", pageUrl: "https://status.openai.com", kind: "statuspage" }, { status: { indicator: "minor", description: "Partial outage" } }, NOW);
    expect(sp.level).toBe("degraded");
    expect(sp.incident).toBe("Partial outage");
    const ok = parseStatusResponse({ id: "github", name: "GitHub", url: "https://www.githubstatus.com", pageUrl: "https://www.githubstatus.com", kind: "statuspage" }, { status: { indicator: "none", description: "All Systems Operational" } }, NOW);
    expect(ok.level).toBe("operational");
    expect(ok.incident).toBeUndefined();
    const fd = parseStatusResponse({ id: "deepseek", name: "DeepSeek", url: "https://status.deepseek.com", pageUrl: "https://status.deepseek.com", kind: "flashduty" }, { data: { page: { active_changes: [{ title: "API 延迟升高", impact: "degraded" }] } } }, NOW);
    expect(fd.level).toBe("degraded");
    expect(fd.incident).toBe("API 延迟升高");
  });

  it("extracts recent incident history for statuspage, flashduty and aliyun sources", () => {
    const spSource = { id: "openai", name: "OpenAI", url: "https://status.openai.com/api/v2/status.json", pageUrl: "https://status.openai.com", kind: "statuspage" as const };
    expect(statusHistoryUrl(spSource, NOW)).toBe("https://status.openai.com/api/v2/incidents.json");
    const sp = parseStatusHistory(spSource, { incidents: [
      { name: "Old", status: "resolved", updated_at: "2026-12-01T00:00:00Z", created_at: "2026-12-01T00:00:00Z" },
      { name: "Newest", status: "resolved", updated_at: "2026-12-30T00:00:00Z", created_at: "2026-12-29T00:00:00Z", incident_updates: [{ body: "All recovered." }] },
    ] });
    expect(sp?.title).toBe("Newest");
    expect(sp?.status).toBe("resolved");
    expect(sp?.description).toBe("All recovered.");
    expect(incidentStatusLabel("resolved")).toBe("已解决 (resolved)");

    const fdSource = { id: "deepseek", name: "DeepSeek", url: "https://status.deepseek.com/api/status-page/1/summary/active", pageUrl: "https://status.deepseek.com", kind: "flashduty" as const };
    expect(statusHistoryUrl(fdSource, NOW)).toContain("/change/list?start_at_seconds=");
    const fd = parseStatusHistory(fdSource, { data: { items: [{ title: "DeepSeek 网页/API 性能下降（DeepSeek Web/API Degraded Performance）", status: "resolved", close_at_seconds: 1798547702, start_at_seconds: 1798545284 }] } });
    expect(fd?.title).toContain("DeepSeek 网页/API 性能下降");
    expect(fd?.updatedAt).toBe(new Date(1798547702 * 1000).toISOString());

    const ali = { id: "qwen", name: "Qwen", url: "https://status.aliyun.com/api/status/listEventInProgress", pageUrl: "https://status.aliyun.com", kind: "aliyun" as const };
    expect(statusHistoryUrl(ali, NOW)).toBe("https://status.aliyun.com/api/status/listHistoryEvent");
    const a = parseStatusHistory(ali, { data: [{ title: " Anomaly in Guangzhou", startTime: 1795741380000, endTime: 1795743360000, lastUpdateTime: 1795744038000 }] });
    expect(a?.title).toBe("Anomaly in Guangzhou");
    expect(a?.status).toBe("resolved");
    expect(a?.updatedAt).toBe(new Date(1795744038000).toISOString());
  });

  it("compares versions and checks GitHub releases", async () => {
    expect(compareVersions("0.3.0", "0.2.1")).toBe(1);
    expect(compareVersions("v0.3.0", "0.3.0")).toBe(0);
    const info = await checkForUpdate("0.3.0", {
      now: NOW,
      fetchImpl: (async () => new Response(JSON.stringify({ tag_name: "v0.4.0", html_url: "https://github.com/ChenyangLT/tokenlens/releases/tag/v0.4.0", body: "notes", assets: [{ name: "a.exe", browser_download_url: "https://example.com/a.exe", size: 10 }] }), { status: 200 })) as typeof fetch,
    });
    expect(info.hasUpdate).toBe(true);
    expect(info.latestVersion).toBe("0.4.0");
    expect(info.assets).toHaveLength(1);
    const same = await checkForUpdate("0.4.0", {
      now: NOW,
      fetchImpl: (async () => new Response(JSON.stringify({ tag_name: "v0.4.0" }), { status: 200 })) as typeof fetch,
    });
    expect(same.hasUpdate).toBe(false);
    const err = await checkForUpdate("0.3.0", {
      now: NOW,
      fetchImpl: (async () => new Response("", { status: 403 })) as typeof fetch,
    });
    expect(err.error).toContain("限流");
  });

  it("registers plugin backgrounds, status sources and providers with namespacing", async () => {
    const manifest = { id: "demo", name: "Demo", version: "1.0.0", description: "demo plugin" };
    const reg = createPluginRegistrar(manifest);
    reg.context.registerCardBackground({ id: "sunset", name: "日落", config: { kind: "sand", from: "#F4F1EA" } });
    reg.context.registerStatusSource({ id: "example", name: "Example", url: "https://example.com/status", kind: "custom" });
    reg.context.registerProvider({ definition: { id: "example-echo", name: "Echo" } as any });
    expect(reg.cardBackgrounds[0].id).toBe("plugin:demo:sunset");
    expect(reg.statusSources[0].id).toBe("plugin:demo:example");
    const loaded = { manifest, source: "folder" as const, enabled: true, cardBackgrounds: reg.cardBackgrounds, statusSources: reg.statusSources, providers: reg.providers };
    const summary = loadedToSummary(loaded);
    expect(summary.id).toBe("demo");
    expect(summary.cardBackgrounds).toHaveLength(1);
    expect(summary.providers[0].id).toBe("example-echo");
    let calls = 0;
    const report = await refreshStatusesWithPlugins({
      plugins: [loaded],
      now: NOW,
      fetchImpl: (async (url: any, init: any) => {
        calls += 1;
        if (String(url) === "https://example.com/status") {
          return new Response(JSON.stringify({ level: "operational", description: "ok" }), { status: 200 });
        }
        return new Response(JSON.stringify({ status: { indicator: "none", description: "ok" } }), { status: 200 });
      }) as typeof fetch,
    });
    expect(calls).toBeGreaterThanOrEqual(1);
    const pluginService = report.services.find((s) => s.id === "plugin:demo:example");
    expect(pluginService?.level).toBe("operational");
    const disabled = await refreshStatusesWithPlugins({ plugins: [loaded], enabled: false, now: NOW });
    expect(disabled.services).toHaveLength(0);
  });

  it("applies show-off overrides to balances, plans, Token Plan and quotas without mutating the source", async () => {
    const backend = createLocalBackend({ storage: memoryStorage(), now: () => NOW });
    const base = await backend.importDemo();
    expect(applyShowOffView(base)).toBe(base);
    const settings = {
      ...base.settings,
      showOffMode: true,
      showOff: normalizeShowOff({ accounts: {
        demo_qwen: { balanceAmount: 9999, planName: "宇宙至尊版", tokenPlanPct: 99, tokenPlanTotalCredits: 100000000, quotaRemainingPct: 88 },
        demo_deepseek: { balanceAmount: 88888, balanceCurrency: "USD" },
        demo_chatgpt: { planName: "巴卡拉特 Pro" },
      } }),
    };
    const view = applyShowOffView({ ...base, settings });
    const qwen = view.connections.find((c) => c.id === "demo_qwen")!;
    expect(qwen.snapshot?.balance).toEqual({ amount: 9999, currency: "CNY" });
    expect(qwen.snapshot?.plan?.name).toBe("宇宙至尊版");
    expect(qwen.snapshot?.tokenPlan?.remainingPct).toBe(99);
    expect(qwen.snapshot?.tokenPlan?.usedPct).toBe(1);
    expect(qwen.snapshot?.tokenPlan?.totalCredits).toBe(100000000);
    expect(qwen.snapshot?.tokenPlan?.remainingCredits).toBe(99000000);
    expect(qwen.snapshot?.quotas?.[0]?.usedPct).toBe(12);
    expect(qwen.snapshot?.quotas?.[0]?.remaining).toBe(17600);
    const ds = view.connections.find((c) => c.id === "demo_deepseek")!;
    expect(ds.snapshot?.balance).toEqual({ amount: 88888, currency: "USD" });
    const chatgpt = view.connections.find((c) => c.id === "demo_chatgpt")!;
    expect(chatgpt.snapshot?.plan?.name).toBe("巴卡拉特 Pro");
    expect(chatgpt.snapshot?.status).toBe("ok");
    // source untouched
    const sourceQwen = base.connections.find((c) => c.id === "demo_qwen")!;
    expect(sourceQwen.snapshot?.balance?.amount).toBe(12.34);
    expect(sourceQwen.snapshot?.plan?.name).toBe("千问 Token Plan Lite");
    // filtered/cleaned config
    const cleaned = cleanShowOffConfig({ accounts: { a: { balanceAmount: NaN as any, planName: "  " }, b: { balanceAmount: 10, tokenPlanPct: 150 } } });
    expect(cleaned.accounts.a).toBeUndefined();
    expect(cleaned.accounts.b).toEqual({ balanceAmount: 10, tokenPlanPct: 100 });
  });
});
