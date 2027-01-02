import React, { useMemo, useState } from "react";
import type { ConnectionRecord, DailyPoint, Settings } from "@tokenlens/core";
import { allQuotas, formatDate, formatMoney, formatNumber, getProvider, shortDate } from "@tokenlens/core";
import { Bar, ProviderMark, SectionHead, Segmented, TrendChart } from "./ui";

type SpendMetric = "cost" | "tokens" | "requests";

function platformName(id: string): string {
  return id === "qwen" ? "Qwen" : getProvider(id).name;
}

function metricValue(metric: SpendMetric, value: number, hide: boolean): string {
  if (metric === "cost") return hide ? "••••" : formatMoney(value, "CNY", { hide: false });
  return formatNumber(value);
}

function axisValue(metric: SpendMetric, value: number, hide: boolean): string {
  if (metric === "cost") return formatMoney(value, "CNY", { compact: true, hide });
  return formatNumber(value);
}

export function SpendRhythm({ connections, series, settings }: {
  connections: ConnectionRecord[];
  series: DailyPoint[];
  settings: Settings;
}) {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [provider, setProvider] = useState("all");
  const hide = settings.hideAmounts;

  const platforms = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of connections) {
      if (!c.enabled || seen.has(c.providerId)) continue;
      seen.set(c.providerId, platformName(c.providerId));
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [connections]);
  const active = provider !== "all" && platforms.some((p) => p.id === provider) ? provider : "all";
  const activeName = platforms.find((p) => p.id === active)?.name ?? "全部平台";
  const window = useMemo(() => series.slice(-days), [series, days]);

  const rows = useMemo(() => window.map((p) => ({
    date: p.date,
    cost: active === "all" ? p.apiSpendCny : (p.apiByProvider?.[active] ?? 0),
    tokens: active === "all" ? (p.tokens ?? 0) : (p.tokenByProvider?.[active] ?? 0),
    requests: active === "all" ? (p.requests ?? 0) : (p.requestByProvider?.[active] ?? 0),
  })), [window, active]);
  const costTotal = rows.reduce((a, r) => a + r.cost, 0);
  const tokenTotal = rows.reduce((a, r) => a + r.tokens, 0);
  const requestTotal = rows.reduce((a, r) => a + r.requests, 0);

  const providerConnections = useMemo(() => connections.filter((c) => c.enabled && (active === "all" || c.providerId === active)), [connections, active]);
  const balances = providerConnections.map((c) => c.snapshot?.balance).filter(Boolean) as NonNullable<ConnectionRecord["snapshot"]>["balance"][];
  const tokenPlanConn = providerConnections.find((c) => c.snapshot?.tokenPlan);
  const tokenPlan = tokenPlanConn?.snapshot?.tokenPlan;
  const tokenPlanPct = tokenPlan?.remainingPct ?? (tokenPlan?.usedPct !== undefined ? 100 - tokenPlan.usedPct : undefined);
  const quotas = providerConnections.flatMap((c) => allQuotas(c).map((q) => ({ ...q, owner: c })));

  // Single-platform chart picks the richest available series: spend, then tokens, then requests.
  const singleMetric: SpendMetric | "quota" | "none" = active === "all" ? "none"
    : costTotal > 0 ? "cost"
    : tokenTotal > 0 ? "tokens"
    : requestTotal > 0 ? "requests"
    : quotas.length > 0 ? "quota" : "none";

  const ranking = useMemo(() => {
    if (active !== "all") return null;
    const costMap = new Map<string, number>();
    const tokenMap = new Map<string, number>();
    const requestMap = new Map<string, number>();
    for (const p of window) {
      for (const [id, v] of Object.entries(p.apiByProvider ?? {})) costMap.set(id, (costMap.get(id) ?? 0) + v);
      for (const [id, v] of Object.entries(p.tokenByProvider ?? {})) tokenMap.set(id, (tokenMap.get(id) ?? 0) + v);
      for (const [id, v] of Object.entries(p.requestByProvider ?? {})) requestMap.set(id, (requestMap.get(id) ?? 0) + v);
    }
    const toList = (m: Map<string, number>) => [...m.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ id, name: platformName(id), value }));
    return { cost: toList(costMap), tokens: toList(tokenMap), requests: toList(requestMap) };
  }, [window, active]);

  const anyRanking = ranking && (ranking.cost.length > 0 || ranking.tokens.length > 0 || ranking.requests.length > 0);
  const hasSeries = active === "all" ? Boolean(anyRanking) : singleMetric !== "quota" && singleMetric !== "none";
  const chartData = singleMetric === "cost" || singleMetric === "tokens" || singleMetric === "requests"
    ? rows.map((r) => ({ label: shortDate(r.date), value: r[singleMetric] }))
    : [];

  const desc = active === "all"
    ? anyRanking
      ? `${platforms.length} 个已启用平台 · 近 ${days} 天按量消费与 Tokens 用量`
      : quotas.length > 0 ? "各账户当前额度窗口用量" : "近 " + days + " 天暂无用量数据"
    : singleMetric === "cost"
      ? `${activeName} · 近 ${days} 天消费 ${hide ? "••••" : formatMoney(costTotal, "CNY", { hide: false })}`
      : singleMetric === "tokens"
        ? `${activeName} · 近 ${days} 天 ${formatNumber(tokenTotal)} Tokens`
        : singleMetric === "requests"
          ? `${activeName} · 近 ${days} 天 ${formatNumber(requestTotal)} 次请求`
          : singleMetric === "quota" ? `${activeName} · 当前额度窗口用量` : `${activeName} · 暂无用量数据`;

  const metricFoot = (available: boolean, detail: string) => available ? `近 ${days} 天${detail}` : "平台未提供该明细";

  return (
    <section className="card chart-card spend-card enter">
      <SectionHead
        title="花费节奏"
        desc={desc}
        action={
          <div className="chart-head-actions">
            <div className="select-wrap">
              <select value={active} onChange={(e) => setProvider(e.target.value)} aria-label="选择用量平台">
                <option value="all">全部平台</option>
                {platforms.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            {hasSeries && <Segmented size="sm" value={String(days)} onChange={(v) => setDays(Number(v) as 7 | 14 | 30)} options={[{ value: "7", label: "7 天" }, { value: "14", label: "14 天" }, { value: "30", label: "30 天" }]} />}
          </div>
        }
      />

      {active !== "all" && (
        <div className="spend-metrics">
          <div className="spend-metric">
            <span>消费金额</span>
            <strong className={costTotal > 0 ? "" : "is-empty"}>{costTotal > 0 ? metricValue("cost", costTotal, hide) : "—"}</strong>
            <small>{metricFoot(costTotal > 0, "按量消费")}</small>
          </div>
          <div className="spend-metric">
            <span>Tokens</span>
            <strong className={tokenTotal > 0 ? "" : "is-empty"}>{tokenTotal > 0 ? formatNumber(tokenTotal) : "—"}</strong>
            <small>{metricFoot(tokenTotal > 0, "累计")}</small>
          </div>
          <div className="spend-metric">
            <span>请求次数</span>
            <strong className={requestTotal > 0 ? "" : "is-empty"}>{requestTotal > 0 ? formatNumber(requestTotal) : "—"}</strong>
            <small>{metricFoot(requestTotal > 0, "累计")}</small>
          </div>
        </div>
      )}

      {active !== "all" && (balances.length > 0 || tokenPlan) && (
        <div className="spend-context">
          {balances.length > 0 && (
            <div><span>账户余额</span><strong>{balances.map((b) => b ? formatMoney(b.amount, b.currency, { hide }) : "—").join(" + ")}</strong></div>
          )}
          {tokenPlan && (
            <div><span>Token Plan</span><strong>{tokenPlanPct !== undefined ? `剩余 ${tokenPlanPct.toFixed(1)}%` : tokenPlan.edition ?? "已订阅"}</strong></div>
          )}
          {tokenPlan?.endAt && <div><span>到期</span><strong>{formatDate(tokenPlan.endAt)}</strong></div>}
        </div>
      )}

      {active === "all" ? (
        anyRanking ? (
          <div className="spend-rankings">
            {ranking!.cost.length > 0 && (
              <RankList title="消费金额" unit="按量消费" hide={hide} items={ranking!.cost} format={(v) => formatMoney(v, "CNY", { hide })} />
            )}
            {ranking!.tokens.length > 0 && (
              <RankList title="Tokens 用量" unit="Tokens" items={ranking!.tokens} format={(v) => formatNumber(v)} />
            )}
            {ranking!.requests.length > 0 && ranking!.cost.length === 0 && ranking!.tokens.length === 0 && (
              <RankList title="请求次数" unit="次" items={ranking!.requests} format={(v) => formatNumber(v)} />
            )}
          </div>
        ) : quotas.length > 0 ? (
          <QuotaBars items={quotas} />
        ) : (
          <div className="spend-empty"><span>暂无用量数据</span></div>
        )
      ) : singleMetric === "cost" || singleMetric === "tokens" || singleMetric === "requests" ? (
        <div className="spend-chart">
          <div className="spend-chart-caption">{singleMetric === "cost" ? "消费金额 · CNY" : singleMetric === "tokens" ? "Tokens 用量" : "请求次数"}</div>
          <TrendChart
            series={chartData}
            height={220}
            mode="bar"
            yAxis
            format={(n) => metricValue(singleMetric, n, hide)}
            compactAxis={(n) => axisValue(singleMetric, n, hide)}
          />
        </div>
      ) : singleMetric === "quota" ? (
        <QuotaBars items={quotas} />
      ) : (
        <div className="spend-empty"><span>暂无用量数据</span></div>
      )}
    </section>
  );
}

