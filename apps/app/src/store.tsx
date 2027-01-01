import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppDataView,
  Backend,
  ConnectionInput,
  ConnectionPatch,
  ConnectionView,
  DiscoveredCredential,
  Settings,
} from "@tokenlens/core";
import { getBackend } from "./backend";
import {
  allQuotas, applyShowOffView, computeOverview, formatMoney, getProvider, registerProviderDefinitions, toCny, worstQuota,
} from "@tokenlens/core";
import { canUseMobileWidget, updateMobileWidget, type MobileWidgetPayload } from "./mobileWidget";

export type Tab = "overview" | "accounts" | "quotas" | "trends" | "subs" | "settings";

export interface ToastItem {
  id: number;
  message: string;
  tone: "info" | "success" | "warning" | "error";
}

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface AppContextValue {
  data: AppDataView | null;
  backend: Backend;
  loading: boolean;
  refreshing: boolean;
  refreshingIds: Set<string>;
  fxRefreshing: boolean;
  tab: Tab;
  setTab: (tab: Tab) => void;
  toast: (message: string, tone?: ToastItem["tone"]) => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  confirm: (opts: ConfirmOptions) => void;
  confirmState: ConfirmOptions | null;
  setConfirmState: (v: ConfirmOptions | null) => void;
  refresh: (ids?: string[]) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  addConnection: (input: ConnectionInput) => Promise<void>;
  updateConnection: (id: string, patch: ConnectionPatch) => Promise<void>;
  removeConnection: (id: string) => Promise<void>;
  importDemo: () => Promise<void>;
  clearAll: () => Promise<void>;
  exportVault: (includeSecrets: boolean) => Promise<string>;
  importVault: (json: string) => Promise<void>;
  refreshFx: () => Promise<void>;
  refreshRadar: (silent?: boolean) => Promise<void>;
  applyData: (view: AppDataView) => void;
  discover: () => Promise<DiscoveredCredential[]>;
  importDiscovered: (items: DiscoveredCredential[]) => Promise<void>;
  copilotStart: (enterpriseHost?: string) => Promise<any>;
  copilotPoll: (deviceCode: string, interval: number) => Promise<any>;
  addOpen: boolean;
  setAddOpen: (v: boolean) => void;
  addPreset: { providerId?: string; connectionId?: string } | null;
  openAdd: (preset?: { providerId?: string; connectionId?: string }) => void;
  detailId: string | null;
  openDetail: (id: string) => void;
  closeDetail: () => void;
  demoBusy: boolean;
}

