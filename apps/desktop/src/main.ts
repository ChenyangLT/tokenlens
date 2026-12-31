import {
  app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, shell, safeStorage, Notification,
  globalShortcut, screen, session, dialog,
} from "electron";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, copyFileSync } from "node:fs";
import { join, delimiter } from "node:path";
import { homedir } from "node:os";
import { spawn } from "node:child_process";
import {
  createLocalBackend, getProvider, maskedSecret, computeOverview, systemAlerts,
  discoverCredentials as discoverHostCredentials, peakSwitchesWithin,
} from "@tokenlens/core";
import type {
  AppDataView, Backend, CliResult, CliRunner, ConnectionRecord, DiscoveredCredential, ProviderDefinition, Settings, StorageLike, WebLoginResult,
} from "@tokenlens/core";

const WIDGET_WIDTH = 380;
const DEV_URL = process.env.TL_DEV_URL ? String(process.env.TL_DEV_URL).replace(/\/+$/, "") : "";

let dashboard: BrowserWindow | null = null;
let widget: BrowserWindow | null = null;
let tray: Tray | null = null;
let backend: Backend;
let settingsRef: Settings;
let isQuitting = false;
let refreshTimer: NodeJS.Timeout | null = null;
let currentRefreshMinutes = -1;
let radarTimer: NodeJS.Timeout | null = null;
let currentRadarMinutes = -1;
let widgetHeightTimer: NodeJS.Timeout | null = null;
let dataDir = "";
const notifiedAlerts = new Map<string, number>();
const alertThrottleMs = 6 * 60 * 60 * 1000;

/* ---------------- 本地保险箱：整个 JSON 由系统密钥链加密 ---------------- */
let osEncryption = false;

function encryptVault(json: string): string {
  if (osEncryption) {
    try {
      return "TL1:" + safeStorage.encryptString(json).toString("base64");
    } catch { /* fallthrough to plain */ }
  }
  return json;
}

function decryptVault(raw: string): string | null {
  if (raw.startsWith("TL1:")) {
    try {
      return safeStorage.decryptString(Buffer.from(raw.slice(4), "base64"));
    } catch {
      return null;
    }
  }
  return raw;
}

function backupCorruptVault(file: string): void {
  try {
    if (existsSync(file)) copyFileSync(file, file + ".bak-" + Date.now());
  } catch { /* ignore */ }
}

function makeFileStorage(file: string): StorageLike {
  const backup = file + ".bak";
  const read = (): string | null => {
    try {
      if (!existsSync(file) && existsSync(backup)) {
        try { copyFileSync(backup, file); } catch { /* ignore */ }
      }
      if (!existsSync(file)) return null;
      const raw = readFileSync(file, "utf8");
      const decoded = decryptVault(raw);
      if (decoded === null) {
        backupCorruptVault(file);
        return null;
      }
      return decoded;
    } catch {
      return null;
    }
  };
  const write = (value: string): void => {
    mkdirSync(dataDir, { recursive: true });
    const tmp = file + ".tmp";
    writeFileSync(tmp, encryptVault(value), { encoding: "utf8", mode: 0o600 });
    if (existsSync(file)) {
      try { copyFileSync(file, backup); } catch { /* ignore */ }
    }
    renameSync(tmp, file);
  };
  return {
    getItem: () => read(),
    setItem: (_key, value) => write(value),
    removeItem: () => {
      for (const p of [file, backup]) {
        try { if (existsSync(p)) unlinkSync(p); } catch { /* ignore */ }
      }
    },
  };
}

/* ---------------- 本机凭证发现（只读） ---------------- */
function readText(path: string): Promise<string | null> {
  try {
    if (!existsSync(path)) return Promise.resolve(null);
    return Promise.resolve(readFileSync(path, "utf8"));
  } catch {
    return Promise.resolve(null);
  }
}

const WHICH_EXTENSIONS = process.platform === "win32" ? [".exe", ".cmd", ".bat", ".ps1", ""] : [""];

