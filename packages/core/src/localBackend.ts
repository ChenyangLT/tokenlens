import type {
  AccountAlertOverride,
  AppData,
  AppDataView,
  Backend,
  ConnectionInput,
  ConnectionPatch,
  ConnectionRecord,
  ConnectionView,
  DeviceFlowPollResult,
  DeviceFlowStart,
  DiscoveredCredential,
  HistoryPoint,
  LoadedPlugin,
  Settings,
  UpdateInfo,
  UsageDayPoint,
} from "./types";
import { refreshConnection, startGitHubDeviceFlow, pollGitHubDeviceFlow } from "./providers/adapters";
import type { CliRunner } from "./providers/adapters";
import { getProvider, registerProviderDefinitions } from "./providers/definitions";
import { defaultSettings, normalizeSettings } from "./defaults";
import { buildDemoData } from "./demo";
import { maskedSecret, uid } from "./format";
import { fetchRadar } from "./radar";
import { checkForUpdate } from "./updates";
import { findPluginProvider, loadedToSummary, refreshStatusesWithPlugins } from "./plugins";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LocalBackendOptions {
  storage?: StorageLike;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  key?: string;
  /** Optional local CLI runner (desktop host); lets qwen / bl CLI adapters work. */
  execCli?: CliRunner;
  /** v3: host-loaded plugins (desktop) */
  plugins?: LoadedPlugin[];
  /** v3: current app version used for update check */
  version?: string;
}

const STORAGE_KEY = "tokenlens.v1";

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

function emptyData(): AppData {
  return { version: 1, connections: [], history: [], settings: defaultSettings(), demo: false };
}

function toView(record: ConnectionRecord): ConnectionView {
  const { secret, ...rest } = record;
  return { ...rest, hasSecret: Boolean(secret), secretHint: secret ? maskedSecret(secret) : undefined };
}

export function makeView(data: AppData, encryption: "os" | "local" | "none" = "local", plugins?: LoadedPlugin[], update?: UpdateInfo): AppDataView {
  return {
    version: data.version,
    connections: data.connections.map(toView),
    history: data.history,
    settings: data.settings,
    demo: data.demo,
    encryption,
    radar: data.radar,
    statuses: data.statuses,
    update,
    plugins: plugins?.map(loadedToSummary),
    providers: plugins?.filter((p) => p.enabled && !p.error).flatMap((p) => p.providers.map((x) => x.definition)),
  };
}

function quotaSig(record: ConnectionRecord): string | undefined {
  const quotas = record.snapshot?.quotas;
  if (!quotas?.length) return undefined;
  return quotas.map((q) => `${q.id}:${Math.round(q.usedPct)}`).join("|");
}

function recordHistory(data: AppData, record: ConnectionRecord, at: string): void {
  const snap = record.snapshot;
  if (!snap) return;
  if (!snap.balance && !snap.spend && !snap.quotas?.length) return;
  const point: HistoryPoint = {
    id: uid("h"),
    connectionId: record.id,
    providerId: record.providerId,
    at,
    balance: snap.balance ? { ...snap.balance } : undefined,
    todaySpend: snap.spend?.today !== undefined ? { amount: snap.spend.today, currency: snap.spend.currency } : undefined,
    monthSpend: snap.spend?.month !== undefined ? { amount: snap.spend.month, currency: snap.spend.currency } : undefined,
    quotaSig: quotaSig(record),
  };
  data.history.push(point);
  if (data.history.length > 4000) data.history.splice(0, data.history.length - 4000);
}

