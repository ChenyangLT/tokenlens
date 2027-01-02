import type {
  ConnectionRecord,
  DailyPoint,
  HealthBreakdown,
  HistoryPoint,
  Insight,
  PlanInfo,
  QuotaWindow,
  Settings,
  UsageSnapshot,
} from "./types";
import { getProvider } from "./providers/definitions";
import { convert, dayKey, formatMoney, moneySymbol, toCny } from "./format";

export interface Overview {
  totalBalanceCny: number;
  apiBalanceCny: number;
  monthSpendCny: number;
  todaySpendCny: number;
  subscriptionMonthlyCny: number;
  monthSpendAllCny: number;
  budgetPct: number;
  activeCount: number;
  totalCount: number;
  errorCount: number;
  lowBalanceCount: number;
  tokenPlanLowCount: number;
  quotaRiskCount: number;
  health: HealthBreakdown;
  runwayMonths: number | null;
  monthLabel: string;
}

export function resolvePlan(record: ConnectionRecord): PlanInfo | undefined {
  const base: PlanInfo | undefined =
    record.snapshot?.plan ??
    (record.manualPlan
      ? {
          id: record.manualPlan.planId,
          name: record.manualPlan.name,
          price: record.manualPlan.price,
          currency: record.manualPlan.currency,
          cycle: record.manualPlan.cycle,
          renewAt: record.manualPlan.renewAt,
          note: record.manualPlan.note,
          source: "manual",
        }
      : undefined);
  if (!record.planOverride) return base;
  return { ...(base ?? { name: record.planOverride.name, source: "manual" as const }), ...record.planOverride };
}

export function monthlySubscriptionCny(record: ConnectionRecord, fx: number): number {
  const plan = resolvePlan(record);
  if (!plan || plan.price === undefined) return 0;
  if (plan.cycle === "yearly") return convert(plan.price, plan.currency ?? "CNY", "CNY", fx) / 12;
  return convert(plan.price, plan.currency ?? "CNY", "CNY", fx);
}

export function allQuotas(record: ConnectionRecord): QuotaWindow[] {
  return record.snapshot?.quotas ?? [];
}

/** Token Plan 当前剩余百分比（优先接口返回值，其次由已用百分比反推）。 */
export function tokenPlanRemainingPct(record: ConnectionRecord): number | undefined {
  const tp = record.snapshot?.tokenPlan;
  if (!tp) return undefined;
  const pct = tp.remainingPct ?? (tp.usedPct !== undefined ? 100 - tp.usedPct : undefined);
  if (pct === undefined || !Number.isFinite(pct)) return undefined;
  return Math.max(0, Math.min(100, pct));
}

export function worstQuota(record: ConnectionRecord): QuotaWindow | undefined {
  return [...allQuotas(record)].filter((q) => !q.unlimited).sort((a, b) => b.usedPct - a.usedPct)[0];
}

export function effectiveSnapshot(record: ConnectionRecord): UsageSnapshot | undefined {
  return record.snapshot;
}

export function isManualProvider(providerId: string): boolean {
  const p = getProvider(providerId);
  return p.methods.length === 1 && p.methods[0] === "manual";
}

