import type { AppDataView, ConnectionView, QuotaWindow, ShowOffAccountOverride, ShowOffConfig, UsageSnapshot } from "./types";

/** 装B模式：按设置覆盖展示用的余额 / Token Plan / 额度；不修改真实连接与历史 */
export function applyShowOffView(view: AppDataView): AppDataView {
  const cfg = view.settings.showOff;
  if (!view.settings.showOffMode || !cfg) return view;
  const connections = view.connections.map((c) => applyShowOffConnection(c, cfg.accounts[c.id], view.settings.currency));
  return { ...view, connections };
}

export function applyShowOffConnection(c: ConnectionView, override: ShowOffAccountOverride | undefined, defaultCurrency: "CNY" | "USD"): ConnectionView {
  if (!override || !Object.keys(override).length) return c;
  const base: UsageSnapshot = c.snapshot
    ? { ...c.snapshot }
    : { fetchedAt: new Date().toISOString(), status: "ok", sourceLabel: "装B模式", confidence: "manual" };
  const snap: UsageSnapshot = { ...base };
  if (override.balanceAmount !== undefined) {
    snap.balance = { amount: override.balanceAmount, currency: override.balanceCurrency ?? base.balance?.currency ?? defaultCurrency };
  } else if (override.balanceCurrency && base.balance) {
    snap.balance = { ...base.balance, currency: override.balanceCurrency };
  }
  if (override.planName) {
    snap.plan = { ...(base.plan ?? { name: override.planName, source: "manual" }), name: override.planName };
  }
  if (override.tokenPlanPct !== undefined || override.tokenPlanRemainingCredits !== undefined || override.tokenPlanTotalCredits !== undefined) {
    const tp = { ...(base.tokenPlan ?? {}) };
    const pct = override.tokenPlanPct ?? tp.remainingPct ?? 100;
    if (override.tokenPlanPct !== undefined) {
      tp.remainingPct = pct;
      tp.usedPct = Math.round((100 - pct) * 100) / 100;
    }
    const total = override.tokenPlanTotalCredits ?? tp.totalCredits;
    if (total !== undefined) tp.totalCredits = total;
    if (override.tokenPlanRemainingCredits !== undefined) {
      tp.remainingCredits = override.tokenPlanRemainingCredits;
    } else if (total !== undefined && override.tokenPlanPct !== undefined) {
      tp.remainingCredits = Math.round(total * pct) / 100;
    }
    if (total !== undefined && tp.remainingCredits !== undefined) {
      tp.usedCredits = Math.max(0, Math.round((total - tp.remainingCredits) * 100) / 100);
    }
    if (override.planName) {
      tp.edition = override.planName;
      tp.specName = undefined;
      tp.specCode = undefined;
    }
    snap.tokenPlan = tp;
  } else if (override.planName && base.tokenPlan) {
    snap.tokenPlan = { ...base.tokenPlan, edition: override.planName, specName: undefined, specCode: undefined };
  }
  if (override.quotaRemainingPct !== undefined) {
    const pct = override.quotaRemainingPct;
    const applyQuota = (q: QuotaWindow): QuotaWindow => {
      if (q.unlimited) return q;
      const next: QuotaWindow = { ...q, usedPct: Math.round((100 - pct) * 100) / 100 };
      if (q.limit !== undefined) {
        next.remaining = Math.round(q.limit * pct) / 100;
        next.used = Math.max(0, q.limit - (next.remaining ?? 0));
      } else if (q.remaining !== undefined && q.used !== undefined) {
        const limit = q.remaining + q.used;
        next.remaining = Math.round(limit * pct) / 100;
        next.used = Math.max(0, limit - next.remaining);
        next.limit = limit;
      }
      return next;
    };
    const existing = base.quotas ?? [];
    snap.quotas = existing.length
      ? existing.map(applyQuota)
      : [{ id: "showoff", label: "自定义额度", kind: "percent", usedPct: 100 - pct, remaining: pct, limit: 100, unit: "%" }];
  }
  return { ...c, snapshot: snap, lastError: undefined };
}

/** 生效的装B配置（过滤空值），供设置页与测试复用 */
export function cleanShowOffConfig(cfg: ShowOffConfig | undefined): ShowOffConfig {
  const accounts: ShowOffConfig["accounts"] = {};
  for (const [key, raw] of Object.entries(cfg?.accounts ?? {})) {
    if (!raw) continue;
    const item: ShowOffAccountOverride = {};
    if (raw.balanceAmount !== undefined && Number.isFinite(raw.balanceAmount)) item.balanceAmount = raw.balanceAmount;
    if (raw.balanceCurrency) item.balanceCurrency = raw.balanceCurrency;
    if (raw.planName?.trim()) item.planName = raw.planName.trim();
    if (raw.tokenPlanPct !== undefined && Number.isFinite(raw.tokenPlanPct)) item.tokenPlanPct = Math.min(100, Math.max(0, raw.tokenPlanPct));
    if (raw.tokenPlanRemainingCredits !== undefined && Number.isFinite(raw.tokenPlanRemainingCredits)) item.tokenPlanRemainingCredits = raw.tokenPlanRemainingCredits;
    if (raw.tokenPlanTotalCredits !== undefined && Number.isFinite(raw.tokenPlanTotalCredits)) item.tokenPlanTotalCredits = raw.tokenPlanTotalCredits;
    if (raw.quotaRemainingPct !== undefined && Number.isFinite(raw.quotaRemainingPct)) item.quotaRemainingPct = Math.min(100, Math.max(0, raw.quotaRemainingPct));
    if (Object.keys(item).length) accounts[key] = item;
  }
  return { accounts };
}