function whichCommand(command: string): Promise<string | null> {
  const dirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of WHICH_EXTENSIONS) {
      const candidate = join(dir, command + ext);
      try { if (existsSync(candidate)) return Promise.resolve(candidate); } catch { /* ignore */ }
    }
  }
  return Promise.resolve(null);
}

async function discoverAll(existing: AppDataView): Promise<DiscoveredCredential[]> {
  return discoverHostCredentials({
    env: process.env,
    readTextFile: readText,
    which: whichCommand,
    home: homedir(),
    platform: process.platform,
    existing: existing.connections.map((c) => ({ providerId: c.providerId, secretHint: c.secretHint, meta: c.meta })),
  });
}

const execCli: CliRunner = (command, args, opts) => new Promise<CliResult>((resolve) => {
  const timeoutMs = opts?.timeoutMs ?? 20000;
  let out = "";
  let err = "";
  let settled = false;
  const done = (result: CliResult) => { if (settled) return; settled = true; resolve(result); };
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(command, args, { shell: process.platform === "win32", windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: process.env });
  } catch (e: any) {
    done({ ok: false, stdout: "", stderr: String(e?.message ?? e) });
    return;
  }
  const timer = setTimeout(() => {
    try { child.kill(); } catch { /* ignore */ }
    done({ ok: false, stdout: out, stderr: err || "命令超时", code: -1 });
  }, timeoutMs);
  child.stdout?.on("data", (d) => { out += String(d); if (out.length > 200000) out = out.slice(-200000); });
  child.stderr?.on("data", (d) => { err += String(d); if (err.length > 50000) err = err.slice(-50000); });
  child.on("error", (e) => { clearTimeout(timer); done({ ok: false, stdout: out, stderr: String(e?.message ?? e) }); });
  child.on("close", (code) => { clearTimeout(timer); done({ ok: code === 0, stdout: out, stderr: err, code: code ?? undefined }); });
});

async function importDiscovered(items: DiscoveredCredential[]): Promise<AppDataView> {
  for (const item of items ?? []) {
    if (!item?.providerId) continue;
    const provider = getProvider(item.providerId);
    if (!provider || provider.methods[0] === "manual") continue;
    const isCli = item.source === "cli" && !item.secret;
    if (!isCli && !item.secret) continue;
    const current = await backend.load();
    const already = current.connections.some((c) => {
      if (c.providerId !== provider.id) return false;
      if (isCli) return c.authMode === "local" && (c.meta?.cli ?? "") === (item.meta?.cli ?? "");
      return c.hasSecret && c.secretHint === maskedSecret(item.secret);
    });
    if (already) continue;
    const authMode = isCli ? "local" : (item.meta?.accessKeyId && provider.methods.includes("apikey") ? "apikey" : provider.methods[0]);
    await backend.addConnection({
      providerId: provider.id,
      authMode,
      label: item.label || provider.name,
      secret: item.secret,
      meta: { ...(item.meta ?? {}) },
    });
  }
  return backend.load();
}


/* ---------------- 设置联动 ---------------- */
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function applyWindowSettings(settings: Settings): void {
  if (widget && !widget.isDestroyed()) {
    try { widget.setAlwaysOnTop(settings.widgetAlwaysOnTop, "floating"); } catch { /* ignore */ }
    try { widget.setOpacity(clamp(settings.widgetOpacity ?? 0.96, 0.45, 1)); } catch { /* ignore */ }
  }
  if (app.isPackaged) {
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(settings.autoLaunch), openAsHidden: true, path: process.execPath, args: [] });
    } catch { /* ignore */ }
  }
  if (settings.refreshMinutes !== currentRefreshMinutes) {
    currentRefreshMinutes = settings.refreshMinutes;
    if (refreshTimer) clearInterval(refreshTimer);
    const minutes = Math.max(1, Number(settings.refreshMinutes) || 15);
    refreshTimer = setInterval(() => {
      void backend.refresh().catch(() => { /* ignore */ });
    }, minutes * 60_000);
  }
  if (settings.radarEnabled !== (currentRadarMinutes >= 0) || settings.radarIntervalMinutes !== currentRadarMinutes) {
    currentRadarMinutes = settings.radarEnabled ? Math.max(5, Number(settings.radarIntervalMinutes) || 15) : -1;
    if (radarTimer) { clearInterval(radarTimer); radarTimer = null; }
    if (settings.radarEnabled) {
      radarTimer = setInterval(() => { void backend.refreshRadar?.().catch(() => { /* ignore */ }); }, currentRadarMinutes * 60_000);
    }
  }
  rebuildTrayMenu();
}

