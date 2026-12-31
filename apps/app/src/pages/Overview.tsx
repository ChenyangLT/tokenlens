import React, { useMemo, useState } from "react";
import type { ConnectionView } from "@tokenlens/core";
import {
  buildInsights, buildSeries, computeOverview, countdown, currentMonthSpendByDay, displayAmountCny, formatMoney, formatNumber, formatPct,
  getProvider, greeting, monthlySubscriptionCny, providerBreakdown, relativeTime, resolvePlan, shortDate, subscriptionList, toCny, toDisplay, worstQuota, allQuotas, formatDate, estimateRunwayText,
  peakStatuses, peakDescription, formatCountdown, formatCountdownCompact, resolveTimeZone, TIBO_X_URL,
} from "@tokenlens/core";
import {
  AlertTriangle, ArrowRight, ArrowUpRight, CalendarClock, Check, ChevronRight, Clock, CreditCard, Gauge, Info, PiggyBank, Plus, RefreshCw,
  PiggyBank as Piggy, Sparkles, TrendingUp, Wallet, Zap, Hourglass, ReceiptText, Radar, BellRing, Flame, TimerReset,
} from "lucide-react";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { Bar, CountUp, EmptyState, PageHead, ProviderMark, Ring, SectionHead, Segmented, Tag, TrendChart, useNow } from "../components/ui";
import { CardSurface, resolveCardBackground } from "../components/CardBackground";

export function useOverviewData() {
  const { data } = useApp();
  const connections = data?.connections ?? [];
  const settings = data!.settings;
  const overview = useMemo(() => computeOverview(connections, settings), [connections, settings]);
  const breakdown = useMemo(() => providerBreakdown(connections, settings), [connections, settings]);
  const series = useMemo(() => buildSeries(connections, data?.history ?? [], settings, 30), [connections, data?.history, settings]);
  const insights = useMemo(() => buildInsights(connections, settings, overview), [connections, settings, overview]);
  const subs = useMemo(() => subscriptionList(connections, settings), [connections, settings]);
  return { connections, settings, overview, breakdown, series, insights, subs };
}

function insightIcon(icon: string) {
  const map: Record<string, React.ReactNode> = {
    alert: <AlertTriangle size={18} />, spark: <Sparkles size={18} />, gauge: <Gauge size={18} />, wallet: <Wallet size={18} />,
    piggy: <PiggyBank size={18} />, hourglass: <Hourglass size={18} />, clock: <Clock size={18} />, infinity: <Zap size={18} />, check: <Check size={18} />,
  };
  return map[icon] ?? <Info size={18} />;
}

export function handleInsightTarget(target: string | undefined, ctx: ReturnType<typeof useApp>) {
  if (!target) return;
  const { setTab, openDetail, openAdd, importDemo } = ctx;
  if (target === "demo") { void importDemo(); return; }
  if (target.startsWith("edit:")) { openAdd({ connectionId: target.slice(5) }); return; }
  if (target.startsWith("open:")) { openDetail(target.slice(5)); return; }
  if (target.startsWith("settings:")) {
    setTab("settings");
    window.setTimeout(() => {
      document.getElementById("set-budget")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("set-budget")?.classList.add("flash");
      window.setTimeout(() => document.getElementById("set-budget")?.classList.remove("flash"), 1800);
    }, 80);
    return;
  }
  if (target.startsWith("tab:")) { setTab(target.slice(4) as any); return; }
  if (target.startsWith("http")) openExternal(target);
}

function labelNext(next: "高峰" | "谷时") { return next === "高峰" ? "高峰" : "谷时"; }

