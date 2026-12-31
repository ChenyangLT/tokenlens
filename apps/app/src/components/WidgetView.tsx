import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  allQuotas, computeOverview, effectiveSnapshot, formatMoney, formatNumber, peakStatusFor, relativeTime, toCny, toDisplay, worstQuota,
} from "@tokenlens/core";
import {
  ChevronRight, LayoutDashboard, Minus, Pin, Plus, RefreshCw, RotateCcw, Sparkles, X,
} from "lucide-react";
import { useApp } from "../store";
import { isDesktop } from "../backend";
import { Bar, ProviderMark, Spinner, useNow } from "./ui";
import { CardSurface, resolveCardBackground } from "./CardBackground";

function openDashboard(tab?: string) {
  const bridge = window.tokenlensDesktop;
  if (bridge) {
    bridge.windowControls.openDashboard();
    return;
  }
  window.open(`./index.html${tab ? `#tab=${tab}` : ""}`, "_blank", "noopener");
}

function countdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "即将切换";
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 24) return `${Math.floor(h / 24)}天${h % 24}小时`;
  if (h > 0) return `${h}小时${m}分`;
  return `${m}分钟`;
}

export default function WidgetView() {
  const { data, loading, refresh, refreshing, refreshingIds, saveSettings } = useApp();
  const now = useNow(60000);
  const rootRef = useRef<HTMLDivElement>(null);
  const [pulse, setPulse] = useState(false);
  const bridge = window.tokenlensDesktop;

  const rows = useMemo(() => {
    if (!data) return [];
    const enabled = data.connections.filter((c) => c.enabled);
    const configured = data.settings.widgetProviderIds ?? [];
    const score = (c: (typeof enabled)[number]) => {
      const q = worstQuota(c);
      const risk = q && !q.unlimited ? q.usedPct : 0;
      const bal = c.snapshot?.balance ? toCny(c.snapshot.balance, data.settings.fxUSDCNY) : 0;
      return risk * 10 - Math.min(bal, 500) * 0.05;
    };
    return [...enabled].sort((a, b) => {
      if (configured.length) {
        const ia = configured.indexOf(a.id); const ib = configured.indexOf(b.id);
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      }
      return score(b) - score(a);
    });
  }, [data]);

  const tokenPlanRows = useMemo(() => (data?.connections ?? []).filter((c) => c.enabled && c.snapshot?.tokenPlan).map((c) => ({ conn: c, plan: c.snapshot!.tokenPlan! })), [data]);
  const statusServices = useMemo(() => [...(data?.statuses?.services ?? [])].sort((a, b) => {
    const rank = { outage: 0, degraded: 1, maintenance: 2, unknown: 3, operational: 4 } as const;
    return rank[a.level] - rank[b.level];
  }), [data]);
  const statusTrouble = statusServices.filter((s) => s.level === "outage" || s.level === "degraded" || s.level === "maintenance");
  const statusPending = statusServices.filter((s) => s.level === "unknown");

  const shownRows = data?.settings.widgetCompact ? rows.slice(0, 6) : rows.slice(0, 5);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const report = () => {
      if (!isDesktop()) return;
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) window.tokenlensDesktop?.windowControls.setWidgetHeight(h);
    };
    report();
    const ro = new ResizeObserver(() => report());
    ro.observe(el);
    return () => ro.disconnect();
  }, [data, shownRows.length]);

  useEffect(() => {
    if (!refreshing) return;
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 900);
    return () => window.clearTimeout(t);
  }, [refreshing]);

  if (loading || !data) {
    return (
      <div className="widget-root widget-loading" ref={rootRef}>
        <div className="widget-card"><Spinner size={18} /> 正在读取余额…</div>
      </div>
    );
  }

  const s = data.settings;
  const compact = s.widgetCompact;
  const overview = computeOverview(data.connections, s);
  const enabled = data.connections.filter((c) => c.enabled);
  const lastSync = enabled.map((c) => c.lastSyncAt).filter(Boolean).sort().pop();
  const alpha = Math.min(1, Math.max(0.45, s.widgetOpacity ?? 0.94));
  const pinned = s.widgetAlwaysOnTop;
  const anyBusy = refreshing || refreshingIds.size > 0;
  const hide = s.hideAmounts;
  const totalLabel = s.currency === "CNY" ? "¥" : "$";
  const totalDisplay = toDisplay(overview.totalBalanceCny, s.currency, s.fxUSDCNY);
  const totalText = hide ? "••••" : totalDisplay.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const theme = s.widgetTheme ?? "light";
  const accent = s.widgetAccent ?? "lime";
  const scale = s.widgetFontScale === "sm" ? 0.92 : s.widgetFontScale === "lg" ? 1.08 : 1;
  const radius = Math.max(4, Math.min(32, s.widgetRadius ?? 18));
  const showReset = isDesktop() && (s.widgetDisplayMode ?? "floating") === "floating" && Boolean(bridge?.windowControls.resetWidgetPosition);

  const togglePin = async () => {
    const next = !pinned;
    await saveSettings({ widgetAlwaysOnTop: next });
    bridge?.windowControls.togglePin(next);
  };

  return (
    <div className={`widget-root ${compact ? "is-compact" : ""}`} ref={rootRef}>
      <CardSurface
        config={resolveCardBackground(s)}
        className={`widget-card wt-${theme} wa-${accent} ${pulse ? "pulse" : ""}`}
        style={{ ["--widget-alpha" as any]: alpha, ["--widget-radius" as any]: `${radius}px`, ["--widget-scale" as any]: scale }}
      >
        <div className="widget-head widget-drag">
          <div className="widget-brand">
            <span className="brand-mark sm"><span /></span>
            <strong>余量</strong>
            {data.demo && <span className="widget-demo"><Sparkles size={10} /> 演示</span>}
          </div>
          <div className="widget-head-actions no-drag">
            <button className="wicon" title="刷新全部" aria-label="刷新全部" disabled={anyBusy} onClick={() => void refresh()}>
              <RefreshCw size={14} className={anyBusy ? "spin" : ""} />
            </button>
            {showReset && (
              <button className="wicon" title="还原浮窗位置" aria-label="还原浮窗位置" onClick={() => bridge?.windowControls.resetWidgetPosition?.()}>
                <RotateCcw size={13} />
              </button>
            )}
            <button className={`wicon ${pinned ? "on" : ""}`} title={pinned ? "取消置顶" : "置顶浮窗"} aria-label="置顶" onClick={() => void togglePin()}>
              <Pin size={14} />
            </button>
            <button className="wicon" title="打开主面板" aria-label="打开主面板" onClick={() => openDashboard()}>
              <LayoutDashboard size={14} />
            </button>
            {isDesktop() && (
              <button className="wicon" title="隐藏浮窗" aria-label="隐藏浮窗" onClick={() => bridge?.windowControls.hideWidget()}>
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {!compact && s.widgetShowHero !== false && (
          <div className="widget-hero">
            <div className="wh-label"><span className="live-dot" /> 全部 AI 可用余额 <span className="wh-count">{enabled.length} 个账户</span></div>
            <div className="wh-amount">
              <span className="wh-cur">{totalLabel}</span>
              {totalText}
            </div>
            <div className="wh-meta">
              <span>本月支出 {formatMoney(overview.monthSpendAllCny, "CNY", { hide })}</span>
              <span className="wh-dot" />
              <span>健康分 <strong>{overview.health.score}</strong></span>
              {overview.quotaRiskCount > 0 && <><span className="wh-dot" /><span className="wh-warn">{overview.quotaRiskCount} 个额度告急</span></>}
            </div>
          </div>
        )}

        {compact && (
          <div className="widget-total-compact">
            <span><span className="live-dot" /> 总余额</span>
            <strong>{totalLabel} {totalText}</strong>
          </div>
        )}

        {s.widgetShowTokenPlan !== false && tokenPlanRows.length > 0 && (
          <div className={`widget-tp ${compact ? "is-compact" : ""}`}>
            {tokenPlanRows.slice(0, compact ? 1 : 2).map(({ conn, plan }) => {
              const pct = plan.remainingPct ?? (plan.usedPct !== undefined ? 100 - plan.usedPct : 0);
              return (
                <button key={conn.id} className="widget-tp-item" onClick={() => openDashboard("quotas")} title={`${conn.label} Token Plan`}>
                  <span className="wtp-main">
                    <strong>{conn.label} <em>{plan.edition ?? "个人版"}{plan.specName ? ` · ${plan.specName}` : ""}</em></strong>
                    <small>Token Plan · 剩 {plan.remainingDays ?? "—"} 天{plan.autoRenew ? " · 自动续费" : ""}</small>
                  </span>
                  <span className="wtp-num"><strong>{pct.toFixed(1)}%</strong>{!compact && <small>{hide ? "••••" : formatNumber(plan.remainingCredits ?? 0)}</small>}</span>
                  <Bar pct={Math.max(0, Math.min(100, pct))} tone={pct <= 10 ? "danger" : pct <= 25 ? "orange" : "green"} height={compact ? 3 : 4} />
                </button>
              );
            })}
          </div>
        )}

        {s.widgetShowStatus !== false && statusServices.length > 0 && (
          <button className={`widget-status ${statusTrouble.length ? "has-trouble" : "is-ok"}`} onClick={() => openDashboard("overview")} title="查看全部平台状态">
            <span className="ws-dot" />
            <span className="ws-label">{statusTrouble.length ? `${statusTrouble.length} 个平台异常` : statusPending.length ? `${statusPending.length} 个平台待确认` : "平台运行正常"}</span>
            {statusTrouble.slice(0, 3).map((sv) => <span key={sv.id} className={`ws-chip lv-${sv.level}`}>{sv.name}</span>)}
            <ChevronRight size={12} />
          </button>
        )}

        <div className="widget-list">
          {shownRows.length === 0 && (
            <button className="widget-empty" onClick={() => openDashboard("accounts")}>
              <span className="we-ico"><Plus size={17} /></span>
              <span><strong>还没有账户</strong><small>打开主面板，添加第一个 AI 账户</small></span>
              <ChevronRight size={15} />
            </button>
          )}
          {shownRows.map((c) => {
            const snap = effectiveSnapshot(c);
            const quotas = allQuotas(c);
            const worst = worstQuota(c);
            const bal = snap?.balance ? toCny(snap.balance, s.fxUSDCNY) : null;
            const showPct = bal === null && worst && !worst.unlimited;
            const pct = worst ? Math.max(0, Math.min(100, 100 - worst.usedPct)) : 100;
            const danger = worst && !worst.unlimited && worst.usedPct >= 85;
            const warn = worst && !worst.unlimited && worst.usedPct >= 70;
            const peak = s.showPeak ? peakStatusFor(c.providerId, now.getTime(), c.meta?.region) : null;
            const tp = snap?.tokenPlan;
            return (
              <button
                key={c.id}
                className={`widget-row ${compact ? "compact" : ""}`}
                onClick={() => openDashboard("accounts")}
                title={`${c.label}${c.lastError ? ` · 同步失败：${c.lastError}` : ""}`}
              >
                <ProviderMark providerId={c.providerId} size={compact ? 24 : 30} rounded={compact ? 7 : 9} />
                <span className="wr-main">
                  <strong>{c.label}</strong>
                  {!compact && (
                    <small>
                      {c.lastError ? <em className="wr-err">同步失败</em>
                        : tp ? <><span>{tp.edition ?? "个人版"}{tp.specName ? ` · ${tp.specName}` : ""} · 剩 {tp.remainingPct?.toFixed(1) ?? "—"}%</span></>
                        : quotas.length > 0 && worst
                          ? <span className={danger ? "wr-danger" : warn ? "wr-warn" : ""}>{worst.label} · 剩 {Math.round(pct)}%</span>
                          : snap?.plan?.name ?? snap?.sourceLabel ?? "暂无数据"}
                    </small>
                  )}
                  {compact && quotas.length > 0 && worst && (
                    <span className="wr-mini"><Bar pct={pct} tone={danger ? "danger" : warn ? "orange" : "green"} height={3} /></span>
                  )}
                  {!compact && peak && (
                    <small className={`wr-peak ${peak.inPeak ? "is-peak" : "is-off"}`}>{peak.inPeak ? "高峰" : "谷时"} · 距{peak.nextLabel} {countdown(peak.msToChange)}</small>
                  )}
                </span>
                <span className="wr-right">
                  {bal !== null ? (
                    <strong className="wr-balance">{formatMoney(bal, "CNY", { hide, compact: false })}</strong>
                  ) : showPct ? (
                    <strong className={`wr-pct ${danger ? "danger" : warn ? "warn" : ""}`}>{Math.round(pct)}%</strong>
                  ) : (
                    <strong className="wr-pct muted">—</strong>
                  )}
                  {!compact && c.lastError && <small className="wr-err">失败</small>}
                  {!compact && bal !== null && worst && !worst.unlimited && (
                    <small className={danger ? "wr-danger" : warn ? "wr-warn" : ""}>额度剩 {Math.round(pct)}%</small>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {!compact && rows.length > 0 && (
          <div className="widget-foot">
            <span className="wf-sync">
              {lastSync ? `更新于 ${relativeTime(lastSync, now)}` : "等待首次同步"}
            </span>
            <button className="wf-more no-drag" onClick={() => openDashboard("overview")}>
              打开余量 <ChevronRight size={12} />
            </button>
          </div>
        )}
        {compact && (
          <div className="widget-foot compact-foot">
            <span className="wf-sync">{lastSync ? relativeTime(lastSync, now) : "未同步"}</span>
            <button className="wf-more no-drag" onClick={() => { void saveSettings({ widgetCompact: false }); }}>展开</button>
          </div>
        )}
        {!compact && (
          <button className="widget-collapse no-drag" title="收起为迷你模式" aria-label="收起为迷你模式" onClick={() => void saveSettings({ widgetCompact: true })}>
            <Minus size={12} />
          </button>
        )}
      </CardSurface>
    </div>
  );
}