function checkNotifications(view: AppDataView): void {
  if (view.demo || !view.settings.notifications) return;
  try {
    const conns = view.connections as unknown as ConnectionRecord[];
    const alerts = systemAlerts(conns, view.settings);
    for (const a of alerts) {
      const enabled = a.id.startsWith("low_") ? view.settings.notifications.lowBalance
        : a.id.startsWith("reset_") ? view.settings.notifications.reset
        : a.id.startsWith("q_") ? view.settings.notifications.quota80
        : false;
      if (!enabled) continue;
      const last = notifiedAlerts.get(a.id) ?? 0;
      if (Date.now() - last > alertThrottleMs) {
        notifiedAlerts.set(a.id, Date.now());
        new Notification({ title: a.title, body: a.body }).show();
      }
    }
    const radar = view.radar;
    if (radar && radar.announcement && view.settings.radarAlerts) {
      const ann = radar.announcement;
      const key = "announce:" + ann.at + ":" + ann.kind;
      if (ann.strong && Date.now() - (notifiedAlerts.get(key) ?? 0) > alertThrottleMs) {
        notifiedAlerts.set(key, Date.now());
        new Notification({
          title: "Tibo 重置雷达 · 强信号",
          body: ann.kind === "global" ? "Tibo 已宣布 Codex 全球额度重置，打开余量查看详情。" : "Tibo 提到赠送额度 / credits，打开余量查看详情。",
        }).show();
      }
    }
    if (radar && !radar.error) {
      const enabled = view.settings.radarAlerts || view.settings.notifications.reset;
      const events = radar.events.filter((e) => e.at > Date.now() && e.at - Date.now() < 24 * 3600_000).sort((a, b) => a.at - b.at);
      const key = "radar:" + events.map((e) => e.at).join(",");
      if (enabled && events.length && Date.now() - (notifiedAlerts.get(key) ?? 0) > alertThrottleMs) {
        notifiedAlerts.set(key, Date.now());
        const next = events[0];
        new Notification({ title: "Tibo 重置雷达", body: (next.kind === "global" ? "Codex 全球额度重置" : "赠送额度到账") + "预计 " + new Date(next.at).toLocaleString() + "，可提前安排使用。" }).show();
      }
    }
    const nowMs = Date.now();
    const lead = Math.max(0, Number(view.settings.peakAlertLeadMinutes) || 0);
    if (lead > 0) {
      const switches = peakSwitchesWithin(nowMs, lead * 60_000);
      const connectedIds = new Set(view.connections.filter((c) => c.enabled).map((c) => c.providerId));
      for (const sw of switches) {
        if (sw.providerId && !connectedIds.has(sw.providerId)) continue;
        const id = "peak:" + sw.ruleId + ":" + sw.at;
        if (notifiedAlerts.has(id)) continue;
        notifiedAlerts.set(id, nowMs);
        const mins = Math.max(1, Math.round((sw.at - nowMs) / 60000));
        new Notification({ title: "峰谷切换提醒", body: sw.name + "将在约 " + mins + " 分钟后进入" + (sw.toPeak ? "高峰" : "谷时") + "时段。" }).show();
      }
    }
  } catch { /* 通知失败不影响主流程 */ }
}

function handleView(view: AppDataView): void {
  settingsRef = view.settings;
  applyWindowSettings(view.settings);
  // 只发给余量自己的窗口，绝不能把数据发到内置登录窗口（不可信网页）
  for (const win of [dashboard, widget]) {
    if (win && !win.isDestroyed()) win.webContents.send("tl:update", view);
  }
  checkNotifications(view);
}

/* ---------------- 窗口 ---------------- */
function webPreferences() {
  return {
    preload: join(__dirname, "preload.js"),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false,
    spellcheck: false,
  };
}