export function computeHealth(connections: ConnectionRecord[], settings: Settings, monthlySpendCny: number, totalBalanceCny: number): HealthBreakdown {
  const active = connections.filter((c) => c.enabled);
  const quotaValues = active.flatMap((c) => allQuotas(c).filter((q) => !q.unlimited).map((q) => q.usedPct));
  let quotaScore = 100;
  if (quotaValues.length) {
    const worst = Math.max(...quotaValues);
    const avg = quotaValues.reduce((a, b) => a + b, 0) / quotaValues.length;
    quotaScore = Math.max(0, Math.min(100, 100 - (worst * 0.65 + avg * 0.35)));
  } else {
    quotaScore = 85;
  }
  const lowRef = Math.max(settings.lowBalanceCny * 4, 40);
  const balanceScore = Math.max(0, Math.min(100, (totalBalanceCny / lowRef) * 100));
  let runwayScore = 80;
  if (monthlySpendCny > 0.01) {
    const runway = totalBalanceCny / monthlySpendCny;
    runwayScore = Math.max(0, Math.min(100, (runway / 4) * 100));
  } else if (totalBalanceCny <= 0) {
    runwayScore = 40;
  }
  let score = Math.round(quotaScore * 0.45 + balanceScore * 0.25 + runwayScore * 0.3);
  if (!active.length) score = 0;
  const label = score >= 80 ? "从容" : score >= 60 ? "稳健" : score >= 38 ? "留意" : active.length ? "告急" : "未连接";
  return { score, quotaScore: Math.round(quotaScore), balanceScore: Math.round(balanceScore), runwayScore: Math.round(runwayScore), label };
}

/** v2: 单个账户的生效告警阈值（账户覆盖 > 全局设置；null/0 表示关闭） */
export interface EffectiveAlert {
  muted: boolean;
  lowBalanceCny: number | null;
  /** Token Plan 剩余百分比提醒阈值（剩余 <= 此值触发）；null 表示关闭 */
  tokenPlanLowPct: number | null;
  quotaWarnPct: number | null;
  resetBeforeMinutes: number | null;
}

export function effectiveAlerts(c: ConnectionRecord, settings: Settings): EffectiveAlert {
  const o = c.alert;
  let lowBalanceCny: number | null = settings.lowBalanceCny > 0 ? settings.lowBalanceCny : null;
  if (o?.lowBalance === null) lowBalanceCny = null;
  else if (typeof o?.lowBalance === "number") {
    const v = toCny({ amount: o.lowBalance, currency: o.currency ?? "CNY" }, settings.fxUSDCNY);
    lowBalanceCny = v > 0 ? v : null;
  }
  let quotaWarnPct: number | null = settings.alertThresholdPct > 0 ? Math.min(100, Math.max(1, settings.alertThresholdPct)) : null;
  if (o?.quotaWarnPct === null) quotaWarnPct = null;
  else if (typeof o?.quotaWarnPct === "number") quotaWarnPct = o.quotaWarnPct > 0 ? Math.min(100, Math.max(1, o.quotaWarnPct)) : null;
  let tokenPlanLowPct: number | null = settings.tokenPlanAlertPct > 0 ? Math.min(100, Math.max(1, settings.tokenPlanAlertPct)) : null;
  if (o?.tokenPlanPct === null) tokenPlanLowPct = null;
  else if (typeof o?.tokenPlanPct === "number") tokenPlanLowPct = o.tokenPlanPct > 0 ? Math.min(100, Math.max(1, o.tokenPlanPct)) : null;
  let resetBeforeMinutes: number | null = null;
  if (typeof o?.resetBeforeMinutes === "number" && o.resetBeforeMinutes > 0) resetBeforeMinutes = o.resetBeforeMinutes;
  return { muted: o?.muted === true, lowBalanceCny, tokenPlanLowPct, quotaWarnPct, resetBeforeMinutes };
}

