import type {
  Backend,
  ConnectionInput,
  ConnectionPatch,
  ConnectionView,
  DeviceFlowPollResult,
  DeviceFlowStart,
  DiscoveredCredential,
  Settings,
  WebLoginResult,
} from "@tokenlens/core";
import { createLocalBackend, getProvider } from "@tokenlens/core";
import { canNativeWebLogin, nativeWebLogin } from "./webLogin";

export function isDesktop(): boolean {
  return typeof window !== "undefined" && Boolean(window.tokenlensDesktop);
}

function createDesktopBackend(): Backend {
  const bridge = window.tokenlensDesktop!;
  const call = <T,>(method: string, ...args: any[]): Promise<T> =>
    bridge.invoke(method, ...args) as Promise<T>;
  return {
    kind: "desktop",
    load: () => call("load"),
    addConnection: (input: ConnectionInput) => call("addConnection", input),
    updateConnection: (id: string, patch: ConnectionPatch) => call("updateConnection", id, patch),
    removeConnection: (id: string) => call("removeConnection", id),
    refresh: (ids?: string[]) => call("refresh", ids),
    saveSettings: (patch: Partial<Settings>) => call("saveSettings", patch),
    importDemo: () => call("importDemo"),
    clearAll: () => call("clearAll"),
    discover: () => call<DiscoveredCredential[]>("discover"),
    importDiscovered: (items: DiscoveredCredential[]) => call("importDiscovered", items),
    exportVault: (includeSecrets: boolean) => call("exportVault", includeSecrets),
    importVault: (json: string) => call("importVault", json),
    copilotStart: (enterpriseHost?: string) => call<DeviceFlowStart>("copilotStart", enterpriseHost),
    copilotPoll: (deviceCode: string, interval: number) => call<DeviceFlowPollResult>("copilotPoll", deviceCode, interval),
    refreshFx: () => call("refreshFx"),
    refreshRadar: () => call("refreshRadar"),
    refreshStatuses: () => call("refreshStatuses"),
    checkUpdate: (force?: boolean) => call("checkUpdate", force),
    webLogin: (providerId: string, opts?: { connectionId?: string; label?: string }) => call<WebLoginResult>("webLogin", providerId, opts),
    onUpdate: (cb) => bridge.onUpdate(cb),
    windowControls: {
      openDashboard: () => bridge.windowControls.openDashboard(),
      hideWidget: () => bridge.windowControls.hideWidget(),
      showWidget: () => bridge.windowControls.openWidget(),
      setWidgetEnabled: (enabled: boolean) => { if (bridge.windowControls.setWidgetEnabled) bridge.windowControls.setWidgetEnabled(enabled); else if (enabled) bridge.windowControls.openWidget(); else bridge.windowControls.hideWidget(); },
      resetWidgetPosition: () => bridge.windowControls.resetWidgetPosition?.(),
      togglePin: (pinned: boolean) => bridge.windowControls.togglePin(pinned),
      refresh: () => {
        if (bridge.windowControls.refresh) bridge.windowControls.refresh();
        else void call("refresh");
      },
      setWidgetHeight: (height: number) => bridge.windowControls.setWidgetHeight(height),
      quit: () => bridge.windowControls.quit(),
      minimize: () => bridge.windowControls.minimize(),
    },
    info: {
      version: bridge.versions?.app ?? "0.3.3",
      platform: bridge.platform,
      encryption: "os",
    },
  };
}

let singleton: Backend | null = null;

function attachAndroidWebLogin(target: Backend): Backend {
  if (!canNativeWebLogin()) return target;
  target.webLogin = async (providerId, opts) => {
    const provider = getProvider(providerId);
    const spec = provider?.webLogin;
    if (!provider || !spec) throw new Error("该服务商暂不支持内置浏览器登录。");
    const res = await nativeWebLogin({ url: spec.url, title: spec.title, domains: spec.domains, providerId });
    if (res.status !== "success" || !res.cookie) return { status: "cancelled" };
    const current = await target.load();
    let existing = opts?.connectionId ? current.connections.find((c) => c.id === opts.connectionId) : undefined;
    if (!existing) {
      const candidates = current.connections.filter((c) => c.providerId === providerId && c.authMode !== "manual" && c.hasSecret);
      existing = candidates.find((c) => c.authMode === "cookie") ?? (candidates.length === 1 ? candidates[0] : undefined);
    }
    let view;
    if (existing) {
      const patch: ConnectionPatch = { secret: res.cookie };
      if (opts?.label?.trim()) patch.label = opts.label.trim();
      view = await target.updateConnection(existing.id, patch);
    } else {
      view = await target.addConnection({
        providerId,
        authMode: provider.methods.includes("cookie") ? "cookie" : provider.methods[0],
        label: opts?.label?.trim() || provider.name,
        secret: res.cookie,
        meta: {},
      });
    }
    const saved = existing ? view.connections.find((c) => c.id === existing!.id) : view.connections[view.connections.length - 1];
    return { status: "success", view, connectionId: saved?.id, label: saved?.label };
  };
  return target;
}

export function getBackend(): Backend {
  if (!singleton) {
    singleton = isDesktop() ? createDesktopBackend() : attachAndroidWebLogin(createLocalBackend());
  }
  return singleton;
}

export function openExternal(url: string): void {
  if (window.tokenlensDesktop) {
    void window.tokenlensDesktop.openExternal(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function openWidgetPreview(): void {
  if (window.tokenlensDesktop) {
    window.tokenlensDesktop.windowControls.openWidget();
  } else {
    window.open("./widget.html?preview=1", "tokenlens-widget", "width=390,height=600,menubar=no,toolbar=no,location=no,status=no,resizable=yes");
  }
}

export type { ConnectionView, DiscoveredCredential };