function guardExternal(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    const allowed = DEV_URL && url.startsWith(DEV_URL);
    if (!allowed && !url.startsWith("file:")) {
      event.preventDefault();
      if (/^https?:/i.test(url)) void shell.openExternal(url);
    }
  });
}

function loadPage(win: BrowserWindow, page: string): void {
  if (DEV_URL) void win.loadURL(`${DEV_URL}/${page}`);
  else void win.loadFile(join(__dirname, "web", page.replace(/\?.*$/, "")));
}

function iconPath(name: string): string {
  return join(__dirname, "res", name);
}

function createDashboard(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1000,
    minHeight: 680,
    show: false,
    backgroundColor: "#F4F1EA",
    title: "余量 TokenLens",
    icon: iconPath("icon.png"),
    autoHideMenuBar: true,
    webPreferences: webPreferences(),
  });
  guardExternal(win);
  loadPage(win, "index.html");
  win.once("ready-to-show", () => win.show());
  win.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on("closed", () => { dashboard = null; });
  return win;
}

function createWidget(): BrowserWindow {
  const area = screen.getPrimaryDisplay().workArea;
  const height = 420;
  const win = new BrowserWindow({
    width: WIDGET_WIDTH,
    height,
    x: Math.round(area.x + area.width - WIDGET_WIDTH - 24),
    y: Math.round(area.y + 28),
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: settingsRef?.widgetAlwaysOnTop ?? true,
    hasShadow: false,
    show: false,
    title: "余量 · 桌面浮窗",
    icon: iconPath("icon.png"),
    webPreferences: webPreferences(),
  });
  guardExternal(win);
  loadPage(win, "widget.html?desktop=1");
  win.once("ready-to-show", () => {
    if (settingsRef) {
      try { win.setAlwaysOnTop(settingsRef.widgetAlwaysOnTop, "floating"); } catch { /* ignore */ }
      try { win.setOpacity(clamp(settingsRef.widgetOpacity ?? 0.96, 0.45, 1)); } catch { /* ignore */ }
    }
    win.showInactive();
  });
  win.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on("closed", () => { widget = null; });
  return win;
}

function showDashboard(): void {
  if (!dashboard || dashboard.isDestroyed()) dashboard = createDashboard();
  if (dashboard.isMinimized()) dashboard.restore();
  dashboard.show();
  dashboard.focus();
}

function toggleWidget(): void {
  if (!widget || widget.isDestroyed()) widget = createWidget();
  if (widget.isVisible()) widget.hide();
  else {
    if (settingsRef) {
      try { widget.setAlwaysOnTop(settingsRef.widgetAlwaysOnTop, "floating"); } catch { /* ignore */ }
      try { widget.setOpacity(clamp(settingsRef.widgetOpacity ?? 0.96, 0.45, 1)); } catch { /* ignore */ }
    }
    widget.showInactive();
  }
}

function applyWidgetHeight(h: number): void {
  if (!widget || widget.isDestroyed()) return;
  const bounds = widget.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const maxH = Math.max(120, area.height - 40);
  const height = clamp(Math.ceil(h), 84, Math.min(maxH, 1400));
  if (bounds.height === height) return;
  widget.setBounds({ x: bounds.x, y: bounds.y, width: WIDGET_WIDTH, height }, false);
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const settings = settingsRef;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "打开余量", click: () => showDashboard() },
    { label: "显示 / 隐藏浮窗", click: () => toggleWidget() },
    { label: "立即刷新全部", click: () => { void backend.refresh().catch(() => { /* ignore */ }); } },
    { type: "separator" },
    {
      label: "开机自动启动",
      type: "checkbox",
      checked: Boolean(settings?.autoLaunch),
      click: (item) => { void backend.saveSettings({ autoLaunch: item.checked }).catch(() => { /* ignore */ }); },
    },
    { label: "打开数据文件夹", click: () => { void shell.openPath(dataDir); } },
    { type: "separator" },
    { label: "退出余量", click: () => quitAll() },
  ]));
}