export function computeOverview(connections: ConnectionRecord[], settings: Settings): Overview {
  const fx = settings.fxUSDCNY;
  const active = connections.filter((c) => c.enabled);
  let totalBalanceCny = 0;
  let monthSpendCny = 0;
  let todaySpendCny = 0;
  let subscriptionMonthlyCny = 0;
  let apiBalanceCny = 0;
  let errorCount = 0;
  let lowBalanceCount = 0;
  let tokenPlanLowCount = 0;
  let quotaRiskCount = 0;
  for (const c of connections) if (c.lastError) errorCount += 1;
  for (const c of active) {
    const snap = c.snapshot;
    if (snap?.balance) {
      const bal = toCny(snap.balance, fx);
      totalBalanceCny += bal;
      if (!isManualProvider(c.providerId)) apiBalanceCny += bal;
      const th = effectiveAlerts(c, settings);
      if (!th.muted && th.lowBalanceCny !== null && bal < th.lowBalanceCny && !isManualProvider(c.providerId)) lowBalanceCount += 1;
    }
    if (snap?.spend) {
      if (snap.spend.month !== undefined) monthSpendCny += convert(snap.spend.month, snap.spend.currency, "CNY", fx);
      else if (snap.spend.total !== undefined) monthSpendCny += convert(snap.spend.total, snap.spend.currency, "CNY", fx);
      if (snap.spend.today !== undefined) todaySpendCny += convert(snap.spend.today, snap.spend.currency, "CNY", fx);
    }
    subscriptionMonthlyCny += monthlySubscriptionCny(c, fx);
    const thQ = effectiveAlerts(c, settings);
    if (!thQ.muted && thQ.quotaWarnPct !== null && allQuotas(c).some((q) => !q.unlimited && q.usedPct >= thQ.quotaWarnPct!)) quotaRiskCount += 1;
    const tpPct = tokenPlanRemainingPct(c);
    if (!thQ.muted && c.snapshot?.tokenPlan && tpPct !== undefined && thQ.tokenPlanLowPct !== null && tpPct <= thQ.tokenPlanLowPct) tokenPlanLowCount += 1;
  }
  const monthSpendAllCny = monthSpendCny + subscriptionMonthlyCny;
  const health = computeHealth(active, settings, monthSpendAllCny, totalBalanceCny);
  const runwayMonths = monthSpendCny > 0.01 ? totalBalanceCny / monthSpendCny : null;
  const now = new Date();
  return {
    totalBalanceCny,
    apiBalanceCny,
    monthSpendCny,
    todaySpendCny,
    subscriptionMonthlyCny,
    monthSpendAllCny,
    budgetPct: settings.monthlyBudget > 0 ? (monthSpendAllCny / settings.monthlyBudget) * 100 : 0,
    activeCount: active.length,
    totalCount: connections.length,
    errorCount,
    lowBalanceCount,
    tokenPlanLowCount,
    quotaRiskCount,
    health,
    runwayMonths,
    monthLabel: `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`,
  };
}

export interface ProviderBreakdownItem {
  providerId: string;
  name: string;
  nameEn: string;
  color: string;
  bg: string;
  icon: string;
  balanceCny: number;
  balance?: { amount: number; currency: string };
  monthSpendCny: number;
  sharePct: number;
  quotas: QuotaWindow[];
  connections: number;
}

export function providerBreakdown(connections: ConnectionRecord[], settings: Settings): ProviderBreakdownItem[] {
  const fx = settings.fxUSDCNY;
  const map = new Map<string, ProviderBreakdownItem>();
  for (const c of connections) {
    if (!c.enabled) continue;
    const p = getProvider(c.providerId);
    let item = map.get(p.id);
    if (!item) {
      item = {
        providerId: p.id,
        name: p.name,
        nameEn: p.nameEn,
        color: p.color,
        bg: p.bg,
        icon: p.icon,
        balanceCny: 0,
        monthSpendCny: 0,
        sharePct: 0,
        quotas: [],
        connections: 0,
      };
      map.set(p.id, item);
    }
    item.connections += 1;
    const snap = c.snapshot;
    if (snap?.balance) {
      item.balanceCny += toCny(snap.balance, fx);
      if (!item.balance) item.balance = snap.balance;
    }
    if (snap?.spend) {
      if (snap.spend.month !== undefined) item.monthSpendCny += convert(snap.spend.month, snap.spend.currency, "CNY", fx);
      else if (snap.spend.total !== undefined) item.monthSpendCny += convert(snap.spend.total, snap.spend.currency, "CNY", fx);
    }
    if (snap?.quotas) item.quotas.push(...snap.quotas);
  }
  const list = [...map.values()];
  const total = list.reduce((a, b) => a + b.balanceCny, 0);
  for (const it of list) it.sharePct = total > 0 ? (it.balanceCny / total) * 100 : 0;
  return list.sort((a, b) => b.balanceCny - a.balanceCny || b.monthSpendCny - a.monthSpendCny);
}

