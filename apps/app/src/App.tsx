import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  allQuotas, computeOverview, formatMoney, formatNumber, formatPct, getProvider, resolvePlan, subscriptionList, toDisplay, worstQuota, type ConnectionView,
} from "@tokenlens/core";
import {
  ArrowUpCircle, ChevronRight, CreditCard, Gauge, LayoutDashboard, LayoutGrid, ListChecks, MonitorOff, Plus, RefreshCw, Settings2, Sparkles, Wallet,
} from "lucide-react";
import { useApp, type Tab } from "./store";
import { isDesktop, openExternal, openWidgetPreview } from "./backend";
import Overview from "./pages/Overview";
import Accounts from "./pages/Accounts";
import Quotas from "./pages/Quotas";
import Trends from "./pages/Trends";
import Subscriptions from "./pages/Subscriptions";
import SettingsPage from "./pages/SettingsPage";
import AddConnection from "./components/AddConnection";
import ConnectionDetail from "./components/ConnectionDetail";
import Onboarding from "./components/Onboarding";
import { ConfirmDialog, ToastHost } from "./components/Dialogs";
import { Bar, Spinner } from "./components/ui";
import { StatusStrip } from "./components/StatusStrip";
import { AppBackdrop, deriveAutoCardTheme } from "./components/CardBackground";

const NAV: { id: Tab; label: string; short: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "总览", short: "总览", icon: <LayoutGrid size={19} /> },
  { id: "accounts", label: "账户", short: "账户", icon: <Wallet size={19} /> },
  { id: "quotas", label: "套餐额度", short: "额度", icon: <Gauge size={19} /> },
  { id: "trends", label: "花费趋势", short: "趋势", icon: <ListChecks size={19} /> },
  { id: "subs", label: "订阅账单", short: "订阅", icon: <CreditCard size={19} /> },
];

function PageBody({ tab }: { tab: Tab }) {
  return (
    <>
      {tab === "overview" && <Overview />}
      {tab === "accounts" && <Accounts />}
      {tab === "quotas" && <Quotas />}
      {tab === "trends" && <Trends />}
      {tab === "subs" && <Subscriptions />}
      {tab === "settings" && <SettingsPage />}
      {(tab === "overview" || tab === "accounts" || tab === "quotas") && <StatusStrip />}
    </>
  );
}

function Brand({ onClick, compact }: { onClick?: () => void; compact?: boolean }) {
  return (
    <button className={`brand ${compact ? "brand-compact" : ""}`} onClick={onClick} aria-label="余量 TokenLens">
      <span className="brand-mark"><span /></span>
      <span className="brand-text"><strong>余量</strong><small>TokenLens</small></span>
    </button>
  );
}

function fullDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function App() {
  const {
    data, loading, tab, setTab, refresh, refreshing, refreshingIds, fxRefreshing,
    confirmState, setConfirmState, toasts, dismissToast, addOpen, setAddOpen, openAdd, detailId, openDetail, closeDetail,
    toast, saveSettings,
  } = useApp();
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const bridge = window.tokenlensDesktop;
  const [widgetOn, setWidgetOn] = useState<boolean>(() => bridge?.isWidgetVisible?.() ?? data?.settings.widgetEnabled ?? true);
  const [sidebarW, setSidebarW] = useState<number>(() => {
    const saved = Number(window.localStorage.getItem("tokenlens.sidebarWidth"));
    return Number.isFinite(saved) && saved >= 200 && saved <= 440 ? saved : 252;
  });
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-w", `${sidebarW}px`);
    window.localStorage.setItem("tokenlens.sidebarWidth", String(sidebarW));
  }, [sidebarW]);
  const startSidebarResize = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarW;
    const onMove = (ev: PointerEvent) => setSidebarW(Math.max(200, Math.min(440, startW + ev.clientX - startX)));
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.classList.remove("is-resizing-sidebar");
    };
    document.body.classList.add("is-resizing-sidebar");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  const appVersion = bridge?.versions?.app ?? "0.4.0";
  const themeAnim = useRef<{ timers: number[]; overlay: HTMLElement | null; apply: () => void } | null>(null);
  const pointerRef = useRef({ x: 96, y: 72 });

  // Mobile page transitions: horizontal swipe flips the next page in around Y,
  // and an edge swipe pops the previous tab with a 0.3x parallax reveal.
  const tabHistoryRef = useRef<Tab[]>([]);
  const prevTabRef = useRef<Tab>(tab);
  const suppressHistoryRef = useRef(false);
  useEffect(() => {
    if (prevTabRef.current !== tab) {
      if (!suppressHistoryRef.current) {
        const h = tabHistoryRef.current;
        if (h[h.length - 1] !== prevTabRef.current) h.push(prevTabRef.current);
        if (h.length > 24) h.shift();
      }
      suppressHistoryRef.current = false;
      prevTabRef.current = tab;
    }
  }, [tab]);
  const [swipeDx, setSwipeDx] = useState(0);
  const [backDrag, setBackDrag] = useState<{ dx: number; prev: Tab } | null>(null);
  const [enterDir, setEnterDir] = useState<"left" | "right" | "">("");
  const [pageKey, setPageKey] = useState(0);
  const swipeRef = useRef(0);
  swipeRef.current = swipeDx;
  const gestureRef = useRef<{ id: number; x: number; y: number; mode: "decide" | "swipe" | "back" | "none" } | null>(null);
  useEffect(() => {
    if (!enterDir) return;
    const timer = window.setTimeout(() => setEnterDir(""), 380);
    return () => window.clearTimeout(timer);
  }, [enterDir, pageKey]);
  const findTouch = (list: React.TouchList, id: number) => {
    for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
    return null;
  };
  const onStageTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) { gestureRef.current = null; return; }
    const target = e.target as HTMLElement;
    if (target.closest(".sheet-layer,.modal-layer,.status-manage,.sheet-body")) return;
    const touch = e.touches[0];
    const history = tabHistoryRef.current;
    const edgeBack = touch.clientX <= 30 && history.length > 0 && history[history.length - 1] !== tab;
    gestureRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, mode: edgeBack ? "back" : "decide" };
  };
  const onStageTouchMove = (e: React.TouchEvent) => {
    const g = gestureRef.current;
    if (!g) return;
    const touch = findTouch(e.touches, g.id);
    if (!touch) return;
    const dx = touch.clientX - g.x;
    const dy = touch.clientY - g.y;
    if (g.mode === "decide") {
      if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) { g.mode = "none"; return; }
      if (Math.abs(dx) > 8) g.mode = "swipe";
    }
    if (g.mode === "back") {
      const history = tabHistoryRef.current;
      const prev = history[history.length - 1];
      if (!prev) return;
      setBackDrag({ dx: Math.max(0, Math.min(dx, window.innerWidth)), prev });
    } else if (g.mode === "swipe") {
      const index = NAV.findIndex((n) => n.id === tab);
      const canNext = dx < 0 && index >= 0 && index < NAV.length - 1;
      const canPrev = dx > 0 && index > 0;
      const max = window.innerWidth * 0.82;
      const value = canNext || canPrev ? Math.max(-max, Math.min(max, dx)) : dx * 0.22;
      setSwipeDx(value);
    }
  };
  const finishStageGesture = () => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g) return;
    if (g.mode === "back") {
      const drag = backDrag;
      if (drag && drag.dx > 76) {
        setBackDrag({ dx: window.innerWidth, prev: drag.prev });
        window.setTimeout(() => {
          const history = tabHistoryRef.current;
          if (history[history.length - 1] === drag.prev) history.pop();
          suppressHistoryRef.current = true;
          setTab(drag.prev);
          setBackDrag(null);
          setPageKey((k) => k + 1);
        }, 190);
      } else {
        setBackDrag(null);
      }
      return;
    }
    if (g.mode === "swipe") {
      const dx = swipeRef.current;
      const index = NAV.findIndex((n) => n.id === tab);
      const target = dx < 0 ? NAV[index + 1] : dx > 0 ? NAV[index - 1] : undefined;
      if (target && Math.abs(dx) > 68) {
        setSwipeDx(0);
        setEnterDir(dx < 0 ? "left" : "right");
        setTab(target.id);
        setPageKey((k) => k + 1);
      } else {
        setSwipeDx(0);
      }
    }
  };

  useEffect(() => {
    const onPointer = (e: PointerEvent) => { pointerRef.current = { x: e.clientX, y: e.clientY }; };
    window.addEventListener("pointerdown", onPointer, true);
    return () => window.removeEventListener("pointerdown", onPointer, true);
  }, []);

  useEffect(() => {
    if (!bridge) return;
    setWidgetOn(bridge.isWidgetVisible?.() ?? data?.settings.widgetEnabled ?? true);
    const off = bridge.onWidgetVisibility?.((v) => setWidgetOn(v));
    return () => { off?.(); };
  }, [bridge, data?.settings.widgetEnabled]);

  const toggleWidget = async () => {
    if (isDesktop() && bridge) {
      const next = !widgetOn;
      setWidgetOn(next);
      if (bridge.windowControls.setWidgetEnabled) bridge.windowControls.setWidgetEnabled(next);
      else if (next) bridge.windowControls.openWidget();
      else bridge.windowControls.hideWidget();
    } else {
      openWidgetPreview();
      setWidgetOn(true);
    }
  };

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const finish = () => {
      const cur = themeAnim.current;
      if (!cur) return;
      cur.timers.forEach((t) => window.clearTimeout(t));
      cur.apply();
      cur.overlay?.remove();
      themeAnim.current = null;
    };
    const apply = (animate: boolean) => {
      const pref = data?.settings.theme ?? "system";
      const dark = pref === "dark" || (pref === "system" && mq.matches);
      const next = dark ? "dark" : "light";
      const previous = root.dataset.theme;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!animate || !previous || previous === next || reduce) {
        finish();
        root.dataset.theme = next;
        root.style.colorScheme = next;
        return;
      }
      finish();
      const applyTheme = () => {
        root.dataset.theme = next;
        root.style.colorScheme = next;
      };
      const overlay = document.createElement("div");
      overlay.className = "theme-ripple";
      overlay.setAttribute("aria-hidden", "true");
      overlay.style.background = next === "dark" ? "#11100C" : "#F4F1EA";
      const { x, y } = pointerRef.current;
      const radius = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)));
      overlay.style.setProperty("--tx", `${x}px`);
      overlay.style.setProperty("--ty", `${y}px`);
      overlay.style.setProperty("--tr", `${radius}px`);
      root.appendChild(overlay);
      const entry = { timers: [] as number[], overlay, apply: applyTheme };
      themeAnim.current = entry;
      requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("is-open")));
      entry.timers.push(window.setTimeout(() => {
        applyTheme();
        overlay.classList.add("is-leaving");
      }, 430));
      entry.timers.push(window.setTimeout(() => {
        overlay.remove();
        if (themeAnim.current === entry) themeAnim.current = null;
      }, 760));
    };
    apply(true);
    const onChange = () => apply(true);
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      finish();
    };
  }, [data?.settings.theme]);

  useEffect(() => {
    const apply = () => {
      const raw = window.location.hash.replace(/^#/, "");
      if (!raw) return;
      const params = new URLSearchParams(raw);
      const t = params.get("tab") as Tab | null;
      if (t && (NAV.some((n) => n.id === t) || t === "settings")) setTab(t);
      if (params.get("add") === "1") openAdd();
      const conn = params.get("connection");
      if (conn) openDetail(conn);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [setTab, openAdd, openDetail]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openAdd();
        return;
      }
      if (e.key === "Escape") {
        if (confirmState) setConfirmState(null);
        else if (detailId) closeDetail();
        else if (addOpen) setAddOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addOpen, closeDetail, confirmState, detailId, openAdd, setAddOpen, setConfirmState]);

  // Android 返回键 / 全面屏手势返回：按「确认弹窗 → 添加账户 → 账户详情 → 引导页 → 其他页面 → 主页」顺序逐级关闭；
  // 回到主页后 2 秒内再按一次才退出 App（主页本身由 MainActivity 调用本函数并读取返回值）。
  const lastHomeBackRef = useRef(0);
  useEffect(() => {
    const handler = (): string => {
      if (confirmState) { setConfirmState(null); return "handled"; }
      if (addOpen) { setAddOpen(false); return "handled"; }
      if (detailId) { closeDetail(); return "handled"; }
      if (data && data.connections.length === 0 && !data.settings.onboarded) {
        void saveSettings({ onboarded: true });
        return "handled";
      }
      if (tab !== "overview") {
        const history = tabHistoryRef.current;
        const prev = history.pop() ?? "overview";
        suppressHistoryRef.current = true;
        setTab(prev);
        return "handled";
      }
      const now = Date.now();
      if (now - lastHomeBackRef.current <= 2000) {
        lastHomeBackRef.current = 0;
        return "exit";
      }
      lastHomeBackRef.current = now;
      toast("再按一次返回键退出余量", "info");
      return "handled";
    };
    window.__tokenlensHandleBack = handler;
    return () => {
      if (window.__tokenlensHandleBack === handler) delete window.__tokenlensHandleBack;
    };
  }, [addOpen, closeDetail, confirmState, data, detailId, saveSettings, setAddOpen, setConfirmState, setTab, tab, toast]);

  const stats = useMemo(() => {
    type SidePlanItem = {
      conn: ConnectionView;
      tp: NonNullable<ConnectionView["snapshot"]>["tokenPlan"];
      plan: ReturnType<typeof resolvePlan>;
      worst: ReturnType<typeof worstQuota>;
      bal: NonNullable<ConnectionView["snapshot"]>["balance"];
      pct?: number;
      title: string;
      subtitle: string;
      amount?: string;
      unit: string;
    };
    if (!data) return { accountsBadge: 0, quotaBadge: 0, subsBadge: 0, overview: null as ReturnType<typeof computeOverview> | null, quotaTotal: 0, planItems: [] as SidePlanItem[] };
    const enabled = data.connections.filter((c) => c.enabled);
    const overview = computeOverview(data.connections, data.settings);
    const quotaList = enabled.flatMap((c) => allQuotas(c));
    const risk = enabled.filter((c) => {
      const q = worstQuota(c);
      return q && !q.unlimited && q.usedPct >= 80;
    }).length;
    const subs = subscriptionList(data.connections, data.settings);
    const hide = data.settings.hideAmounts;
    const planItems = enabled.map((c) => {
      const snap = c.snapshot;
      const tp = snap?.tokenPlan;
      const quotas = allQuotas(c).filter((q) => !q.unlimited);
      const worst = worstQuota(c);
      const plan = resolvePlan(c);
      const bal = snap?.balance;
      if (!tp && !worst && !plan && !bal) return null;
      const provider = getProvider(c.providerId);
      const providerName = c.providerId === "qwen" ? "Qwen" : provider?.name ?? c.providerId;
      const pct = tp
        ? (tp.remainingPct ?? (tp.usedPct !== undefined ? 100 - tp.usedPct : 0))
        : worst ? Math.max(0, Math.min(100, 100 - worst.usedPct)) : undefined;
      const title = tp ? `${providerName} Token Plan` : plan?.name ?? (worst ? `${providerName} · ${worst.label}` : `${providerName} · 按量计费`);
      const edition = tp
        ? ([tp.edition, tp.specName && tp.specName.length <= 12 && tp.specName !== tp.edition ? tp.specName : null].filter(Boolean).join(" · ") || "Token Plan")
        : worst
          ? quotas.slice(0, 2).map((q) => `${q.label} 已用 ${formatPct(q.usedPct)}`).join(" · ")
          : plan
            ? (plan.price !== undefined ? `${formatMoney(plan.price, plan.currency ?? "CNY", { hide })}${plan.cycle === "yearly" ? "/年" : "/月"}` : plan.source === "manual" ? "手动记录" : "订阅套餐")
            : "按实际用量扣费";
      const remAmount = worst ? (worst.remaining ?? (worst.limit !== undefined && worst.used !== undefined ? worst.limit - worst.used : undefined)) : undefined;
      const amount = tp
        ? (hide ? "••••" : formatNumber(tp.remainingCredits ?? 0))
        : worst && worst.kind !== "percent" && remAmount !== undefined
          ? (hide ? "••••" : formatNumber(remAmount))
          : plan?.price !== undefined
            ? (hide ? "••••" : formatMoney(plan.price, plan.currency ?? "CNY"))
            : bal ? formatMoney(bal.amount, bal.currency, { hide }) : undefined;
      const unit = tp
        ? `剩余${tp.totalCredits !== undefined ? ` / ${hide ? "••••" : formatNumber(tp.totalCredits)}` : ""}`
        : worst && worst.kind !== "percent" && remAmount !== undefined
          ? `剩余 ${worst.unit ?? ""}`
          : plan?.price !== undefined ? "订阅费用" : bal ? "账户余额" : "";
      return { conn: c, tp, plan, worst, bal, pct, title, subtitle: edition, amount, unit } as SidePlanItem;
    }).filter((x): x is SidePlanItem => x !== null);
    planItems.sort((a, b) => (a.tp ? 0 : a.worst || a.plan ? 1 : 2) - (b.tp ? 0 : b.worst || b.plan ? 1 : 2));
    const soon = subs.filter((s) => {
      if (!s.renewAt) return false;
      const diff = new Date(s.renewAt).getTime() - clock.getTime();
      return diff >= 0 && diff <= 7 * 86400000;
    }).length;
    return {
      accountsBadge: enabled.filter((c) => c.lastError).length,
      quotaBadge: risk,
      subsBadge: soon,
      overview,
      quotaTotal: quotaList.length,
      planItems,
    };
  }, [data, clock]);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-mark"><span /></div>
        <div className="boot-name">余量 <small>TokenLens</small></div>
        <div className="boot-bar"><span /></div>
        <p>正在读取本地数据…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="boot-screen error">
        <div className="boot-name">读取本地数据失败</div>
        <p>请刷新页面重试，或检查浏览器是否禁用了本地存储。</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>重新加载</button>
      </div>
    );
  }

  const activeNav = NAV.find((n) => n.id === tab);
  const title = tab === "settings" ? "设置" : activeNav?.label ?? "总览";
  const demo = data.demo;
  const refreshDisabled = refreshing || refreshingIds.size > 0;
  const confirmed = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch {
      // 失败时保留弹窗，让用户看到错误
    } finally {
      setConfirmBusy(false);
    }
  };

  const navBtn = (n: (typeof NAV)[number], mobile = false) => {
    const active = tab === n.id;
    const badge = n.id === "accounts" ? stats.accountsBadge : n.id === "quotas" ? stats.quotaBadge : n.id === "subs" ? stats.subsBadge : 0;
    return (
      <button
        key={n.id}
        className={`${mobile ? "bnav-item" : "nav-item"} ${active ? "active" : ""}`}
        onClick={() => setTab(n.id)}
        aria-current={active ? "page" : undefined}
        title={mobile ? n.label : undefined}
      >
        <span className="nav-ico">{n.icon}</span>
        <span className="nav-label">{mobile ? n.short : n.label}</span>
        {badge > 0 && <span className="nav-badge">{badge}</span>}
      </button>
    );
  };

  const autoTheme = deriveAutoCardTheme(data.settings);
  return (
    <>
    <AppBackdrop settings={data.settings} />
    <div
      className={`app-shell ${isDesktop() ? "is-desktop" : "is-web"}${autoTheme ? ` auto-cards auto-${autoTheme.tone}` : ""}`}
      style={autoTheme ? (autoTheme.vars as React.CSSProperties) : undefined}
    >
      <aside className="sidebar">
        <div className="sidebar-head">
          <Brand onClick={() => setTab("overview")} />
          {demo && <span className="demo-chip"><Sparkles size={11} /> 演示</span>}
        </div>
        <nav className="side-nav" aria-label="主导航">
          <span className="side-label">工作台</span>
          {NAV.map((n) => navBtn(n))}
        </nav>
        <div className="side-spacer" />
        {stats.overview && (
          <div className="side-summary">
            <div className="ss-label"><span className="live-dot" /> {demo ? "演示总余额" : "全部账户余额"}</div>
            <div className="ss-amount">{formatMoney(toDisplay(stats.overview.totalBalanceCny, data.settings.currency, data.settings.fxUSDCNY), data.settings.currency, { hide: data.settings.hideAmounts, compact: true })}</div>
            <div className="ss-meta">
              <span>{stats.overview.activeCount} 个账户在线</span>
              <span>健康分 {stats.overview.health.score}</span>
            </div>
            <div className="ss-tokenplan">
              <div className="ss-tp-head"><span>套餐与额度</span><button className="link-btn" onClick={() => setTab("quotas")}>套餐额度</button></div>
              {stats.planItems.length > 0 ? stats.planItems.map(({ conn, tp, plan, worst, pct, title, subtitle, amount, unit }) => {
                const tone = pct === undefined ? "muted" : pct <= 15 ? "danger" : pct <= 35 ? "orange" : "green";
                return (
                  <div key={conn.id} className="ss-tp-item">
                    <button className="ss-tp-main" onClick={() => openDetail(conn.id)} title="查看账户详情">
                      <div className="ss-tp-top">
                        <div className="ss-tp-title"><strong>{title}</strong><small>{subtitle}</small></div>
                        <span className={`ss-tp-pct tone-${tone}`}>{pct !== undefined ? `${pct.toFixed(1)}%` : plan ? "订阅" : "按量"}</span>
                      </div>
                      {pct !== undefined && <Bar pct={Math.max(0, Math.min(100, pct))} tone={pct <= 15 ? "danger" : pct <= 35 ? "orange" : "green"} height={5} />}
                      {amount !== undefined && (
                        <div className="ss-tp-balance">
                          <strong>{amount}</strong>
                          <span>{unit}</span>
                        </div>
                      )}
                    </button>
                    {tp && (
                      <dl className="ss-tp-meta">
                        <div><dt>购买时间</dt><dd>{fullDateTime(tp.startAt)}</dd></div>
                        <div><dt>到期时间</dt><dd>{fullDateTime(tp.endAt)}</dd></div>
                        <div><dt>剩余天数</dt><dd>{tp.remainingDays !== undefined ? `${tp.remainingDays} 天` : "—"} · {tp.autoRenew === undefined ? "—" : tp.autoRenew ? "自动续费" : "手动续费"}</dd></div>
                      </dl>
                    )}
                    {!tp && (plan?.renewAt || worst?.resetAt) && (
                      <dl className="ss-tp-meta">
                        {plan?.renewAt && <div><dt>续费时间</dt><dd>{fullDateTime(plan.renewAt)}</dd></div>}
                        {worst?.resetAt && <div><dt>{worst.label}重置</dt><dd>{fullDateTime(worst.resetAt)}</dd></div>}
                      </dl>
                    )}
                  </div>
                );
              }) : (
                <button className="ss-tp-empty" onClick={() => openAdd()}>连接账号后，套餐和余额会放在一起显示 <ChevronRight size={13} /></button>
              )}
            </div>
            <button className="ss-detail" onClick={() => setTab("overview")}>查看总览 <ChevronRight size={13} /></button>
          </div>
        )}
        <div className="side-actions">
          {isDesktop() && (
            <button className={`btn btn-block widget-toggle ${widgetOn ? "is-on" : "is-off"}`} onClick={() => void toggleWidget()} aria-pressed={widgetOn} title={widgetOn ? "关闭桌面浮窗" : "打开桌面浮窗"}>
              {widgetOn ? <LayoutDashboard size={15} /> : <MonitorOff size={15} />} {widgetOn ? "隐藏桌面浮窗" : "显示桌面浮窗"}
            </button>
          )}
          <button className="btn btn-primary btn-block" onClick={() => openAdd()}><Plus size={16} /> 添加账户 <kbd className="btn-kbd">⌘K</kbd></button>
        </div>
        <nav className="side-foot">
          <button className={`nav-item ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>
            <span className="nav-ico"><Settings2 size={19} /></span><span className="nav-label">设置</span>
          </button>
          <div className="side-version">
              <span>余量 v{appVersion}</span>
            <span>{data.settings.hideAmounts ? "金额已隐藏" : `${formatMoney(data.settings.fxUSDCNY, "CNY", { decimals: 2 })} / USD`}</span>
          </div>
        </nav>
      </aside>
      <div className="sidebar-resizer" role="separator" aria-orientation="vertical" aria-label="拖动调整侧栏宽度" title="拖动调整侧栏宽度" onPointerDown={startSidebarResize} />

      <div className="main-col">
        <header className="mobile-top">
          <Brand compact onClick={() => setTab("overview")} />
          <div className="mt-title">{title}{demo && <span className="demo-chip"><Sparkles size={10} /> 演示</span>}</div>
          <div className="mt-actions">
            <button className="icon-btn" aria-label="刷新全部" disabled={refreshDisabled} onClick={() => void refresh()}>
              <RefreshCw size={18} className={refreshDisabled ? "spin" : ""} />
            </button>
            <button className={`icon-btn ${tab === "settings" ? "active" : ""}`} aria-label="设置" onClick={() => setTab("settings")}><Settings2 size={18} /></button>
          </div>
        </header>
        <div className="top-progress" data-on={refreshing || fxRefreshing ? "1" : "0"}><span /></div>

        <main className="content" id="main-content">
          {data.update?.hasUpdate && (
            <div className="update-banner enter" role="status">
              <ArrowUpCircle size={17} />
              <div><strong>发现新版本 v{data.update.latestVersion}</strong><span>当前 v{data.update.currentVersion}，可前往 GitHub 查看更新说明并下载。</span></div>
              <button className="btn btn-primary btn-sm" onClick={() => openExternal(data.update?.releaseUrl || "https://github.com/ChenyangLT/tokenlens/releases")}>查看更新</button>
            </div>
          )}
          <div
            className={`page-stage ${backDrag ? "is-back-swiping" : ""} ${swipeDx !== 0 ? "is-swiping" : ""}`}
            onTouchStart={onStageTouchStart}
            onTouchMove={onStageTouchMove}
            onTouchEnd={finishStageGesture}
            onTouchCancel={finishStageGesture}
          >
            {backDrag && (
              <div
                className="page-stage-under"
                style={{
                  transform: `translateX(${(backDrag.dx / window.innerWidth) * 0.3 * window.innerWidth - 0.3 * window.innerWidth}px) scale(${0.94 + 0.06 * Math.min(1, backDrag.dx / window.innerWidth)})`,
                }}
              >
                <div className="page-stage-under-inner">
                  <PageBody tab={backDrag.prev} />
                </div>
                <div className="page-stage-shade" style={{ opacity: 0.42 * (1 - Math.min(1, backDrag.dx / (window.innerWidth * 0.85))) }} />
              </div>
            )}
            <div
              key={pageKey}
              className={`page-stage-current ${enterDir ? `page-flip-${enterDir}` : ""}`}
              style={backDrag
                ? { transform: `translateX(${backDrag.dx}px)`, transition: "none" }
                : swipeDx !== 0
                  ? { transform: `perspective(1200px) translateX(${swipeDx}px) rotateY(${Math.max(-16, Math.min(16, swipeDx / 18))}deg) scale(0.985)`, transition: "none" }
                  : undefined}
            >
              <PageBody tab={tab} />
              <footer className="page-foot">
              <span>余量 TokenLens · v{appVersion} · 本机存储，无云端账户</span>
                <span className="page-foot-dots"><i /><i /><i /></span>
              </footer>
            </div>
          </div>
        </main>

        <nav className="bottom-nav" aria-label="底部导航">
          {NAV.map((n) => navBtn(n, true))}
        </nav>
      </div>

      {data.connections.length === 0 && !data.settings.onboarded && <Onboarding />}
      {addOpen && <AddConnection />}
      {detailId && <ConnectionDetail />}
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          body={confirmState.body}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          busy={confirmBusy}
          onClose={() => { if (!confirmBusy) setConfirmState(null); }}
          onConfirm={() => { void confirmed(); }}
        />
      )}
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
    </>
  );
}
