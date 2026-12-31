import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  allQuotas, computeOverview, formatMoney, formatNumber, getProvider, subscriptionList, toDisplay, worstQuota, type ConnectionView,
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

const NAV: { id: Tab; label: string; short: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "总览", short: "总览", icon: <LayoutGrid size={19} /> },
  { id: "accounts", label: "账户", short: "账户", icon: <Wallet size={19} /> },
  { id: "quotas", label: "套餐额度", short: "额度", icon: <Gauge size={19} /> },
  { id: "trends", label: "花费趋势", short: "趋势", icon: <ListChecks size={19} /> },
  { id: "subs", label: "订阅账单", short: "订阅", icon: <CreditCard size={19} /> },
];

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
  } = useApp();
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const bridge = window.tokenlensDesktop;
  const [widgetOn, setWidgetOn] = useState<boolean>(() => bridge?.isWidgetVisible?.() ?? data?.settings.widgetEnabled ?? true);
  const appVersion = bridge?.versions?.app ?? "0.3.0";
  const themeAnim = useRef<{ timers: number[]; overlay: HTMLElement | null; apply: () => void } | null>(null);
  const pointerRef = useRef({ x: 96, y: 72 });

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

  const stats = useMemo(() => {
    if (!data) return { accountsBadge: 0, quotaBadge: 0, subsBadge: 0, overview: null as ReturnType<typeof computeOverview> | null, quotaTotal: 0, tokenPlans: [] as { conn: ConnectionView; plan: NonNullable<NonNullable<ConnectionView["snapshot"]>["tokenPlan"]> }[] };
    const enabled = data.connections.filter((c) => c.enabled);
    const overview = computeOverview(data.connections, data.settings);
    const quotaList = enabled.flatMap((c) => allQuotas(c));
    const risk = enabled.filter((c) => {
      const q = worstQuota(c);
      return q && !q.unlimited && q.usedPct >= 80;
    }).length;
    const subs = subscriptionList(data.connections, data.settings);
    const tokenPlans = enabled.filter((c) => c.snapshot?.tokenPlan).map((c) => ({ conn: c, plan: c.snapshot!.tokenPlan! }));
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
      tokenPlans,
    };
  }, [data, clock]);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-mark"><span /></div>
        <div className="boot-name">余量 <small>TokenLens</small></div>
        <div className="boot-bar"><span /></div>
        <p>正在打开你的本地保险箱…</p>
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

  return (
    <div className={`app-shell ${isDesktop() ? "is-desktop" : "is-web"}`}>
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
              <div className="ss-tp-head"><span>Token Plan</span><button className="link-btn" onClick={() => setTab("quotas")}>套餐额度</button></div>
              {stats.tokenPlans.length > 0 ? stats.tokenPlans.slice(0, 2).map(({ conn, plan }) => {
                const pct = plan.remainingPct ?? (plan.usedPct !== undefined ? 100 - plan.usedPct : 0);
                const tone = pct <= 10 ? "danger" : pct <= 25 ? "orange" : "green";
                const provider = getProvider(conn.providerId);
                const planName = `${conn.providerId === "qwen" ? "Qwen" : provider?.name ?? conn.providerId} Token Plan`;
                const edition = [plan.edition, plan.specName && plan.specName.length <= 12 && plan.specName !== plan.edition ? plan.specName : null].filter(Boolean).join(" · ") || "Token Plan";
                return (
                  <div key={conn.id} className="ss-tp-item">
                    <button className="ss-tp-main" onClick={() => openDetail(conn.id)} title="查看 Token Plan 详情">
                      <div className="ss-tp-top">
                        <div className="ss-tp-title"><strong>{planName}</strong><small>{edition}</small></div>
                        <span className={`ss-tp-pct tone-${tone}`}>{pct.toFixed(1)}%</span>
                      </div>
                      <Bar pct={Math.max(0, Math.min(100, pct))} tone={tone} height={5} />
                      <div className="ss-tp-balance">
                        <strong>{data.settings.hideAmounts ? "••••" : formatNumber(plan.remainingCredits ?? 0)}</strong>
                        <span>剩余{plan.totalCredits !== undefined ? ` / ${data.settings.hideAmounts ? "••••" : formatNumber(plan.totalCredits)}` : ""}</span>
                      </div>
                    </button>
                    <dl className="ss-tp-meta">
                      <div><dt>购买时间</dt><dd>{fullDateTime(plan.startAt)}</dd></div>
                      <div><dt>到期时间</dt><dd>{fullDateTime(plan.endAt)}</dd></div>
                      <div><dt>剩余天数</dt><dd>{plan.remainingDays !== undefined ? `${plan.remainingDays} 天` : "—"} · {plan.autoRenew === undefined ? "—" : plan.autoRenew ? "自动续费" : "手动续费"}</dd></div>
                    </dl>
                  </div>
                );
              }) : (
                <button className="ss-tp-empty" onClick={() => openAdd({ providerId: "qwen" })}>连接千问 Token Plan，和余额放在一起看 <ChevronRight size={13} /></button>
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
          {(tab === "overview" || tab === "accounts" || tab === "quotas") && <StatusStrip />}
          {tab === "overview" && <Overview />}
          {tab === "accounts" && <Accounts />}
          {tab === "quotas" && <Quotas />}
          {tab === "trends" && <Trends />}
          {tab === "subs" && <Subscriptions />}
          {tab === "settings" && <SettingsPage />}
          <footer className="page-foot">
          <span>余量 TokenLens · v{appVersion} · 本机存储，无云端账户</span>
            <span className="page-foot-dots"><i /><i /><i /></span>
          </footer>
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
  );
}