export function buildSeries(connections: ConnectionRecord[], history: HistoryPoint[], settings: Settings, days = 30, now: Date = new Date()): DailyPoint[] {
  const fx = settings.fxUSDCNY;
  const manualByProvider = new Map<string, boolean>();
  // v3: 官网按天用量优先（DeepSeek 平台消费金额 / 千问 Token Plan Tokens）
  const officialCost = new Map<string, Map<string, number>>();
  const officialTokens = new Map<string, Map<string, number>>();
  const officialRequests = new Map<string, Map<string, number>>();
  for (const c of connections) {
    if (!c.enabled || !c.snapshot) continue;
    const dailyTokenDates = new Set<string>();
    for (const point of c.snapshot.dailyUsage ?? []) {
      if (!point?.date) continue;
      if (point.cost !== undefined) {
        const cur = c.snapshot.spend?.currency ?? point.currency ?? "CNY";
        const costCny = convert(point.cost, cur, "CNY", fx);
        const m = officialCost.get(c.providerId) ?? new Map<string, number>();
        m.set(point.date, (m.get(point.date) ?? 0) + costCny);
        officialCost.set(c.providerId, m);
      }
      if (point.tokens !== undefined) {
        const m = officialTokens.get(c.providerId) ?? new Map<string, number>();
        m.set(point.date, (m.get(point.date) ?? 0) + point.tokens);
        officialTokens.set(c.providerId, m);
        dailyTokenDates.add(point.date);
      }
      if (point.requests !== undefined) {
        const m = officialRequests.get(c.providerId) ?? new Map<string, number>();
        m.set(point.date, (m.get(point.date) ?? 0) + point.requests);
        officialRequests.set(c.providerId, m);
      }
    }
    for (const point of c.snapshot.tokenPlan?.dailyUsage ?? []) {
      if (!point?.date || point.total === undefined) continue;
      if (dailyTokenDates.has(point.date)) continue;
      const m = officialTokens.get(c.providerId) ?? new Map<string, number>();
      m.set(point.date, (m.get(point.date) ?? 0) + point.total);
      officialTokens.set(c.providerId, m);
    }
  }
  const series: DailyPoint[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    const key = dayKey(d);
    const dayPoints = history.filter((h) => dayKey(new Date(h.at)) === key);
    let balanceCny = 0;
    let apiSpendCny = 0;
    const byProvider: Record<string, number> = {};
    const apiByProvider: Record<string, number> = {};
    const tokenByProvider: Record<string, number> = {};
    const requestByProvider: Record<string, number> = {};
    let tokens = 0;
    let requests = 0;
    const officialProvidersToday = new Set<string>();
    for (const [providerId, m] of officialCost) {
      const cost = m.get(key);
      if (cost !== undefined) {
        apiSpendCny += cost;
        byProvider[providerId] = (byProvider[providerId] ?? 0) + cost;
        apiByProvider[providerId] = (apiByProvider[providerId] ?? 0) + cost;
        officialProvidersToday.add(providerId);
      }
    }
    for (const [providerId, m] of officialTokens) {
      const t = m.get(key);
      if (t !== undefined && t > 0) {
        tokens += t;
        tokenByProvider[providerId] = (tokenByProvider[providerId] ?? 0) + t;
      }
    }
    for (const [providerId, m] of officialRequests) {
      const r = m.get(key);
      if (r !== undefined && r > 0) {
        requests += r;
        requestByProvider[providerId] = (requestByProvider[providerId] ?? 0) + r;
      }
    }
    const latestByConn = new Map<string, HistoryPoint>();
    for (const p of dayPoints) {
      latestByConn.set(p.connectionId, p);
      if (p.todaySpend && !officialProvidersToday.has(p.providerId)) {
        const spend = convert(p.todaySpend.amount, p.todaySpend.currency, "CNY", fx);
        byProvider[p.providerId] = (byProvider[p.providerId] ?? 0) + spend;
        apiByProvider[p.providerId] = (apiByProvider[p.providerId] ?? 0) + spend;
        let manual = manualByProvider.get(p.providerId);
        if (manual === undefined) {
          manual = isManualProvider(p.providerId);
          manualByProvider.set(p.providerId, manual);
        }
        if (!manual) apiSpendCny += spend;
      }
    }
    // 订阅月费按账户接入后的天数折算（月费 / 30 天），只统计当天账户已存在的部分，
    // 避免刚接入的新账户把 30 天历史全部填成等高柱。
    let subCostCny = 0;
    for (const c of connections) {
      if (!c.enabled) continue;
      const sub = monthlySubscriptionCny(c, fx);
      if (sub <= 0) continue;
      const addedDate = c.addedAt ? new Date(c.addedAt) : null;
      const addedKey = addedDate && !Number.isNaN(addedDate.getTime()) ? dayKey(addedDate) : undefined;
      if (addedKey && addedKey > key) continue;
      const daily = sub / 30;
      subCostCny += daily;
      byProvider[c.providerId] = (byProvider[c.providerId] ?? 0) + daily;
    }
    for (const [, p] of latestByConn) {
      if (p.balance) {
        let bal = toCny(p.balance, fx);
        if (p.providerId === "deepseek") bal = Math.max(0, bal);
        balanceCny += bal;
      }
    }
    series.push({
      date: key,
      spendCny: apiSpendCny + subCostCny,
      spendSubCny: subCostCny,
      balanceCny,
      apiSpendCny,
      byProvider,
      apiByProvider,
      tokens,
      tokenByProvider,
      requests,
      requestByProvider,
      official: officialProvidersToday.size > 0,
    });
  }
  return series;
}

