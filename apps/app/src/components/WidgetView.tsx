import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  allQuotas, computeOverview, effectiveSnapshot, formatMoney, formatNumber, relativeTime, toCny, toDisplay, worstQuota,
} from "@tokenlens/core";
import {
  ChevronRight, LayoutDashboard, Minus, Pin, Plus, RefreshCw, Sparkles, X,
} from "lucide-react";
import { useApp } from "../store";
import { isDesktop } from "../backend";
import { Bar, ProviderMark, Spinner, useNow } from "./ui";

function openDashboard(tab?: string) {
  const bridge = window.tokenlensDesktop;
  if (bridge) {
    bridge.windowControls.openDashboard();
    return;
  }
  window.open(`./index.html${tab ? `#tab=${tab}` : ""}`, "_blank", "noopener");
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

  const togglePin = async () => {
    const next = !pinned;
    await saveSettings({ widgetAlwaysOnTop: next });
    bridge?.windowControls.togglePin(next);
  };

  return (
    <div className={`widget-root ${compact ? "is-compact" : ""}`} ref={rootRef}>
      <div
        className={`widget-card ${pulse ? "pulse" : ""}`}
        style={{ ["--widget-alpha" as any]: alpha }}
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

        {!compact && (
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
                        : quotas.length > 0 && worst
                          ? <span className={danger ? "wr-danger" : warn ? "wr-warn" : ""}>{worst.label} · 剩 {Math.round(pct)}%</span>
                          : snap?.plan?.name ?? snap?.sourceLabel ?? "暂无数据"}
                    </small>
                  )}
                  {compact && quotas.length > 0 && worst && (
                    <span className="wr-mini"><Bar pct={pct} tone={danger ? "danger" : warn ? "orange" : "green"} height={3} /></span>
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
      </div>
    </div>
  );
}