const Ctx = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const backend = useMemo(() => getBackend(), []);
  const [rawData, setRawData] = useState<AppDataView | null>(null);
  // 装B模式只覆盖展示层数据（所有页面 / 浮窗 / 手机小组件统一生效），真实账户数据保持不变
  const data = useMemo(() => (rawData?.settings.showOffMode ? applyShowOffView(rawData) : rawData), [rawData]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingIds, setRefreshingIds] = useState<Set<string>>(new Set());
  const [fxRefreshing, setFxRefreshing] = useState(false);
  const [tab, setTabState] = useState<Tab>(() => {
    const saved = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("tl.tab") : null;
    return (saved as Tab) || "overview";
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(1);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addPreset, setAddPreset] = useState<{ providerId?: string; connectionId?: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  const setTab = useCallback((next: Tab) => {
    setTabState(next);
    try { sessionStorage.setItem("tl.tab", next); } catch { /* ignore */ }
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const toast = useCallback((message: string, tone: ToastItem["tone"] = "info") => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const confirm = useCallback((opts: ConfirmOptions) => setConfirmState(opts), []);

  useEffect(() => {
    let alive = true;
    backend.load().then((d) => {
      if (!alive) return;
      registerProviderDefinitions(d.providers ?? []);
      setRawData(d);
    }).catch((e) => {
      if (!alive) return;
      toast("读取本地数据失败：" + (e?.message ?? e), "error");
    }).finally(() => { if (alive) setLoading(false); });
    const off = backend.onUpdate?.((d) => { registerProviderDefinitions(d.providers ?? []); setRawData(d); });
    return () => { alive = false; off?.(); };
  }, [backend, toast]);

  // Android 主屏幕小组件：每次数据/设置变化时同步载荷，非原生环境自动跳过。
  useEffect(() => {
    if (!data || !canUseMobileWidget()) return;
    const s = data.settings;
    const overview = computeOverview(data.connections, s);
    const enabled = data.connections.filter((c) => c.enabled);
    const sorted = [...enabled].sort((a, b) => {
      const qa = worstQuota(a); const qb = worstQuota(b);
      const ra = qa && !qa.unlimited ? qa.usedPct : 0; const rb = qb && !qb.unlimited ? qb.usedPct : 0;
      const ba = a.snapshot?.balance ? toCny(a.snapshot.balance, s.fxUSDCNY) : 0;
      const bb = b.snapshot?.balance ? toCny(b.snapshot.balance, s.fxUSDCNY) : 0;
      return (rb * 10 - Math.min(bb, 500) * 0.05) - (ra * 10 - Math.min(ba, 500) * 0.05);
    });
    const rows: MobileWidgetPayload["rows"] = sorted.slice(0, 4).map((c) => {
      const p = getProvider(c.providerId);
      const snap = c.snapshot;
      const tp = snap?.tokenPlan;
      const worst = worstQuota(c);
      const pct = tp?.remainingPct ?? (tp?.usedPct !== undefined ? 100 - tp.usedPct : worst ? 100 - worst.usedPct : undefined);
      const balanceCny = snap?.balance ? toCny(snap.balance, s.fxUSDCNY) : null;
      const primary = balanceCny !== null
        ? formatMoney(balanceCny, "CNY", { hide: false })
        : pct !== undefined ? `剩 ${Math.round(pct)}%` : c.lastError ? "同步失败" : "—";
      const secondary = tp
        ? `Token Plan${tp.specName ? ` · ${tp.specName}` : ""}${pct !== undefined ? ` · 剩 ${Math.round(pct)}%` : ""}`
        : worst ? `${worst.label}${worst.unlimited ? " · 不限" : ` · 剩 ${Math.round(100 - worst.usedPct)}%`}` : snap?.sourceLabel ?? p.name;
      const tone: "ok" | "warn" | "bad" | undefined = c.lastError ? "bad"
        : pct !== undefined ? (pct <= 10 ? "bad" : pct <= 25 ? "warn" : "ok")
        : balanceCny !== null && s.lowBalanceCny !== null && balanceCny < s.lowBalanceCny ? (balanceCny < s.lowBalanceCny * 0.5 ? "bad" : "warn") : "ok";
      return {
        name: c.label, providerId: c.providerId, color: p.color, primary, secondary,
        progress: pct === undefined ? undefined : Math.max(0, Math.min(100, pct)), tone,
      };
    });
    const theme = s.widgetTheme === "dark" ? "dark" : s.widgetTheme === "brand" ? "brand" : "light";
    const payload: MobileWidgetPayload = {
      theme, currency: "CNY", hideAmounts: s.hideAmounts,
      totalBalance: overview.totalBalanceCny,
      healthScore: overview.health.score,
      activeCount: overview.activeCount, totalCount: overview.totalCount,
      updatedAt: new Date().toISOString(), rows,
    };
    void updateMobileWidget(payload);
  }, [data]);

  const refresh = useCallback(async (ids?: string[]) => {
    if (ids && ids.length) {
      setRefreshingIds((prev) => new Set([...prev, ...ids!]));
    } else {
      setRefreshing(true);
    }
    try {
      const next = await backend.refresh(ids);
      setRawData(next);
      if (ids && ids.length === 1) {
        const c = next.connections.find((x) => x.id === ids[0]);
        if (c?.lastError) toast(c.lastError, "error");
        else if (c) toast(c.snapshot?.status === "partial" ? "已同步，部分数据受权限限制" : `${c.label} 已更新`, c.snapshot?.status === "partial" ? "warning" : "success");
      } else {
        const failed = next.connections.filter((c) => c.enabled && c.lastError).length;
        if (next.demo) toast("演示数据会保持稳定，不会发起真实请求", "info");
        else if (failed) toast(`同步完成，${failed} 个账户需要处理`, "warning");
        else if (!next.demo) toast("全部账户已同步", "success");
      }
    } catch (e: any) {
      toast(e?.message ?? "同步失败，请稍后重试", "error");
    } finally {
      if (ids && ids.length) {
        setRefreshingIds((prev) => {
          const n = new Set(prev);
          ids.forEach((id) => n.delete(id));
          return n;
        });
      } else {
        setRefreshing(false);
      }
    }
  }, [backend, toast]);

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    try {
      const next = await backend.saveSettings(patch);
      setRawData(next);
    } catch (e: any) {
      toast(e?.message ?? "保存设置失败", "error");
    }
  }, [backend, toast]);

  const addConnection = useCallback(async (input: ConnectionInput) => {
    const next = await backend.addConnection(input);
    setRawData(next);
    if (next.demo) {
      toast("连接已保存", "success");
    } else {
      const created = next.connections[next.connections.length - 1];
      if (created?.lastError) toast(`已保存，但自动同步失败：${created.lastError}`, "warning");
      else toast("账户已连接，数据已自动获取", "success");
    }
  }, [backend, toast]);

  const updateConnection = useCallback(async (id: string, patch: ConnectionPatch) => {
    const next = await backend.updateConnection(id, patch);
    setRawData(next);
    const c = next.connections.find((x) => x.id === id);
    if (c?.lastError) toast(c.lastError, "warning");
    else toast("已保存", "success");
  }, [backend, toast]);

  const removeConnection = useCallback(async (id: string) => {
    const next = await backend.removeConnection(id);
    setRawData(next);
    toast("连接已移除", "success");
  }, [backend, toast]);

  const importDemo = useCallback(async () => {
    setDemoBusy(true);
    try {
      const next = await backend.importDemo();
      setRawData(next);
      setTab("overview");
      toast("演示数据已就绪，所有数据均为虚构示例", "success");
    } catch (e: any) {
      toast(e?.message ?? "加载演示数据失败", "error");
    } finally {
      setDemoBusy(false);
    }
  }, [backend, setTab, toast]);

  const clearAll = useCallback(async () => {
    const next = await backend.clearAll();
    setRawData(next);
    setDetailId(null);
    setTab("overview");
    toast("已清空全部本地数据", "success");
  }, [backend, setTab, toast]);

  const exportVault = useCallback(async (includeSecrets: boolean) => {
    return backend.exportVault!(includeSecrets);
  }, [backend]);

  const importVault = useCallback(async (json: string) => {
    const next = await backend.importVault!(json);
    setRawData(next);
    toast("备份已导入，正在刷新连接…", "success");
    try {
      const refreshed = await backend.refresh();
      setRawData(refreshed);
    } catch { /* individual errors are captured in connection.lastError */ }
  }, [backend, toast]);

  const refreshFx = useCallback(async () => {
    setFxRefreshing(true);
    try {
      const next = await backend.refreshFx!();
      setRawData(next);
      toast("汇率已更新", "success");
    } catch (e: any) {
      toast(e?.message ?? "汇率更新失败", "error");
    } finally {
      setFxRefreshing(false);
    }
  }, [backend, toast]);

  const refreshRadar = useCallback(async (silent = false) => {
    if (!backend.refreshRadar) return;
    try {
      const next = await backend.refreshRadar();
      setRawData(next);
      if (!silent) {
        if (next.radar?.error) toast("重置雷达刷新失败：" + next.radar.error, "warning");
        else toast("Tibo 重置雷达已更新", "success");
      }
    } catch (e: any) {
      if (!silent) toast(e?.message ?? "雷达刷新失败", "error");
    }
  }, [backend, toast]);

  const discover = useCallback(async (): Promise<DiscoveredCredential[]> => {
    if (!backend.discover) return [];
    try {
      return await backend.discover();
    } catch (e: any) {
      toast(e?.message ?? "扫描本机凭证失败", "error");
      return [];
    }
  }, [backend, toast]);

  const importDiscovered = useCallback(async (items: DiscoveredCredential[]) => {
    if (!backend.importDiscovered) return;
    const next = await backend.importDiscovered(items);
    setRawData(next);
    toast(`已导入 ${items.length} 个本机登录`, "success");
  }, [backend, toast]);

  const copilotStart = useCallback(async (enterpriseHost?: string) => {
    if (!backend.copilotStart) throw new Error("当前平台不支持 GitHub 登录授权");
    return backend.copilotStart(enterpriseHost);
  }, [backend]);

  const copilotPoll = useCallback(async (deviceCode: string, interval: number) => {
    if (!backend.copilotPoll) throw new Error("当前平台不支持 GitHub 登录授权");
    return backend.copilotPoll(deviceCode, interval);
  }, [backend]);

  const openAdd = useCallback((preset?: { providerId?: string; connectionId?: string }) => {
    setAddPreset(preset ?? null);
    setAddOpen(true);
  }, []);
  const openDetail = useCallback((id: string) => setDetailId(id), []);
  const closeDetail = useCallback(() => setDetailId(null), []);

  // v2: Tibo 重置雷达定时轮询（跟随设置）。
  useEffect(() => {
    const settings = data?.settings;
    if (!settings?.radarEnabled || !backend.refreshRadar) return;
    const minutes = Math.max(5, Number(settings.radarIntervalMinutes) || 15);
    const tick = () => { if (document.visibilityState === "visible") void refreshRadar(true); };
    const fetched = data?.radar?.fetchedAt ? new Date(data.radar.fetchedAt).getTime() : 0;
    if (Date.now() - fetched > minutes * 60000) void refreshRadar(true);
    const timer = window.setInterval(tick, minutes * 60000);
    return () => window.clearInterval(timer);
  }, [backend, data?.settings.radarEnabled, data?.settings.radarIntervalMinutes, refreshRadar]);

  // v2: 桌面端首次加载自动扫描本机凭证（env / CLI 登录文件 / 官方 CLI），发现即导入。
  const autoScanned = useRef(false);
  useEffect(() => {
    if (!data || autoScanned.current) return;
    autoScanned.current = true;
    if (!data.settings.autoScan || data.demo || !backend.discover || !backend.importDiscovered) return;
    const timer = window.setTimeout(async () => {
      const found = await discover();
      const fresh = found.filter((c) => !c.imported);
      if (!fresh.length) return;
      try {
        await importDiscovered(fresh);
        toast(`自动发现并导入 ${fresh.length} 个本机登录`, "success");
      } catch { /* ignore */ }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [data, backend, discover, importDiscovered, toast]);

  // Auto refresh while app is open.
  useEffect(() => {
    const minutes = data?.settings.refreshMinutes ?? 0;
    if (!minutes || minutes <= 0) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, Math.max(1, minutes) * 60000);
    return () => window.clearInterval(timer);
  }, [data?.settings.refreshMinutes, refresh]);

  // Also refresh when the tab/app returns to foreground after a while.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !data || data.demo) return;
      const minutes = data.settings.refreshMinutes;
      if (!minutes) return;
      const latest = Math.max(0, ...data.connections.map((c) => (c.lastSyncAt ? new Date(c.lastSyncAt).getTime() : 0)));
      if (!latest || Date.now() - latest > minutes * 60000) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [data, refresh]);

  const value: AppContextValue = {
    data, backend, loading, refreshing, refreshingIds, fxRefreshing, tab, setTab,
    toast, toasts, dismissToast, confirm, confirmState, setConfirmState,
    refresh, saveSettings, addConnection, updateConnection, removeConnection,
    importDemo, clearAll, exportVault, importVault, refreshFx, refreshRadar, applyData: setRawData, discover, importDiscovered,
    copilotStart, copilotPoll, addOpen, setAddOpen, addPreset, openAdd, detailId, openDetail, closeDetail, demoBusy,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConnection(id: string | null): ConnectionView | undefined {
  const { data } = useApp();
  return data?.connections.find((c) => c.id === id);
}