export function currentMonthSpendByDay(series: DailyPoint[], now: Date = new Date()): number[] {
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const out = new Array(days).fill(0);
  for (const p of series) {
    if (!p.date.startsWith(prefix)) continue;
    const day = Number(p.date.slice(8, 10)) - 1;
    if (day >= 0 && day < days) out[day] = p.spendCny;
  }
  return out;
}

export interface SubscriptionItem {
  connection: ConnectionRecord;
  providerId: string;
  name: string;
  color: string;
  planName: string;
  price?: number;
  currency: string;
  cycle: "monthly" | "yearly";
  monthlyCny: number;
  renewAt?: string;
  source: "api" | "manual";
}

export function subscriptionList(connections: ConnectionRecord[], settings: Settings): SubscriptionItem[] {
  const fx = settings.fxUSDCNY;
  const list: SubscriptionItem[] = [];
  for (const c of connections) {
    if (!c.enabled) continue;
    const plan = resolvePlan(c);
    if (!plan || plan.price === undefined) continue;
    const p = getProvider(c.providerId);
    list.push({
      connection: c,
      providerId: p.id,
      name: c.label || p.name,
      color: p.color,
      planName: plan.name,
      price: plan.price,
      currency: plan.currency ?? "CNY",
      cycle: plan.cycle ?? "monthly",
      monthlyCny: monthlySubscriptionCny(c, fx),
      renewAt: plan.renewAt,
      source: plan.source,
    });
  }
  return list.sort((a, b) => b.monthlyCny - a.monthlyCny);
}