export default function Overview() {
  const ctx = useApp();
  const { data, refresh, refreshing, openAdd, setTab, openDetail } = ctx;
  const { connections, settings, overview, breakdown, series, insights, subs } = useOverviewData();
  const [chartDays, setChartDays] = useState<7 | 14 | 30>(14);
  const now = useNow(1000);
  const [radarBusy, setRadarBusy] = useState(false);
  const { refreshRadar } = ctx;
  const radar = data?.radar;
  const peaks = useMemo(() => peakStatuses(now), [now]);
  const peakTz = resolveTimeZone(settings.peakTimeZone);
  const connectedProviders = useMemo(() => new Set(connections.map((c) => c.providerId)), [connections]);
  const radarProb = radar?.probability;
  const radarGlobal = radar?.global ?? (radarProb ? { p24: radarProb.p24, p48: radarProb.p48 } : null);
  async function onRadarRefresh() {
    setRadarBusy(true);
    try { await refreshRadar(true); } finally { setRadarBusy(false); }
  }
  const recentEvents = useMemo(() => {
    if (!radar) return [];
    const nowMs = now.getTime();
    return (radar.events ?? [])
      .filter((e) => Number.isFinite(e.at))
      .sort((a, b) => b.at - a.at)
      .slice(0, 4)
      .map((e) => ({ ...e, past: e.at <= nowMs }));
  }, [radar, now]);
  const currency = settings.currency;
  const fx = settings.fxUSDCNY;
  const hide = settings.hideAmounts;
  const totalDisplay = toDisplay(overview.totalBalanceCny, currency, fx);
  const moneyFmt = (n: number) => formatMoney(n, currency, { hide });
  const cnyFmt = (n: number) => formatMoney(n, "CNY", { hide });

  const spendSeries = useMemo(() => series.slice(-chartDays).map((p) => ({ label: shortDate(p.date), value: p.spendCny })), [series, chartDays]);
  const periodSpend = spendSeries.reduce((a, b) => a + b.value, 0);
  const todaySeries = series[series.length - 1];
  const yesterdaySeries = series[series.length - 2];
  const todayDelta = todaySeries && yesterdaySeries && yesterdaySeries.spendCny > 0
    ? ((todaySeries.apiSpendCny - yesterdaySeries.apiSpendCny) / yesterdaySeries.apiSpendCny) * 100 : null;
  const balanceDisplaySub = currency === "CNY" ? `≈ ${formatMoney(overview.totalBalanceCny / fx, "USD", { hide })}` : `≈ ${formatMoney(overview.totalBalanceCny, "CNY", { hide })}`;
  const quotaProviders = connections.filter((c) => c.enabled && allQuotas(c).length > 0 && !c.snapshot?.tokenPlan);
  const tokenPlans = connections.filter((c) => c.enabled && c.snapshot?.tokenPlan);
  const topProviders = breakdown.filter((b) => b.balanceCny > 0).slice(0, 5);
  const topTotal = topProviders.reduce((a, b) => a + b.balanceCny, 0);

  const hourly = greeting(now);
  return (
    <div className="page overview-page">
      <PageHead
        eyebrow={`${new Date().toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" })} · ${overview.monthLabel}`}
        title={`${hourly}，你的 AI 额度还好吗？`}
        desc={connections.length ? `已为你汇总 ${overview.activeCount} 个启用中的账户${data?.demo ? " · 当前是演示数据" : ""}` : "连接账号后，余额和额度会自动出现在这里"}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? "spin" : ""} /> {refreshing ? "同步中…" : "全部刷新"}
            </button>
            <button className="btn btn-primary" onClick={() => openAdd()}>
              <Plus size={17} /> 添加账号
            </button>
          </>
        }
      />

      <section className="hero-grid enter-stagger">
        <div className="hero-card">
          <div className="hero-deco hero-deco-a" aria-hidden="true" />
          <div className="hero-deco hero-deco-b" aria-hidden="true" />
          <div className="hero-main">
            <div className="hero-label">
              <span className="live-dot" /> 全部 AI 余额合计
              <span className="hero-currency">{currency}</span>
            </div>
            <div className="hero-amount">
              {settings.hideAmounts ? "••••" : <CountUp value={totalDisplay} format={(n) => moneyFmt(n)} />}
            </div>
            <div className="hero-sub">
              <span>{balanceDisplaySub}</span>
              <span className="hero-sep" />
              <span>{overview.activeCount} 个账户在线</span>
              {overview.errorCount > 0 && <><span className="hero-sep" /><span className="hero-warn">{overview.errorCount} 个同步异常</span></>}
            </div>
          </div>
          <div className="hero-side">
            <div className="hero-health">
              <Ring value={overview.health.score} size={126} stroke={10} color="#C7F24E" track="rgba(255,255,255,.12)">
                <strong className="hero-ring-score">{overview.health.score}</strong>
                <span>健康分</span>
              </Ring>
              <div className="hero-health-text">
                <span className={`health-pill health-${overview.health.label}`}>{overview.health.label}</span>
                <p>{overview.health.score >= 80 ? "余额充足，额度宽松，保持得很好。" : overview.health.score >= 60 ? "整体稳健，个别额度可以留意。" : overview.health.score >= 38 ? "有账户额度开始吃紧，建议看看提醒。" : "余额或额度偏紧，尽快处理下面的提醒。"}</p>
              </div>
            </div>
            <div className="hero-quick">
              {overview.lowBalanceCount > 0 && <Tag tone="orange">{overview.lowBalanceCount} 个低余额</Tag>}
              {overview.quotaRiskCount > 0 && <Tag tone="danger">{overview.quotaRiskCount} 个额度告急</Tag>}
              {overview.lowBalanceCount === 0 && overview.quotaRiskCount === 0 && <Tag tone="green">没有紧急提醒</Tag>}
              {data?.demo && <Tag tone="ink">演示模式</Tag>}
            </div>
          </div>
        </div>
      </section>

      <section className="block enter token-plan-block">
        <SectionHead
          title="Token Plan 额度"
          desc="和账户余额放在一起，套餐还剩多少一眼就看到"
          action={<button className="link-btn" onClick={() => setTab("accounts")}>全部账户 <ChevronRight size={14} /></button>}
        />
        {tokenPlans.length === 0 ? (
          <div className="card soft-empty">
            <div className="soft-empty-icon"><Zap size={22} /></div>
            <div>
              <strong>还没有 Token Plan 套餐</strong>
              <p>接入千问 Token Plan、Kimi Code 等套餐后，剩余额度、到期时间与自动续费会固定显示在余额下方。</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => openAdd({ providerId: "qwen" })}>接入 Token Plan</button>
          </div>
        ) : (
          <div className="overview-tp-grid">
            {tokenPlans.map((c) => {
              const tp = c.snapshot!.tokenPlan!;
              const pct = tp.remainingPct ?? (tp.totalCredits && tp.remainingCredits !== undefined ? (tp.remainingCredits / tp.totalCredits) * 100 : 0);
              const p = getProvider(c.providerId);
              return (
                <CardSurface
                  key={c.id}
                  as="button"
                  className="overview-tp-card"
                  config={resolveCardBackground(settings, c.providerId)}
                  onClick={() => openDetail(c.id)}
                >
                  <div className="otp-head">
                    <ProviderMark providerId={c.providerId} size={38} rounded={12} />
                    <div className="otp-title">
                      <strong>{c.label}</strong>
                      <span>{[tp.edition, tp.specName ?? tp.specCode].filter(Boolean).join(" · ") || p.name}</span>
                    </div>
                    <span className={`otp-pct ${pct <= 15 ? "is-low" : pct <= 35 ? "is-mid" : ""}`}>剩余 {pct.toFixed(1)}%</span>
                  </div>
                  <div className="otp-num">
                    <strong>{settings.hideAmounts ? "••••" : tp.remainingCredits !== undefined ? tp.remainingCredits.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}</strong>
                    {tp.totalCredits ? <small>/ {tp.totalCredits.toLocaleString("zh-CN", { maximumFractionDigits: 0 })} Credits</small> : null}
                  </div>
                  <Bar pct={pct} tone={pct <= 15 ? "danger" : pct <= 35 ? "orange" : "green"} height={7} />
                  <div className="otp-foot">
                    <span>{tp.remainingDays !== undefined ? `剩余 ${tp.remainingDays} 天` : tp.status ?? p.name}</span>
                    <span>{tp.autoRenew ? "自动续费" : "不自动续费"}</span>
                    {tp.endAt && <span>到期 {formatDate(tp.endAt)}</span>}
                  </div>
                </CardSurface>
              );
            })}
          </div>
        )}
      </section>

      <section className="stat-grid enter-stagger">
        <div className="stat-card">
          <div className="stat-icon stat-icon-green"><ReceiptText size={19} /></div>
          <div className="stat-body">
            <span className="stat-label">本月已花费</span>
            <strong className="stat-value">{cnyFmt(overview.monthSpendAllCny)}</strong>
            {settings.monthlyBudget > 0 ? (
              <>
                <Bar pct={overview.budgetPct} tone={overview.budgetPct >= 100 ? "danger" : overview.budgetPct >= 75 ? "orange" : "ink"} height={7} />
                <span className="stat-sub">预算 {formatMoney(settings.monthlyBudget, "CNY", { hide })} · 已用 {overview.budgetPct.toFixed(0)}%</span>
              </>
            ) : (
              <span className="stat-sub">还没设预算 · <button className="link-btn" onClick={() => handleInsightTarget("settings:budget", ctx)}>设一个月度预算</button></span>
            )}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-orange"><Zap size={19} /></div>
          <div className="stat-body">
            <span className="stat-label">今日 API 消耗</span>
            <strong className="stat-value">{cnyFmt(overview.todaySpendCny)}</strong>
            <span className="stat-sub">{todayDelta === null ? "今天还没有可对比的数据" : `较昨日 ${todayDelta >= 0 ? "上升" : "下降"} ${Math.abs(todayDelta).toFixed(0)}%`}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue"><CreditCard size={19} /></div>
          <div className="stat-body">
            <span className="stat-label">订阅月费</span>
            <strong className="stat-value">{cnyFmt(overview.subscriptionMonthlyCny)}</strong>
            <span className="stat-sub">年化约 {formatMoney(overview.subscriptionMonthlyCny * 12, "CNY", { hide })}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-ink"><Hourglass size={19} /></div>
          <div className="stat-body">
            <span className="stat-label">可用时长</span>
            <strong className="stat-value">{overview.runwayMonths === null ? "—" : overview.runwayMonths >= 12 ? "1 年+" : `${overview.runwayMonths.toFixed(1)} 个月`}</strong>
            <span className="stat-sub">按本月 API 消耗估算 · 健康分 {overview.health.score}</span>
          </div>
        </div>
      </section>

      {insights.length > 0 && (
        <section className="block enter">
          <SectionHead title="需要你看一眼" desc="自动分析你的余额、额度和花费，按紧急程度排序" />
          <div className="insight-strip">
            {insights.slice(0, 6).map((ins, i) => (
              <div key={ins.id} className={`insight-card insight-${ins.tone}`} style={{ animationDelay: `${i * 60}ms` }}>
                <div className="insight-icon">{insightIcon(ins.icon)}</div>
                <div className="insight-text">
                  <strong>{ins.title}</strong>
                  <p>{ins.body}</p>
                </div>
                {ins.actionLabel && (
                  <button className="insight-action" onClick={() => handleInsightTarget(ins.actionTarget, ctx)}>
                    {ins.actionLabel} <ArrowRight size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(settings.radarEnabled || settings.showPeak) && (
        <div className="overview-cols radar-peak-cols">
          {settings.radarEnabled && (
            <section className="card radar-card enter">
              <SectionHead
                title="Tibo 重置雷达"
                desc={radar?.updatedAt ? `Codex 全球重置预测 · 更新于 ${relativeTime(new Date(radar.updatedAt).toISOString(), now)}` : "盯紧 Tibo 的 Codex 使用额度重置与赠送"}
                action={
                  <button className="link-btn" onClick={() => void onRadarRefresh()} disabled={radarBusy}>
                    <RefreshCw size={13} className={radarBusy ? "spin" : ""} /> {radarBusy ? "扫描中…" : "立即扫描"}
                  </button>
                }
              />
              {!radar ? (
                <div className="radar-empty">
                  <Radar size={22} />
                  <div><strong>还没有扫描结果</strong><p>点击「立即扫描」获取 codex-reset.com 的最新预测。后台会按设置每 {Math.max(5, settings.radarIntervalMinutes)} 分钟自动更新。</p></div>
                </div>
              ) : (
                <>
                  {radar.error && !radarProb && (
                    <div className="radar-warn"><AlertTriangle size={15} /><span>暂时无法连接雷达源：{radar.error}</span></div>
                  )}
                  <div className="radar-probs">
                    <div className="radar-prob">
                      <span>24 小时内重置</span>
                      <strong>{radarProb ? Math.round(radarProb.p24) : radarGlobal ? Math.round(radarGlobal.p24) : "—"}<small>%</small></strong>
                      <Bar pct={radarProb?.p24 ?? radarGlobal?.p24 ?? 0} tone="green" height={6} />
                    </div>
                    <div className="radar-prob">
                      <span>48 小时内重置</span>
                      <strong>{radarProb ? Math.round(radarProb.p48) : radarGlobal ? Math.round(radarGlobal.p48) : "—"}<small>%</small></strong>
                      <Bar pct={radarProb?.p48 ?? radarGlobal?.p48 ?? 0} tone="orange" height={6} />
                    </div>
                    <div className="radar-meta">
                      <div>
                        <span>预测有效期</span>
                        <strong>{radar.expiresAt ? (radar.expiresAt > now.getTime() ? `${formatCountdownCompact(radar.expiresAt - now.getTime())}后过期` : "已过期，等待刷新") : "—"}</strong>
                      </div>
                      <div>
                        <span>模型版本</span>
                        <strong>{radarProb?.combined ? "综合模型" : radarProb ? "实时模型" : "仅事件流"}</strong>
                      </div>
                    </div>
                  </div>
                  {radar.announcement && (
                    <div className={`radar-announce ${radar.announcement.strong ? "strong" : ""}`}>
                      <BellRing size={15} />
                      <span>
                        {radar.announcement.kind === "global" ? "Tibo 已宣布全球重置" : radar.announcement.kind === "banked" ? "Tibo 提到赠送 credits" : "Tibo 有新的重置相关发言"}
                        {radar.announcement.score !== null ? ` · 置信度 ${radar.announcement.score}` : ""}
                        {radar.announcement.strong ? " · 强信号" : ""}
                      </span>
                      {Number.isFinite(radar.announcement.at) && <em>{relativeTime(new Date(radar.announcement.at).toISOString(), now)}</em>}
                    </div>
                  )}
                  {recentEvents.length > 0 && (
                    <ul className="radar-events">
                      {recentEvents.map((e, i) => (
                        <li key={`${e.kind}-${e.at}-${i}`} className={e.past ? "is-past" : "is-next"}>
                          <span className={`radar-dot ${e.kind === "global" ? "global" : "banked"}`} />
                          <div>
                            <strong>{e.kind === "global" ? "额度重置" : "赠送 Credits"}</strong>
                            <span>{formatDate(new Date(e.at).toISOString())} {new Date(e.at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</span>
                          </div>
                          <em>{e.past ? "已过" : formatCountdownCompact(e.at - now.getTime())}</em>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="radar-foot">
                    <span>来源：{radar.source}{radar.feedCheckedAt ? ` · 事件流 ${relativeTime(new Date(radar.feedCheckedAt).toISOString(), now)}` : ""}</span>
                    <button className="link-btn" onClick={() => openExternal(radar.xUrl ?? TIBO_X_URL)}>查看 @thsottiaux <ArrowUpRight size={13} /></button>
                  </div>
                </>
              )}
            </section>
          )}
          {settings.showPeak && (
            <section className="card peak-card enter">
              <SectionHead title="峰谷时段" desc={`当前显示时区：${peakTz} · 谷时调用更划算`} />
              <ul className="peak-list">
                {peaks.map((s) => {
                  const desc = peakDescription(s, settings.peakTimeZone);
                  const p = s.providerId ? getProvider(s.providerId) : null;
                  const connected = s.providerId ? connectedProviders.has(s.providerId) : false;
                  return (
                    <li key={s.ruleId} className={`peak-item ${s.inPeak ? "is-peak" : "is-off"} ${connected ? "" : "is-dim"}`}>
                      <div className="peak-head">
                        {s.providerId && <ProviderMark providerId={s.providerId} size={34} rounded={10} muted={!connected} />}
                        <div className="peak-name">
                          <strong>{s.name}</strong>
                          <span>{desc.rangeText} · {s.inPeak ? "现在是高峰" : "现在是谷时"}{connected ? "" : " · 未连接"}</span>
                        </div>
                        <Tag tone={s.inPeak ? "orange" : "green"}>{s.inPeak ? <><Flame size={12} /> 高峰</> : <><TimerReset size={12} /> 谷时</>}</Tag>
                      </div>
                      <div className="peak-track">
                        <Bar pct={s.progress * 100} tone={s.inPeak ? "orange" : "green"} height={6} />
                        <div className="peak-scale">
                          <span>{formatCountdown(now.getTime() - s.start)}</span>
                          <span>距转{labelNext(s.nextLabel)} <b>{formatCountdown(s.msToChange)}</b></span>
                        </div>
                      </div>
                      {s.note && <p className="peak-note">{s.note}</p>}
                    </li>
                  );
                })}
              </ul>
              <div className="peak-foot">
                <span>{settings.peakAlertLeadMinutes > 0 ? `切换前 ${settings.peakAlertLeadMinutes} 分钟会提醒你` : "切换提醒已关闭"}</span>
                <button className="link-btn" onClick={() => setTab("settings")}>调整高峰设置 <ChevronRight size={13} /></button>
              </div>
            </section>
          )}
        </div>
      )}

      <div className="overview-cols">
        <section className="card chart-card enter">
          <SectionHead
            title="花费节奏"
            desc={`近 ${chartDays} 天共 ${cnyFmt(periodSpend)} · 日均 ${cnyFmt(periodSpend / chartDays)}`}
            action={<Segmented size="sm" value={String(chartDays)} onChange={(v) => setChartDays(Number(v) as 7 | 14 | 30)} options={[{ value: "7", label: "7 天" }, { value: "14", label: "14 天" }, { value: "30", label: "30 天" }]} />}
          />
          <TrendChart series={spendSeries} height={220} format={(n) => formatMoney(n, "CNY", { hide: settings.hideAmounts })} />
          <div className="chart-foot">
            <div><span>近 {chartDays} 天总计</span><strong>{cnyFmt(periodSpend)}</strong></div>
            <div><span>本月至今</span><strong>{cnyFmt(overview.monthSpendAllCny)}</strong></div>
            <div><span>预计月末</span><strong>{cnyFmt((() => { const days = new Date().getDate(); return days > 0 ? (overview.monthSpendAllCny / days) * new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() : 0; })())}</strong></div>
          </div>
        </section>

        <section className="card enter">
          <SectionHead title="余额分布" desc={topTotal > 0 ? `${topProviders.length} 家服务商 · 合计 ${cnyFmt(topTotal)}` : "连接按量付费账户后显示"} />
          {topProviders.length === 0 ? (
            <EmptyState icon={<Wallet size={24} />} title="还没有余额数据" body="连接 DeepSeek、Kimi、OpenRouter 等按量账户后，这里会出现分布图。" action={<button className="btn btn-primary btn-sm" onClick={() => openAdd()}><Plus size={15} /> 连接账户</button>} />
          ) : (
            <>
              <div className="stack-bar" role="img" aria-label="各服务商余额占比">
                {topProviders.map((p) => (
                  <span key={p.providerId} style={{ width: `${topTotal > 0 ? (p.balanceCny / topTotal) * 100 : 0}%`, background: p.color, animationDelay: "120ms" }} title={`${p.name} ${p.sharePct.toFixed(1)}%`} />
                ))}
              </div>
              <ul className="dist-list">
                {topProviders.map((p, i) => (
                  <li key={p.providerId} style={{ animationDelay: `${i * 60}ms` }}>
                    <ProviderMark providerId={p.providerId} size={36} rounded={11} />
                    <div className="dist-name">
                      <strong>{p.name}</strong>
                      <span>{p.sharePct.toFixed(1)}%{p.monthSpendCny > 0 ? ` · 本月 ${cnyFmt(p.monthSpendCny)}` : ""}</span>
                    </div>
                    <div className="dist-amount">
                      <strong>{displayAmountCny(p.balanceCny, settings)}</strong>
                      <span>{p.balance && p.balance.currency !== settings.currency ? formatMoney(p.balance.amount, p.balance.currency, { hide }) : ""}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section className="block enter">
        <SectionHead title="额度哨兵" desc="编程套餐、Coding Plan 的剩余额度一览" action={<button className="link-btn" onClick={() => setTab("quotas")}>全部额度 <ChevronRight size={14} /></button>} />
        {quotaProviders.length === 0 ? (
          <div className="card soft-empty">
            <div className="soft-empty-icon"><Gauge size={22} /></div>
            <div>
              <strong>还没有套餐额度可以监控</strong>
              <p>连接 Kimi Code、智谱 GLM、Claude Code、Codex 或 Copilot 后，这里会实时显示 5 小时 / 每周 / 每月窗口。</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => openAdd({ providerId: "kimi-code" })}>连接编程套餐</button>
          </div>
        ) : (
          <div className="quota-grid">
            {quotaProviders.map((c, idx) => {
              const quotas = allQuotas(c);
              const worst = worstQuota(c);
              const plan = resolvePlan(c);
              return (
                <button key={c.id} className="quota-card" style={{ animationDelay: `${idx * 60}ms` }} onClick={() => openDetail(c.id)}>
                  <div className="quota-card-head">
                    <ProviderMark providerId={c.providerId} size={36} rounded={11} />
                    <div>
                      <strong>{c.label}</strong>
                      <span>{plan?.name ?? getProvider(c.providerId).name}</span>
                    </div>
                    {worst && <span className="quota-card-worst">{worst.unlimited ? "不限" : `剩余 ${Math.round(100 - worst.usedPct)}%`}</span>}
                  </div>
                  <div className="quota-card-bars">
                    {quotas.slice(0, 3).map((q) => (
                      <div key={q.id} className="quota-bar-row">
                        <span>{q.label}</span>
                        <Bar pct={q.unlimited ? 100 : Math.max(0, 100 - q.usedPct)} tone={q.unlimited ? "green" : q.usedPct >= 90 ? "danger" : q.usedPct >= 75 ? "orange" : "green"} height={6} />
                        <em>{q.unlimited ? "不限" : `${Math.round(100 - q.usedPct)}% 剩余`}</em>
                      </div>
                    ))}
                  </div>
                  <div className="quota-card-foot">
                    {quotas.find((q) => q.resetAt) ? <><Clock size={13} /> {quotas.find((q) => q.resetAt)!.label}重置 {countdown(quotas.find((q) => q.resetAt)!.resetAt, now)}</> : <span>点击查看详情</span>}
                    <ArrowUpRight size={14} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="overview-cols">
        <section className="card enter">
          <SectionHead title="订阅账单" desc={`${subs.length} 个付费订阅 · 每月 ${cnyFmt(overview.subscriptionMonthlyCny)}`} action={<button className="link-btn" onClick={() => setTab("subs")}>管理订阅 <ChevronRight size={14} /></button>} />
          {subs.length === 0 ? (
            <EmptyState icon={<CreditCard size={24} />} title="还没有记录订阅" body="ChatGPT Plus、Claude Max、Cursor Pro 等固定月费都可以记在这里，统一看总成本和续费日。" action={<button className="btn btn-ghost btn-sm" onClick={() => { setTab("subs"); }}>去添加订阅</button>} />
          ) : (
            <ul className="sub-list compact">
              {subs.slice(0, 4).map((s) => (
                <li key={s.connection.id}>
                  <ProviderMark providerId={s.providerId} size={34} rounded={10} />
                  <div className="sub-info"><strong>{s.name}</strong><span>{s.planName}{s.renewAt ? ` · ${formatDate(s.renewAt)} 续费` : ""}</span></div>
                  <div className="sub-price"><strong>{formatMoney(s.monthlyCny, "CNY", { hide })}</strong><span>/ 月</span></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card enter">
          <SectionHead title="账户速览" desc="最近同步状态" action={<button className="link-btn" onClick={() => setTab("accounts")}>全部账户 <ChevronRight size={14} /></button>} />
          {connections.length === 0 ? (
            <EmptyState icon={<Sparkles size={24} />} title="等待第一个账户" />
          ) : (
            <ul className="mini-accounts">
              {connections.slice(0, 5).map((c) => {
                const p = getProvider(c.providerId);
                const worst = worstQuota(c);
                return (
                  <li key={c.id} onClick={() => openDetail(c.id)}>
                    <ProviderMark providerId={c.providerId} size={34} rounded={10} />
                    <div className="mini-acc-name"><strong>{c.label}</strong><span>{c.lastError ? <em className="text-danger">同步异常</em> : c.snapshot?.sourceLabel ?? p.name}</span></div>
                    <div className="mini-acc-val">
                      {c.snapshot?.balance ? <strong>{formatMoney(c.snapshot.balance.amount, c.snapshot.balance.currency, { hide })}</strong> : worst ? <strong>{Math.round(100 - worst.usedPct)}% <small>剩余</small></strong> : <strong className="text-muted">—</strong>}
                      <span>{c.enabled ? relativeTime(c.lastSyncAt, now) : "已暂停"}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