function RankList({ title, unit, items, format, hide }: {
  title: string; unit: string; items: { id: string; name: string; value: number }[]; format: (v: number) => string; hide?: boolean;
}) {
  const total = items.reduce((a, b) => a + b.value, 0);
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="spend-rank">
      <div className="spend-rank-head"><strong>{title}</strong><span>{unit}</span></div>
      <ul>
        {items.slice(0, 8).map((it) => {
          const share = total > 0 ? (it.value / total) * 100 : 0;
          return (
            <li key={it.id}>
              <ProviderMark providerId={it.id} size={26} rounded={8} />
              <div className="spend-rank-body">
                <div className="spend-rank-line">
                  <strong>{it.name}</strong>
                  <span>{format(it.value)}</span>
                </div>
                <div className="spend-rank-track" role="img" aria-label={`${it.name} 占 ${share.toFixed(0)}%`}>
                  <span style={{ width: `${Math.max(2, (it.value / max) * 100)}%` }} />
                </div>
              </div>
              <em>{share.toFixed(0)}%</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function QuotaBars({ items }: { items: Array<{ id: string; label: string; usedPct: number; used?: number; limit?: number; remaining?: number; unit?: string; unlimited?: boolean; resetAt?: string; note?: string; owner?: ConnectionRecord }> }) {
  return (
    <div className="spend-quota-bars">
      <div className="spend-chart-caption">额度窗口 · 已用比例</div>
      <ul>
        {items.slice(0, 8).map((q, i) => {
          const pct = q.unlimited ? 0 : Math.max(0, Math.min(100, q.usedPct));
          const amount = q.used !== undefined && q.limit !== undefined
            ? `${formatNumber(q.used)} / ${formatNumber(q.limit)}${q.unit ? ` ${q.unit}` : ""}`
            : q.remaining !== undefined ? `剩余 ${formatNumber(q.remaining)}${q.unit ? ` ${q.unit}` : ""}` : undefined;
          return (
            <li key={`${q.owner?.id ?? "q"}-${q.id}-${i}`}>
              <div className="spend-quota-head">
                <div><strong>{q.label}</strong>{q.owner && <small>{q.owner.label}</small>}</div>
                <span>{q.unlimited ? "不限" : `${Math.round(pct)}%`}</span>
              </div>
              <Bar pct={q.unlimited ? 100 : pct} tone={q.unlimited ? "green" : pct >= 90 ? "danger" : pct >= 75 ? "orange" : "ink"} height={8} />
              {(amount || q.resetAt) && (
                <div className="spend-quota-foot">
                  <span>{amount ?? q.note ?? ""}</span>
                  {q.resetAt && <span>重置 {formatDate(q.resetAt)}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
export default SpendRhythm;