export function buildInsights(connections: ConnectionRecord[], settings: Settings, overview: Overview, now: Date = new Date()): Insight[] {
  const out: Insight[] = [];
  const fx = settings.fxUSDCNY;
  const active = connections.filter((c) => c.enabled);
  if (!connections.length) {
    out.push({
      id: "empty",
      tone: "info",
      icon: "spark",
      title: "先把你的 AI 账户接进来",
      body: "余额、套餐额度和花费都会自动汇总。不知道从哪开始，可以先加载演示数据看看效果。",
      actionLabel: "加载演示数据",
      actionTarget: "demo",
    });
    return out;
  }
  for (const c of connections) {
    if (c.lastError) {
      out.push({
        id: `err_${c.id}`,
        tone: "danger",
        icon: "alert",
        title: `${c.label} 同步失败`,
        body: c.lastError,
        actionLabel: "编辑连接",
        actionTarget: `edit:${c.id}`,
      });
    }
  }
  for (const c of active) {
    for (const q of allQuotas(c)) {
      if (q.unlimited) continue;
      // Token Plan 的主额度（月度）由专门的百分比余额提醒负责，避免和通用额度告警重复。
      if (c.snapshot?.tokenPlan && q.id === "monthly") continue;
      if (q.usedPct >= Math.max(settings.alertThresholdPct, 80)) {
        out.push({
          id: `quota_${c.id}_${q.id}`,
          tone: q.usedPct >= 95 ? "danger" : "warning",
          icon: "gauge",
          title: `${c.label} · ${q.label} 已用 ${q.usedPct.toFixed(0)}%`,
          body: q.remaining !== undefined && q.limit !== undefined
            ? `剩余 ${q.remaining.toLocaleString("zh-CN")} / ${q.limit.toLocaleString("zh-CN")} ${q.unit ?? ""}${q.resetAt ? "，重置在即，记得规划用量。" : "。"}`
            : `额度即将见底${q.resetAt ? "，重置前请留意用量节奏" : ""}。`,
          actionLabel: "查看详情",
          actionTarget: `open:${c.id}`,
        });
      }
    }
    const th = effectiveAlerts(c, settings);
    const bal = c.snapshot?.balance ? toCny(c.snapshot.balance, fx) : undefined;
    if (!th.muted && bal !== undefined && th.lowBalanceCny !== null && bal < th.lowBalanceCny && !isManualProvider(c.providerId)) {
      out.push({
        id: `low_${c.id}`,
        tone: bal <= 0 ? "danger" : "warning",
        icon: "wallet",
        title: `${c.label} 余额偏低`,
        body: bal <= 0 ? "充值余额已用完，调用可能失败，快去充值吧。" : `当前充值余额 ${formatMoney(c.snapshot!.balance!.amount, c.snapshot!.balance!.currency)}，低于你设置的 ${formatMoney(th.lowBalanceCny, "CNY")} 提醒线。`,
        actionLabel: "去充值",
        actionTarget: c.snapshot?.dashboardUrl ?? getProvider(c.providerId).website,
      });
    }
    const tpPct = tokenPlanRemainingPct(c);
    if (!th.muted && c.snapshot?.tokenPlan && tpPct !== undefined && th.tokenPlanLowPct !== null && tpPct <= th.tokenPlanLowPct) {
      const tp = c.snapshot.tokenPlan;
      const credits = tp.remainingCredits !== undefined && tp.totalCredits !== undefined
        ? `，剩余 ${tp.remainingCredits.toLocaleString("zh-CN")} / ${tp.totalCredits.toLocaleString("zh-CN")} ${tp.usageUnit ?? "Credits"}` : "";
      out.push({
        id: `tp_${c.id}`,
        tone: tpPct <= Math.max(1, th.tokenPlanLowPct / 2) ? "danger" : "warning",
        icon: "gauge",
        title: `${c.label} · Token Plan 余额偏低`,
        body: `Token Plan 剩余 ${tpPct.toFixed(1)}%${credits}，低于你设置的 ${th.tokenPlanLowPct}% 提醒线。`,
        actionLabel: "查看 Token Plan",
        actionTarget: `open:${c.id}`,
      });
    }
  }
  if (settings.monthlyBudget > 0) {
    const pct = overview.budgetPct;
    if (pct >= 100) {
      out.push({
        id: "budget",
        tone: "danger",
        icon: "piggy",
        title: "本月预算已超支",
        body: `本月已花费 ${formatMoney(overview.monthSpendAllCny, "CNY")}，超过预算 ${formatMoney(settings.monthlyBudget, "CNY")} 的 ${pct.toFixed(0)}%。`,
        actionLabel: "调整预算",
        actionTarget: "settings:budget",
      });
    } else if (pct >= 75) {
      out.push({
        id: "budget",
        tone: "warning",
        icon: "piggy",
        title: `本月预算已用 ${pct.toFixed(0)}%`,
        body: `已花费 ${formatMoney(overview.monthSpendAllCny, "CNY")} / ${formatMoney(settings.monthlyBudget, "CNY")}，照这个节奏要留意月末开销。`,
        actionLabel: "调整预算",
        actionTarget: "settings:budget",
      });
    }
  }
  if (overview.runwayMonths !== null && overview.runwayMonths < 1 && overview.totalBalanceCny > 0) {
    out.push({
      id: "runway",
      tone: "warning",
      icon: "hourglass",
      title: "按本月消耗估算，余额撑不到一个月",
      body: `当前合计余额 ${formatMoney(overview.totalBalanceCny, "CNY")}，本月 API 消耗 ${formatMoney(overview.monthSpendCny, "CNY")}。建议提前充值，避免影响业务。`,
      actionLabel: "查看余额分布",
      actionTarget: "tab:wallet",
    });
  }
  const expiring = active
    .map((c) => ({ c, q: allQuotas(c).filter((q) => q.resetAt && !q.unlimited && q.remaining !== undefined && q.remaining > 0 && q.usedPct >= 50).sort((a, b) => new Date(a.resetAt!).getTime() - new Date(b.resetAt!).getTime())[0] }))
    .filter((x) => x.q?.resetAt && new Date(x.q.resetAt).getTime() - now.getTime() < 48 * 3600 * 1000 && new Date(x.q.resetAt).getTime() > now.getTime());
  if (expiring.length) {
    const first = expiring[0];
    out.push({
      id: "expiring",
      tone: "info",
      icon: "clock",
      title: `${first.c.label} 的${first.q!.label}额度即将重置`,
      body: `还有不少额度没用完（剩余 ${first.q!.remaining?.toLocaleString("zh-CN")}），重置后会清零，今天可以多用一些。`,
    });
  }
  for (const c of active) {
    const best = allQuotas(c).find((q) => q.unlimited);
    if (best) {
      out.push({ id: `unlimited_${c.id}`, tone: "good", icon: "infinity", title: `${c.label} · ${best.label} 不限量`, body: "这个额度项目前没有上限，放心用。" });
    }
  }
  if (overview.totalBalanceCny > 0 && overview.lowBalanceCount === 0 && overview.tokenPlanLowCount === 0 && overview.quotaRiskCount === 0 && out.filter((i) => i.tone !== "good").length === 0) {
    out.push({
      id: "all_good",
      tone: "good",
      icon: "check",
      title: "一切都在掌控中",
      body: `合计还有 ${formatMoney(overview.totalBalanceCny, "CNY")} 余额和充足额度，没有需要处理的告警。`,
    });
  }
  const order = { danger: 0, warning: 1, info: 2, good: 3 } as const;
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}