function createTray(): void {
  const path = iconPath("tray.png");
  let image = nativeImage.createFromPath(path);
  if (image.isEmpty()) image = nativeImage.createFromPath(iconPath("icon.png"));
  image = image.resize({ width: 16, height: 16 });
  tray = new Tray(image);
  tray.setToolTip("余量 TokenLens");
  tray.on("click", () => showDashboard());
  rebuildTrayMenu();
}

function quitAll(): void {
  isQuitting = true;
  app.quit();
}

/* ---------------- IPC ---------------- */
const INVOKE_METHODS = new Set([
  "load", "addConnection", "updateConnection", "removeConnection", "refresh", "saveSettings",
  "importDemo", "clearAll", "exportVault", "importVault", "copilotStart", "copilotPoll", "refreshFx", "refreshRadar",
]);

/* ---------------- 内置浏览器登录（读取登录 Cookie） ---------------- */
const LOGIN_PARTITION = "persist:tokenlens-login";

function loginDomainMatches(cookieDomain: string, domains: string[]): boolean {
  const host = cookieDomain.toLowerCase().replace(/^\./, "");
  return domains.some((d) => host === d || host.endsWith("." + d));
}

async function readLoginCookies(ses: Electron.Session, domains: string[]): Promise<Record<string, string>> {
  const list = await ses.cookies.get({});
  const jar = new Map<string, string>();
  for (const c of list) {
    if (!c.name || !/^[^=;\s]+$/.test(c.name)) continue;
    if (c.value && /[;\r\n]/.test(c.value)) continue;
    if (!loginDomainMatches(c.domain ?? "", domains)) continue;
    jar.set(c.name, c.value ?? "");
  }
  const sorted: Record<string, string> = {};
  for (const key of [...jar.keys()].sort()) sorted[key] = jar.get(key)!;
  return sorted;
}

function loginCookieProblem(providerId: string, jar: Record<string, string>): string | null {
  if (!Object.keys(jar).length) return "还没有检测到登录 Cookie。请先在窗口中完成账号登录，再关闭窗口。";
  if (providerId === "mimo" && (!jar.userId || !jar.serviceToken)) return "Cookie 中缺少 userId 或 serviceToken，请确认已登录 mimo.mi.com 后再关闭窗口。";
  if (providerId === "tokenrhythm" && !jar.tr_session) return "Cookie 中缺少 tr_session，请确认已登录 tokenrhythm.studio 后再关闭窗口。";
  return null;
}

async function saveWebLoginCredential(provider: ProviderDefinition, cookie: string, opts: { connectionId?: string; label?: string }): Promise<WebLoginResult> {
  const current = await backend.load();
  let target = opts.connectionId ? current.connections.find((c) => c.id === opts.connectionId) : undefined;
  if (opts.connectionId && !target) throw new Error("找不到要更新的连接。");
  if (!target) {
    const candidates = current.connections.filter((c) => c.providerId === provider.id && c.authMode !== "manual" && c.hasSecret);
    target = candidates.find((c) => c.authMode === "cookie") ?? (candidates.length === 1 ? candidates[0] : undefined);
  }
  let view: AppDataView;
  if (target) {
    const patch: { secret: string; label?: string } = { secret: cookie };
    if (opts.label?.trim()) patch.label = opts.label.trim();
    view = await backend.updateConnection(target.id, patch);
  } else {
    const authMode = provider.methods.includes("cookie") ? "cookie" : provider.methods[0];
    view = await backend.addConnection({
      providerId: provider.id,
      authMode,
      label: opts.label?.trim() || provider.name,
      secret: cookie,
      meta: {},
    });
  }
  const saved = (target ? view.connections.find((c) => c.id === target!.id) : view.connections[view.connections.length - 1]);
  return { status: "success", view, connectionId: saved?.id, label: saved?.label };
}