/** Merge the freshly fetched official daily points into what this connection already accumulated locally. */
function mergeDailyUsage(prev: UsageDayPoint[] | undefined, next: UsageDayPoint[] | undefined, tokenPlanTotal: Map<string, number>): UsageDayPoint[] {
  const byDate = new Map<string, UsageDayPoint>();
  for (const p of prev ?? []) {
    if (p?.date) byDate.set(p.date, { ...p });
  }
  for (const p of next ?? []) {
    if (!p?.date) continue;
    const cur = byDate.get(p.date) ?? { date: p.date };
    if (p.cost !== undefined) cur.cost = p.cost;
    if (p.currency !== undefined) cur.currency = p.currency;
    if (p.tokens !== undefined) cur.tokens = p.tokens;
    if (p.requests !== undefined) cur.requests = p.requests;
    byDate.set(p.date, cur);
  }
  for (const [date, total] of tokenPlanTotal) {
    if (!date) continue;
    const cur = byDate.get(date) ?? { date };
    cur.tokens = total;
    byDate.set(date, cur);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-186);
}

export function createLocalBackend(opts: LocalBackendOptions = {}): Backend {
  const storage = opts.storage ?? (typeof localStorage !== "undefined" ? localStorage : memoryStorage());
  const fetchImpl = opts.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const now = opts.now ?? (() => new Date());
  const key = opts.key ?? STORAGE_KEY;
  const listeners = new Set<(data: AppDataView) => void>();
  const pendingHosts = new Map<string, string | undefined>();
  let updateInfo: UpdateInfo | undefined;
  let lastUpdateCheck = 0;
  registerProviderDefinitions((opts.plugins ?? []).filter((p) => p.enabled && !p.error).flatMap((p) => p.providers.map((x) => x.definition)));

  const read = (): AppData => {
    try {
      const raw = storage.getItem(key);
      if (!raw) return emptyData();
      const parsed = JSON.parse(raw) as AppData;
      const data: AppData = {
        version: 1,
        connections: Array.isArray(parsed.connections) ? parsed.connections : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        settings: normalizeSettings(parsed.settings),
        demo: Boolean(parsed.demo),
        radar: parsed.radar,
      };
      // Migrate plan overrides and stale fields on old records.
      data.connections = data.connections.map((c) => ({
        ...c,
        meta: c.meta ?? {},
        enabled: c.enabled !== false,
        addedAt: c.addedAt ?? now().toISOString(),
      }));
      return data;
    } catch {
      return emptyData();
    }
  };

  let data = read();
  const write = () => {
    storage.setItem(key, JSON.stringify(data));
  };
  const view = () => makeView(data, "local", opts.plugins, updateInfo);
  const emit = () => {
    const v = view();
    listeners.forEach((cb) => {
      try { cb(v); } catch { /* ignore listener errors */ }
    });
  };
  const commit = () => {
    write();
    emit();
  };

  const refreshRecords = async (targets: ConnectionRecord[]): Promise<void> => {
    if (data.demo) return; // demo vault keeps its synthetic snapshots stable
    await Promise.all(targets.map(async (record) => {
      const at = now().toISOString();
      try {
        const pluginProvider = findPluginProvider(opts.plugins, record.providerId);
        const snapshot = pluginProvider?.refresh
          ? await pluginProvider.refresh({ secret: record.secret, meta: record.meta ?? {}, fetchImpl, now: now(), connection: record })
          : await refreshConnection(record, { fetchImpl, now: now(), execCli: opts.execCli });
        const tpDaily = new Map<string, number>();
        for (const p of snapshot.tokenPlan?.dailyUsage ?? []) {
          if (p?.date && p.total !== undefined) tpDaily.set(p.date, p.total);
        }
        const previousDaily = record.snapshot?.dailyUsage;
        const mergedDaily = mergeDailyUsage(previousDaily, snapshot.dailyUsage, tpDaily);
        record.snapshot = mergedDaily.length ? { ...snapshot, dailyUsage: mergedDaily } : snapshot;
        record.lastSyncAt = at;
        delete record.lastError;
        recordHistory(data, record, at);
      } catch (err: any) {
        record.lastError = err?.message ?? String(err);
      }
    }));
  };

  const api: Backend = {
    kind: "local",
    async load() {
      data = read();
      return view();
    },
    async addConnection(input: ConnectionInput) {
      const provider = getProvider(input.providerId);
      const meta: Record<string, string> = {};
      for (const field of provider.fields ?? []) {
        if (field.defaultValue !== undefined) meta[field.key] = field.defaultValue;
      }
      Object.assign(meta, input.meta ?? {});
      const authMode = input.authMode ?? provider.methods[0];
      const same = data.connections.filter((c) => c.providerId === provider.id).length;
      const record: ConnectionRecord = {
        id: uid("c"),
        providerId: provider.id,
        authMode,
        label: input.label?.trim() || (same ? `${provider.name} ${same + 1}` : provider.name),
        secret: input.secret?.trim() || undefined,
        meta,
        enabled: true,
        addedAt: now().toISOString(),
        manualPlan: input.manualPlan,
      };
      data.connections.push(record);
      data.demo = false;
      await refreshRecords([record]);
      commit();
      return view();
    },
    async updateConnection(id: string, patch: ConnectionPatch) {
      const record = data.connections.find((c) => c.id === id);
      if (!record) throw new Error("找不到这条连接。");
      const before = JSON.stringify({ meta: record.meta, secret: record.secret, manualPlan: record.manualPlan, authMode: record.authMode });
      if (patch.label !== undefined) record.label = patch.label.trim() || record.label;
      if (patch.meta !== undefined) record.meta = { ...record.meta, ...patch.meta };
      if (patch.secret !== undefined && patch.secret !== "") record.secret = patch.secret.trim();
      if (patch.planOverride === null) delete record.planOverride;
      else if (patch.planOverride !== undefined) record.planOverride = patch.planOverride;
      if (patch.manualPlan !== undefined) record.manualPlan = patch.manualPlan;
      if (patch.enabled !== undefined) record.enabled = patch.enabled;
      if (patch.alert === null) delete record.alert;
      else if (patch.alert !== undefined) {
        const next: AccountAlertOverride = { ...(record.alert ?? {}) };
        for (const [k, v] of Object.entries(patch.alert)) {
          if (v === undefined) continue;
          (next as any)[k] = v;
        }
        record.alert = next;
      }
      const after = JSON.stringify({ meta: record.meta, secret: record.secret, manualPlan: record.manualPlan, authMode: record.authMode });
      const needsRefresh = before !== after || patch.enabled === true;
      if (needsRefresh && record.enabled) {
        if (record.authMode === "manual" && record.manualPlan) {
          await refreshRecords([record]);
        } else {
          await refreshRecords([record]);
        }
      }
      commit();
      return view();
    },
    async removeConnection(id: string) {
      data.connections = data.connections.filter((c) => c.id !== id);
      data.history = data.history.filter((h) => h.connectionId !== id);
      commit();
      return view();
    },
    async refresh(ids?: string[]) {
      const set = ids ? new Set(ids) : null;
      const targets = data.connections.filter((c) => c.enabled && (!set || set.has(c.id)));
      await refreshRecords(targets);
      commit();
      return view();
    },
    async refreshRadar() {
      if (!data.settings.radarEnabled) {
        delete data.radar;
        commit();
        return view();
      }
      const radar = await fetchRadar({ fetchImpl, now: now().getTime() });
      data.radar = radar;
      write();
      emit();
      return view();
    },
    async refreshStatuses() {
      const report = await refreshStatusesWithPlugins({ plugins: opts.plugins, fetchImpl, now: now(), enabled: data.settings.statusMonitorEnabled, sourceIds: data.settings.statusSourceIds });
      data.statuses = report;
      write();
      emit();
      return view();
    },
    async checkUpdate(force?: boolean) {
      const intervalMs = Math.max(1, data.settings.updateCheckIntervalHours) * 3600 * 1000;
      if (!force && updateInfo && now().getTime() - lastUpdateCheck < intervalMs) return updateInfo;
      const info = await checkForUpdate(opts.version ?? "0.3.0", { fetchImpl, now: now() });
      updateInfo = info;
      lastUpdateCheck = now().getTime();
      if (force) write();
      emit();
      return info;
    },
    async saveSettings(patch: Partial<Settings>) {
      data.settings = normalizeSettings(patch, data.settings);
      commit();
      return view();
    },
    async importDemo() {
      data = buildDemoData(now(), data.settings);
      commit();
      return view();
    },
    async clearAll() {
      data = emptyData();
      commit();
      return view();
    },
    async exportVault(includeSecrets: boolean) {
      const payload = {
        app: "tokenlens",
        version: 1,
        exportedAt: now().toISOString(),
        data: {
          version: 1,
          connections: data.connections.map((c) => (includeSecrets ? c : { ...c, secret: undefined })),
          history: data.history,
          settings: data.settings,
        },
      };
      return JSON.stringify(payload, null, 2);
    },
    async importVault(json: string) {
      let parsed: any;
      try { parsed = JSON.parse(json); } catch { throw new Error("备份文件不是有效的 JSON。"); }
      const src: AppData | undefined = parsed?.data ?? parsed;
      if (!src || !Array.isArray(src.connections)) throw new Error("备份文件格式不正确：缺少连接列表。");
      const existing = new Map(data.connections.map((c) => [c.id, c]));
      const connections: ConnectionRecord[] = src.connections
        .filter((c: any) => c && typeof c.id === "string" && typeof c.providerId === "string")
        .map((c: any) => {
          const old = existing.get(c.id);
          const secret = typeof c.secret === "string" && c.secret ? c.secret : old?.secret;
          return {
            id: c.id,
            providerId: c.providerId,
            authMode: c.authMode ?? "apikey",
            label: c.label ?? getProvider(c.providerId)?.name ?? c.providerId,
            secret,
            meta: c.meta ?? {},
            enabled: c.enabled !== false,
            addedAt: c.addedAt ?? now().toISOString(),
            lastSyncAt: c.lastSyncAt,
            lastError: c.lastError,
            snapshot: c.snapshot,
            planOverride: c.planOverride,
            manualPlan: c.manualPlan,
            alert: c.alert,
          } as ConnectionRecord;
        });
      data = {
        version: 1,
        connections,
        history: Array.isArray(src.history) ? src.history : [],
        settings: normalizeSettings(src.settings),
        demo: false,
      };
      commit();
      return view();
    },
    async refreshFx() {
      const prev = data.settings.fxUSDCNY;
      try {
        const res = await fetchImpl("https://api.frankfurter.app/latest?from=USD&to=CNY", { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error("fx http " + res.status);
        const json: any = await res.json();
        const rate = Number(json?.rates?.CNY);
        if (!Number.isFinite(rate) || rate <= 0) throw new Error("fx bad rate");
        data.settings.fxUSDCNY = Math.round(rate * 10000) / 10000;
      } catch {
        try {
          const res = await fetchImpl("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(10000) });
          if (!res.ok) throw new Error("fx http " + res.status);
          const json: any = await res.json();
          const rate = Number(json?.rates?.CNY);
          if (!Number.isFinite(rate) || rate <= 0) throw new Error("fx bad rate");
          data.settings.fxUSDCNY = Math.round(rate * 10000) / 10000;
        } catch {
          data.settings.fxUSDCNY = prev;
          throw new Error("汇率更新失败，请检查网络后重试。");
        }
      }
      data.settings.fxUpdatedAt = now().toISOString();
      commit();
      return view();
    },
    async copilotStart(enterpriseHost?: string): Promise<DeviceFlowStart> {
      const start = await startGitHubDeviceFlow(enterpriseHost, fetchImpl);
      pendingHosts.set(start.deviceCode, enterpriseHost);
      return start;
    },
    async copilotPoll(deviceCode: string, interval: number): Promise<DeviceFlowPollResult> {
      return pollGitHubDeviceFlow(deviceCode, interval, pendingHosts.get(deviceCode), fetchImpl);
    },
    onUpdate(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    info: {
      version: opts.version ?? "0.3.0",
      platform: typeof navigator !== "undefined" ? navigator.platform : "web",
      encryption: "local",
    },
  };
  return api;
}