export interface AlertItem {
  id: string;
  tone: "danger" | "warning" | "info";
  title: string;
  body: string;
}

export function systemAlerts(connections: ConnectionRecord[], settings: Settings): AlertItem[] {
  const out: AlertItem[] = [];
  const nowMs = Date.now();
  for (const c of connections) {
    if (!c.enabled) continue;
    const th = effectiveAlerts(c, settings);
    if (c.lastError) out.push({ id: `err_${c.id}`, tone: "danger", title: `${c.label} 同步失败`, body: c.lastError });
    if (th.muted) continue;
    for (const q of allQuotas(c)) {
      if (q.unlimited) continue;
      // Token Plan 主额度轮到 tp_ 百分比余额提醒，不再重复发通用额度告警。
      if (c.snapshot?.tokenPlan && q.id === "monthly") continue;
      if (th.quotaWarnPct !== null && q.usedPct >= th.quotaWarnPct) {
        out.push({ id: `q_${c.id}_${q.id}`, tone: q.usedPct >= 95 ? "danger" : "warning", title: `${c.label} · ${q.label} 剩余 ${Math.max(0, 100 - q.usedPct).toFixed(0)}%`, body: `已用 ${q.usedPct.toFixed(0)}%${q.resetAt ? "，重置时间 " + new Date(q.resetAt).toLocaleString("zh-CN") : ""}` });
      }
      if (th.resetBeforeMinutes !== null && q.resetAt) {
        const left = new Date(q.resetAt).getTime() - nowMs;
        if (left > 0 && left <= th.resetBeforeMinutes * 60_000) {
          out.push({ id: `reset_${c.id}_${q.id}`, tone: "info", title: `${c.label} · ${q.label} 即将重置`, body: `还有 ${Math.ceil(left / 60_000)} 分钟重置（${new Date(q.resetAt).toLocaleString("zh-CN")}），剩余 ${Math.max(0, 100 - q.usedPct).toFixed(0)}%` });
        }
      }
    }
    if (th.lowBalanceCny !== null && c.snapshot?.balance && !isManualProvider(c.providerId)) {
      const bal = toCny(c.snapshot.balance, settings.fxUSDCNY);
      if (bal < th.lowBalanceCny) {
        out.push({ id: `low_${c.id}`, tone: bal <= 0 ? "danger" : "warning", title: `${c.label} 充值余额偏低`, body: `当前充值余额 ${formatMoney(c.snapshot.balance.amount, c.snapshot.balance.currency)}，低于你为它设置的 ${formatMoney(th.lowBalanceCny, "CNY")} 提醒线` });
      }
    }
    const tpPct = tokenPlanRemainingPct(c);
    if (th.tokenPlanLowPct !== null && c.snapshot?.tokenPlan && tpPct !== undefined && tpPct <= th.tokenPlanLowPct) {
      const tp = c.snapshot.tokenPlan;
      const credits = tp.remainingCredits !== undefined && tp.totalCredits !== undefined
        ? `，剩余 ${tp.remainingCredits.toLocaleString("zh-CN")} / ${tp.totalCredits.toLocaleString("zh-CN")} ${tp.usageUnit ?? "Credits"}` : "";
      out.push({ id: `tp_${c.id}`, tone: tpPct <= Math.max(1, th.tokenPlanLowPct / 2) ? "danger" : "warning", title: `${c.label} · Token Plan 余额偏低`, body: `Token Plan 剩余 ${tpPct.toFixed(1)}%${credits}，低于你为它设置的 ${th.tokenPlanLowPct}% 提醒线` });
    }
  }
  return out;
}

export function estimateRunwayText(overview: Overview, settings: Settings): string {
  if (overview.runwayMonths === null) return "按本月消耗暂无估算";
  if (overview.runwayMonths >= 12) return "按当前消耗可用一年以上";
  const months = overview.runwayMonths;
  if (months >= 1) return `按本月消耗约可用 ${months.toFixed(1)} 个月`;
  const days = months * 30;
  return `按本月消耗约可用 ${Math.max(0, Math.round(days))} 天`;
}

export function spendStatusText(amountCny: number, settings: Settings): string {
  const s = settings.currency === "USD" ? `${moneySymbol("USD")}${convert(amountCny, "CNY", "USD", settings.fxUSDCNY).toFixed(2)}` : formatMoney(amountCny, "CNY");
  return s;
}