function openWebLoginWindow(providerId: string, opts: { connectionId?: string; label?: string } = {}): Promise<WebLoginResult> {
  const provider = getProvider(providerId);
  const spec = provider?.webLogin;
  if (!provider || !spec) return Promise.reject(new Error("该服务商暂不支持内置浏览器登录。"));
  const domains = spec.domains.map((d) => d.toLowerCase());
  const ses = session.fromPartition(LOGIN_PARTITION);
  const loginWin = new BrowserWindow({
    width: 1120,
    height: 820,
    minWidth: 720,
    minHeight: 520,
    show: true,
    autoHideMenuBar: true,
    backgroundColor: "#FFFFFF",
    title: "登录 " + provider.name + " · 登录完成后关闭此窗口即可",
    webPreferences: {
      session: ses,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webSecurity: true,
    },
  });
  const ua = loginWin.webContents.getUserAgent().replace(/\sElectron\/[\d.]+/gi, "").replace(/\sTokenLens\/[\d.]+/gi, "");
  try { loginWin.webContents.setUserAgent(ua); } catch { /* ignore */ }
  const allowHttp = (url: string) => /^https?:\/\//i.test(url);
  loginWin.webContents.setWindowOpenHandler(({ url }) => {
    if (allowHttp(url)) {
      const child = new BrowserWindow({
        width: 640,
        height: 780,
        show: true,
        autoHideMenuBar: true,
        title: provider.name + " · 登录",
        webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
      });
      try { child.webContents.setUserAgent(ua); } catch { /* ignore */ }
      child.webContents.setWindowOpenHandler(({ url: u }) => {
        if (allowHttp(u)) { void child.loadURL(u); } else if (/^https?:\/\//i.test(u)) void shell.openExternal(u);
        return { action: "deny" };
      });
      child.webContents.on("will-navigate", (e, u) => { if (!allowHttp(u)) e.preventDefault(); });
      void child.loadURL(url);
    }
    return { action: "deny" };
  });
  loginWin.webContents.on("will-navigate", (e, url) => { if (!allowHttp(url)) e.preventDefault(); });

  return new Promise<WebLoginResult>((resolve, reject) => {
    let settled = false;
    let finishing = false;
    const finish = async () => {
      try {
        await ses.cookies.flushStore().catch(() => { /* ignore */ });
        const jar = await readLoginCookies(ses, domains);
        const problem = loginCookieProblem(provider.id, jar);
        if (problem) {
          finishing = false;
          try {
            await dialog.showMessageBox(loginWin, { type: "warning", title: "还没有检测到登录", message: "还没有检测到登录信息", detail: problem, buttons: ["继续登录"] });
          } catch { /* ignore */ }
          return;
        }
        const cookie = Object.entries(jar).map(([k, v]) => k + "=" + v).join("; ");
        const result = await saveWebLoginCredential(provider, cookie, opts);
        if (!settled) { settled = true; resolve(result); }
        if (!loginWin.isDestroyed()) loginWin.destroy();
      } catch (err: any) {
        if (!settled) { settled = true; reject(new Error(String(err?.message ?? err))); }
        if (!loginWin.isDestroyed()) loginWin.destroy();
      }
    };
    loginWin.on("close", (e) => {
      if (finishing) { e.preventDefault(); return; }
      finishing = true;
      e.preventDefault();
      void finish();
    });
    loginWin.on("closed", () => {
      if (!settled) { settled = true; resolve({ status: "cancelled" }); }
    });
    void loginWin.loadURL(spec.url).catch((err) => {
      if (!settled) { settled = true; reject(new Error("打开登录页面失败：" + String(err?.message ?? err))); }
      if (!loginWin.isDestroyed()) loginWin.destroy();
    });
  });
}

function registerIpc(): void {
  ipcMain.handle("tl:invoke", async (_event, method: string, args: unknown[]) => {
    const list = Array.isArray(args) ? args : [];
    if (method === "discover") {
      const view = await backend.load();
      return discoverAll(view);
    }
    if (method === "webLogin") {
      const providerId = String(list[0] ?? "");
      const opts = (list[1] && typeof list[1] === "object" ? list[1] : {}) as { connectionId?: string; label?: string };
      return openWebLoginWindow(providerId, opts);
    }
    if (method === "importDiscovered") {
      return importDiscovered((list[0] as DiscoveredCredential[]) ?? []);
    }
    if (!INVOKE_METHODS.has(method)) throw new Error("Unknown method: " + method);
    const fn = (backend as unknown as Record<string, (...a: unknown[]) => unknown>)[method];
    if (typeof fn !== "function") throw new Error("Unsupported method: " + method);
    return await fn.apply(backend, list);
  });

  ipcMain.on("tl:versionSync", (event) => { event.returnValue = app.getVersion(); });

  ipcMain.handle("tl:openExternal", async (_event, url: string) => {
    if (typeof url === "string" && /^https?:/i.test(url)) await shell.openExternal(url);
  });

  ipcMain.on("tl:openDashboard", () => showDashboard());
  ipcMain.on("tl:openWidget", () => {
    if (!widget || widget.isDestroyed()) widget = createWidget();
    widget.showInactive();
  });
  ipcMain.on("tl:hideWidget", () => { if (widget && !widget.isDestroyed()) widget.hide(); });
  ipcMain.on("tl:togglePin", (_e, pinned: boolean) => {
    if (widget && !widget.isDestroyed()) {
      try { widget.setAlwaysOnTop(Boolean(pinned), "floating"); } catch { /* ignore */ }
    }
  });
  ipcMain.on("tl:widgetHeight", (_e, height: number) => {
    if (!Number.isFinite(Number(height))) return;
    if (widgetHeightTimer) clearTimeout(widgetHeightTimer);
    widgetHeightTimer = setTimeout(() => applyWidgetHeight(Number(height)), 40);
  });
  ipcMain.on("tl:widgetCompact", (_e, compact: boolean) => {
    void backend.saveSettings({ widgetCompact: Boolean(compact) }).catch(() => { /* ignore */ });
  });
  ipcMain.on("tl:quit", () => quitAll());
  ipcMain.on("tl:minimize", () => { if (dashboard && !dashboard.isDestroyed()) dashboard.minimize(); });
  ipcMain.on("tl:refresh", () => { void backend.refresh().catch(() => { /* ignore */ }); });
}

/* ---------------- 启动 ---------------- */
async function initBackend(): Promise<void> {
  dataDir = app.getPath("userData");
  mkdirSync(dataDir, { recursive: true });
  osEncryption = (() => {
    try { return safeStorage.isEncryptionAvailable(); } catch { return false; }
  })();
  const file = join(dataDir, "vault.json");
  backend = createLocalBackend({ storage: makeFileStorage(file), key: "tokenlens.vault", execCli });
  backend.kind = "desktop";
  backend.discover = async () => discoverAll(await backend.load());
  backend.importDiscovered = importDiscovered;
  backend.info = {
    version: app.getVersion(),
    platform: process.platform,
    encryption: osEncryption ? "os" : "local",
  };
  const view = await backend.load();
  settingsRef = view.settings;
  backend.onUpdate?.((v) => handleView(v));
}

const overrideUserData = process.env.TOKENLENS_USER_DATA;
if (overrideUserData) {
  try {
    mkdirSync(overrideUserData, { recursive: true });
    app.setPath("userData", overrideUserData);
  } catch { /* ignore */ }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => showDashboard());
  app.on("window-all-closed", () => { /* 托盘常驻，不退出 */ });
  app.on("before-quit", () => { isQuitting = true; });
  app.on("will-quit", () => {
    if (refreshTimer) clearInterval(refreshTimer);
    if (radarTimer) clearInterval(radarTimer);
    globalShortcut.unregisterAll();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    await initBackend();
    registerIpc();
    createTray();
    dashboard = createDashboard();
    widget = createWidget();
    applyWindowSettings(settingsRef);
    if (settingsRef.radarEnabled) {
      void backend.refreshRadar?.().catch(() => { /* ignore */ });
    }
    try { globalShortcut.register("CommandOrControl+Shift+Space", () => toggleWidget()); } catch { /* ignore */ }
    try { globalShortcut.register("CommandOrControl+Shift+D", () => showDashboard()); } catch { /* ignore */ }
    // 首次启动若还没有完成引导，确保主窗口获得焦点
    app.on("activate", () => showDashboard());
  }).catch((err) => {
    console.error("TokenLens 启动失败：", err);
  });
}
