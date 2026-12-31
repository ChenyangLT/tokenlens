import React, { useMemo, useState } from "react";
import { buildSeries, computeOverview, displayAmountCny, formatMoney, getProvider, providerBreakdown, shortDate, toCny } from "@tokenlens/core";
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, Coins, Flame, LineChart, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useApp } from "../store";
import { Bar, EmptyState, PageHead, ProviderMark, SectionHead, Segmented, Tag, TrendChart } from "../components/ui";

type Range = 7 | 30 | 90;
type Metric = "spend" | "balance";

export default function Trends() {
  const { data, openDetail, openAdd } = useApp();
  const [range, setRange] = useState<Range>(30);
  const [metric, setMetric] = useState<Metric>("spend");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const connections = data?.connections ?? [];
  const settings = data?.settings;
  const history = data?.history ?? [];

  const allSeries = useMemo(() => (settings ? buildSeries(connections, history, settings, 90) : []), [connections, history, settings]);
  const series = useMemo(() => allSeries.slice(-range), [allSeries, range]);
  const overview = useMemo(() => (settings ? computeOverview(connections, settings) : null), [connections, settings]);
  const breakdown = useMemo(() => (settings ? providerBreakdown(connections, settings) : []), [connections, settings]);
  if (!settings || !overview) return null;
  const hide = settings.hideAmounts;
  const cny = (n: number) => formatMoney(n, "CNY", { hide });
  const display = (n: number) => displayAmountCny(n, settings);

  const filteredSeries = useMemo(() => series.map((p) => ({
    date: p.date,
    spend: providerFilter === "all" ? p.spendCny : (p.byProvider[providerFilter] ?? 0),
    api: providerFilter === "all" ? p.apiSpendCny : (p.byProvider[providerFilter] ?? 0),
    sub: providerFilter === "all" ? p.spendSubCny : 0,
    balance: p.balanceCny,
    total: p.spendCny,
  })), [series, providerFilter]);

  const totalSpend = filteredSeries.reduce((a, p) => a + p.spend, 0);
  const totalAllSpend = series.reduce((a, p) => a + p.spendCny, 0);
  const avg = totalSpend / Math.max(1, series.length);
  const peak = filteredSeries.reduce((a, p) => (p.spend > a.spend ? p : a), filteredSeries[0] ?? { date: "", spend: 0, balance: 0, total: 0 });
  const first = series[0];
  const last = series[series.length - 1];
  const balanceDelta = first && last ? last.balanceCny - first.balanceCny : 0;
  const spendPrev = allSeries.length >= range * 2 ? allSeries.slice(-range * 2, -range).reduce((a, p) => a + p.spendCny, 0) : null;
  const momPct = spendPrev && spendPrev > 0 ? ((totalAllSpend - spendPrev) / spendPrev) * 100 : null;

  const chart = filteredSeries.map((p) => ({ label: shortDate(p.date), value: metric === "spend" ? p.api : p.balance, sub: metric === "spend" && p.sub > 0 ? p.sub : undefined, total: metric === "spend" ? p.spend : undefined }));
  const dataDays = new Set(history.map((h) => { const d = new Date(h.at); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })).size;
  const rangeBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const p of series) for (const [id, v] of Object.entries(p.byProvider)) totals[id] = (totals[id] ?? 0) + v;
    return Object.entries(totals).map(([id, spendCny]) => ({ id, spendCny, pct: totalAllSpend > 0 ? (spendCny / totalAllSpend) * 100 : 0 })).sort((a, b) => b.spendCny - a.spendCny);
  }, [series, totalAllSpend]);
  const activeProviders = useMemo(() => {
    const ids = new Set<string>();
    for (const p of series) for (const [id, v] of Object.entries(p.byProvider)) if (v > 0) ids.add(id);
    return [...ids];
  }, [series]);

  if (connections.length === 0) {
    return (
      <div className="page trends-page">
        <PageHead eyebrow="趋势" title="花费与余额走势" desc="把每天的花费、余额变化画成曲线，找到烧钱节奏" />
        <div className="card enter"><EmptyState icon={<LineChart size={28} />} title="还没有趋势数据" body="连接账户并刷新几次后，这里会按天记录余额与花费；也可以先加载演示数据看看效果。" action={<button className="btn btn-primary" onClick={() => openAdd()}><Wallet size={16} /> 连接账户</button>} /></div>
      </div>
    );
  }

  return (
    <div className="page trends-page">
      <PageHead
        eyebrow="趋势"
        title="花费与余额走势"
        desc={`最近 ${range} 天 · 数据来自每次同步自动记录的历史快照`}
        actions={<Segmented value={String(range)} onChange={(v) => setRange(Number(v) as Range)} options={[{ value: "7", label: "7 天" }, { value: "30", label: "30 天" }, { value: "90", label: "90 天" }]} />}
      />

      <div className="trend-stats enter-stagger">
        <div className="card trend-stat">
          <div className="ts-top"><span>区间总花费</span><div className="ts-icon"><Coins size={16} /></div></div>
          <strong>{cny(totalSpend)}</strong>
          <small>{momPct === null ? `日均 ${cny(avg)}` : <><span className={momPct >= 0 ? "up" : "down"}>{momPct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(momPct).toFixed(0)}%</span> 较前 {range} 天</>}</small>
        </div>
        <div className="card trend-stat">
          <div className="ts-top"><span>日均花费</span><div className="ts-icon"><BarChart3 size={16} /></div></div>
          <strong>{cny(avg)}</strong>
          <small>按 {series.length} 天平均 · 本月累计 {cny(overview.monthSpendAllCny)}</small>
        </div>
        <div className="card trend-stat">
          <div className="ts-top"><span>花费最高的一天</span><div className="ts-icon"><Flame size={16} /></div></div>
          <strong>{peak && peak.spend > 0 ? cny(peak.spend) : "—"}</strong>
          <small>{peak && peak.spend > 0 ? `${shortDate(peak.date)}（${peak.date}）` : "区间内暂无花费"}</small>
        </div>
        <div className="card trend-stat">
          <div className="ts-top"><span>余额净变化</span><div className="ts-icon">{balanceDelta >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}</div></div>
          <strong className={balanceDelta > 0 ? "up" : balanceDelta < 0 ? "down" : ""}>{balanceDelta >= 0 ? "+" : ""}{cny(balanceDelta)}</strong>
          <small>当前总余额 {display(overview.totalBalanceCny)}</small>
        </div>
      </div>

      <section className="card chart-card enter">
        <SectionHead
          title={metric === "spend" ? "每日花费" : "每日总余额"}
          desc={metric === "spend" ? "按历史快照计算的每日支出，悬停查看当天明细" : "所有按量账户的余额合计变化"}
          action={<Segmented value={metric} onChange={setMetric} options={[{ value: "spend", label: "花费" }, { value: "balance", label: "余额" }]} />}
        />
        {activeProviders.length > 1 && metric === "spend" && (
          <div className="filter-chips provider-chips">
            <button className={`chip ${providerFilter === "all" ? "chip-on" : ""}`} onClick={() => setProviderFilter("all")}>全部服务商</button>
            {activeProviders.map((id) => {
              const p = getProvider(id);
              return <button key={id} className={`chip ${providerFilter === id ? "chip-on" : ""}`} onClick={() => setProviderFilter(id)}><span className="chip-dot" style={{ background: p.color }} />{p.name}</button>;
            })}
          </div>
        )}
        <TrendChart key={`${range}-${metric}-${providerFilter}`} series={chart} height={290} mode={metric === "balance" ? "area" : "bar"} stackSub={metric === "spend" && providerFilter === "all"} yAxis compactAxis={(n) => formatMoney(n, "CNY", { hide, compact: true })} color={providerFilter !== "all" ? getProvider(providerFilter).color : "var(--ink)"} format={(n) => formatMoney(n, "CNY", { hide })} />
        {metric === "spend" && providerFilter === "all" && (
          <div className="chart-legend">
            <span><i className="legend-dot legend-api" /> API 花费</span>
            <span><i className="legend-dot legend-sub" /> 订阅折算（月费 ÷ 30 × 接入天数）</span>
          </div>
        )}
        {metric === "spend" && providerFilter !== "all" && (
          <p className="chart-note">当前只显示 {getProvider(providerFilter).name} 的花费，区间合计 {cny(totalSpend)}；全部服务商合计 {cny(totalAllSpend)}。</p>
        )}
        {dataDays < 2 && (
          <p className="chart-note">目前只有 {dataDays} 天的历史快照。账户接入后每天同步都会记录一笔，趋势会随使用逐渐完整；订阅月费按接入后的天数折算（月费 ÷ 30）。</p>
        )}
      </section>

      <div className="trend-cols">
        <section className="card enter">
          <SectionHead title="花费构成" desc={`最近 ${range} 天各服务商占比`} />
          {rangeBreakdown.length === 0 ? (
            <EmptyState icon={<BarChart3 size={24} />} title="区间内暂无花费记录" body="只要发生过订阅或 API 消耗，这里就会出现拆分。" />
          ) : (
            <ul className="breakdown-list">
              {rangeBreakdown.map((b, i) => {
                const p = getProvider(b.id);
                return (
                  <li key={b.id}>
                    <ProviderMark providerId={b.id} size={34} rounded={10} />
                    <div className="bd-main">
                      <div className="bd-line"><strong>{p.name}</strong><span>{cny(b.spendCny)} · {b.pct.toFixed(1)}%</span></div>
                      <Bar pct={b.pct} tone="ink" height={6} style={{ ["--bar-color" as any]: p.color }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card enter">
          <SectionHead title="历史明细" desc="逐日花费与总余额" />
          <div className="history-table-wrap">
            <table className="history-table">
              <thead><tr><th>日期</th><th>API 花费</th><th>订阅折算</th><th>总余额</th></tr></thead>
              <tbody>
                {[...series].reverse().slice(0, 14).map((p) => (
                  <tr key={p.date}>
                    <td><CalendarDays size={13} /> {shortDate(p.date)}<small>周{["日", "一", "二", "三", "四", "五", "六"][new Date(p.date + "T00:00:00").getDay()]}</small></td>
                    <td>{p.apiSpendCny > 0 ? cny(p.apiSpendCny) : <span className="text-muted">—</span>}</td>
                    <td>{p.spendSubCny > 0 ? cny(p.spendSubCny) : <span className="text-muted">—</span>}</td>
                    <td>{p.balanceCny > 0 ? display(p.balanceCny) : <span className="text-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredSeries.length > 14 && <p className="table-foot">仅显示最近 14 天 · 上方图表包含全部 {filteredSeries.length} 天</p>}
        </section>
      </div>
    </div>
  );
}
