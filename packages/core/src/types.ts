export type Currency = "CNY" | "USD" | string;

export interface Money {
  amount: number;
  currency: Currency;
}

export type AuthMethod = "apikey" | "oauth" | "local" | "manual" | "cookie";

export interface ProviderField {
  key: string;
  label: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
  secret?: boolean;
  type?: "text" | "select";
  options?: { value: string; label: string }[];
  defaultValue?: string;
}

export interface PlanDefinition {
  id: string;
  name: string;
  price?: number;
  currency?: Currency;
  cycle?: "monthly" | "yearly";
  tagline?: string;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  nameEn: string;
  tagline: string;
  color: string;
  bg: string;
  icon: string;
  website: string;
  consoleUrl?: string;
  docsUrl?: string;
  methods: AuthMethod[];
  tags: string[];
  supports: ("balance" | "quota" | "spend" | "tokens")[];
  fields?: ProviderField[];
  secretLabel?: string;
  secretHelp?: string;
  plans?: PlanDefinition[];
  envVars?: string[];
  badge?: string;
  notes?: string;
  regionDefault?: string;
  /** v2: 区域（国内 / 海外 / 两者都有） */
  region?: "cn" | "global" | "both";
  /** v2: 排序权重，越小越靠前 */
  priority?: number;
  /** v2: 是否属于热门平台 */
  popular?: boolean;
  /** v2: 自动获取方式的一句话说明 */
  autoHint?: string;
  /** v2: 内置浏览器登录（自动读取 Cookie 等登录信息）的配置 */
  webLogin?: WebLoginSpec;
}

export interface WebLoginSpec {
  /** 打开的登录页面 */
  url: string;
  /** 登录窗口标题 */
  title?: string;
  /** 需要读取 Cookie 的域名（含子域名） */
  domains: string[];
  /** 给用户的一句提示 */
  note?: string;
}

export interface QuotaWindow {
  id: string;
  label: string;
  kind: "tokens" | "requests" | "credits" | "percent" | "time" | "mcp";
  usedPct: number;
  used?: number;
  limit?: number;
  remaining?: number;
  unit?: string;
  windowSeconds?: number;
  resetAt?: string;
  note?: string;
  unlimited?: boolean;
  /** v2: 窗口时长标签，例如「5 小时」「7 天」「每月」 */
  windowLabel?: string;
  /** v2: 窗口分类，便于筛选：短窗 / 周 / 月 / 加量包 / 其他 */
  category?: "short" | "weekly" | "monthly" | "addon" | "other";
  /** v2: 所属额度池（如 MiniMax 的 5h 池 / 7d 池） */
  pool?: string;
}

export interface ModelUsage {
  name: string;
  cost?: number;
  currency?: Currency;
  tokens?: number;
  requests?: number;
}

/** v2: 千问 Token Plan 近 7 天按天用量（来自控制台账单遥测接口） */
export interface TokenPlanDailyPoint {
  /** YYYY-MM-DD（控制台页面显示的日期标签） */
  date: string;
  total?: number;
  input?: number;
  output?: number;
  image?: number;
  cached?: number;
}

/** v3: 官网每日用量（DeepSeek 平台消费/Token、千问 Token Plan 遥测等） */
export interface UsageDayPoint {
  /** YYYY-MM-DD */
  date: string;
  cost?: number;
  currency?: Currency;
  tokens?: number;
  requests?: number;
}

/** v2: Token Plan 支持模型目录条目 */
export interface TokenPlanModel {
  id: string;
  name: string;
  provider?: string;
  capabilities?: string[];
  description?: string;
  badgeLabel?: string;
  badgeDescription?: string;
  isNew?: boolean;
  editions?: string[];
}

/** v2: Token Plan 加油包 / 加量包 */
export interface TokenPlanAddon {
  id?: string;
  name: string;
  status?: string;
  totalCredits?: number;
  usedCredits?: number;
  remainingCredits?: number;
  startAt?: string;
  expireAt?: string;
  note?: string;
}

/** v2: Token Plan 各档位配额上限（来自 quota-config） */
export interface TokenPlanQuotaConfig {
  specCode?: string;
  specName?: string;
  fiveHour?: number;
  monthly?: number;
  addonExtraBundle?: number;
  tiers?: { specCode: string; fiveHour?: number; monthly?: number }[];
}

/** v2: 千问 Token Plan 页面全部信息 */
export interface TokenPlanDetail {
  region?: string;
  edition?: string;
  instanceCode?: string;
  status?: string;
  statusCode?: string;
  specCode?: string;
  specName?: string;
  startAt?: string;
  endAt?: string;
  remainingDays?: number;
  autoRenew?: boolean;
  updatedAt?: string;
  remainingCredits?: number;
  usedCredits?: number;
  totalCredits?: number;
  remainingPct?: number;
  usedPct?: number;
  resetAt?: string;
  quotaConfig?: TokenPlanQuotaConfig;
  addons?: TokenPlanAddon[];
  addonTotal?: number;
  dailyUsage?: TokenPlanDailyPoint[];
  usageUnit?: string;
  models?: TokenPlanModel[];
  modelTotal?: number;
}

export interface PlanInfo {
  id?: string;
  name: string;
  price?: number;
  currency?: Currency;
  renewAt?: string;
  cycle?: "monthly" | "yearly";
  seats?: number;
  source: "api" | "manual";
  note?: string;
}

export interface SpendInfo {
  today?: number;
  month?: number;
  total?: number;
  currency: Currency;
  label?: string;
}

export interface UsageSnapshot {
  fetchedAt: string;
  status: "ok" | "partial";
  balance?: Money;
  balanceBreakdown?: { label: string; amount: number }[];
  spend?: SpendInfo;
  tokens?: { today?: number; month?: number; requests?: number };
  plan?: PlanInfo;
  quotas?: QuotaWindow[];
  models?: ModelUsage[];
  /** v2: 千问 Token Plan 页面全部信息（套餐状态、每日用量、支持模型、加油包等） */
  tokenPlan?: TokenPlanDetail;
  /** v3: 官网按天用量（花费节奏优先取这里，历史快照作兜底） */
  dailyUsage?: UsageDayPoint[];
  notes?: string[];
  sourceLabel: string;
  confidence: "live" | "estimated" | "manual";
  accountLabel?: string;
  dashboardUrl?: string;
}

export interface ManualPlanInput {
  planId?: string;
  name: string;
  price?: number;
  currency?: Currency;
  cycle?: "monthly" | "yearly";
  renewAt?: string;
  note?: string;
}

export interface ConnectionRecord {
  id: string;
  providerId: string;
  authMode: AuthMethod;
  label: string;
  secret?: string;
  meta: Record<string, string>;
  enabled: boolean;
  addedAt: string;
  lastSyncAt?: string;
  lastError?: string;
  snapshot?: UsageSnapshot;
  planOverride?: PlanInfo;
  manualPlan?: ManualPlanInput;
  /** v2: 账户级告警覆盖（未设置的字段沿用全局设置） */
  alert?: AccountAlertOverride;
}

/** 单个账户的告警覆盖；null 表示强制关闭该项，undefined 表示沿用全局 */
export interface AccountAlertOverride {
  lowBalance?: number | null;
  currency?: Currency;
  quotaWarnPct?: number | null;
  /** Token Plan 剩余百分比提醒阈值（0-100）；null 表示强制关闭，undefined 表示沿用全局 */
  tokenPlanPct?: number | null;
  resetBeforeMinutes?: number | null;
  muted?: boolean;
}

export type ConnectionView = Omit<ConnectionRecord, "secret"> & {
  hasSecret: boolean;
  secretHint?: string;
};

export interface HistoryPoint {
  id: string;
  connectionId: string;
  providerId: string;
  at: string;
  balance?: Money;
  todaySpend?: Money;
  monthSpend?: Money;
  quotaSig?: string;
}

export interface Settings {
  theme: "light" | "dark" | "system";
  currency: "CNY" | "USD";
  refreshMinutes: number;
  lowBalanceCny: number;
  /** Token Plan 剩余额度低于此百分比时提醒（0 表示关闭） */
  tokenPlanAlertPct: number;
  hideAmounts: boolean;
  fxUSDCNY: number;
  fxUpdatedAt?: string;
  autoLaunch: boolean;
  widgetOpacity: number;
  widgetAlwaysOnTop: boolean;
  widgetCompact: boolean;
  widgetProviderIds: string[];
  monthlyBudget: number;
  alertThresholdPct: number;
  tipsSeen: string[];
  onboarded: boolean;
  relayUrl?: string;
  desktopWallpaper?: string;
  /** v2: 峰谷时段显示 */
  showPeak: boolean;
  /** v2: 峰谷切换前提醒分钟数（0 关闭） */
  peakAlertLeadMinutes: number;
  /** v2: 峰谷计算时区，local 或 IANA 时区名 */
  peakTimeZone: string;
  /** v2: Tibo 重置雷达 */
  radarEnabled: boolean;
  radarIntervalMinutes: number;
  /** v2: 雷达事件通知 */
  radarAlerts: boolean;
  /** v2: 自动扫描本机提示 */
  autoScan: boolean;
  /** v3: 桌面浮窗 */
  notifications: { lowBalance: boolean; tokenPlan: boolean; quota80: boolean; reset: boolean; systemStatus: boolean; update: boolean };
  widgetEnabled: boolean;
  widgetDisplayMode: WidgetDisplayMode;
  widgetPosition?: WidgetPosition;
  widgetTheme: WidgetTheme;
  widgetAccent: WidgetAccent;
  widgetRadius: number;
  widgetFontScale: "sm" | "md" | "lg";
  widgetShowHero: boolean;
  widgetShowTokenPlan: boolean;
  widgetShowStatus: boolean;
  /** v3: 平台状态监控集合栏 */
  statusMonitorEnabled: boolean;
  statusIntervalMinutes: number;
  statusAlerts: boolean;
  /** v3: 选择要监测的平台状态源；未设置表示监测全部可用源 */
  statusSourceIds?: string[];
  /** v3: GitHub 更新检测 */
  updateCheckEnabled: boolean;
  updateCheckIntervalHours: number;
  /** v3: 手机版卡片以小组件样式展示 */
  mobileWidgetCards: boolean;
  /** v3: 卡片背景（全局默认 + 按服务商覆盖） */
  cardBackground: CardBackgroundConfig;
  cardBackgrounds?: Record<string, CardBackgroundConfig>;
  /** v0.3.3: 装B模式：仅改变本机展示数值，不改动真实账户数据 */
  showOffMode?: boolean;
  showOff?: ShowOffConfig;
}

export type CardBackgroundKind = "default" | "solid" | "gradient" | "animated" | "sand" | "image" | "blur";

/** v3: 卡片背景自定义（纯色 / 渐变 / 动态渐变 / 流沙渐变 / 图片） */
export interface CardBackgroundConfig {
  kind: CardBackgroundKind;
  from?: string;
  via?: string;
  to?: string;
  colors?: string[];
  angle?: number;
  /** 动画速度倍率（秒） */
  speed?: number;
  /** 流沙颗粒强度 0-1 */
  grain?: number;
  imageUrl?: string;
  /** 背景不透明度 0-1 */
  opacity?: number;
  /** 文字颜色；auto 按背景明暗自动选择 */
  text?: "auto" | "light" | "dark";
}

/** 单个账户的装B模式展示覆盖（均不影响真实余额与同步结果） */
export interface ShowOffAccountOverride {
  /** 显示余额数值 */
  balanceAmount?: number;
  balanceCurrency?: Currency;
  /** 套餐 / Token Plan 名称 */
  planName?: string;
  /** Token Plan 剩余百分比 0-100；填写后会为该账户展示 Token Plan 卡片 */
  tokenPlanPct?: number;
  tokenPlanRemainingCredits?: number;
  tokenPlanTotalCredits?: number;
  /** 额度窗口剩余百分比 0-100，作用于已有额度窗口（没有时创建一个「自定义额度」） */
  quotaRemainingPct?: number;
}

export interface ShowOffConfig {
  accounts: Record<string, ShowOffAccountOverride>;
}

export interface PluginCardBackground {
  id: string;
  name: string;
  description?: string;
  config: CardBackgroundConfig;
}

export type PluginStatusSourceKind = "statuspage" | "flashduty" | "custom";

export interface PluginStatusSource {
  id: string;
  name: string;
  providerId?: string;
  url: string;
  kind: PluginStatusSourceKind;
  description?: string;
}

export interface PluginProviderContribution {
  definition: ProviderDefinition;
  /** 返回该账户的用量快照；host 负责传入 secret/meta/fetch */
  refresh?: (input: {
    secret?: string;
    meta: Record<string, string>;
    fetchImpl?: typeof fetch;
    now: Date;
    connection: ConnectionRecord;
  }) => Promise<UsageSnapshot>;
}

export interface PluginSummary {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  homepage?: string;
  source: "builtin" | "folder" | "imported";
  enabled: boolean;
  cardBackgrounds: PluginCardBackground[];
  statusSources: PluginStatusSource[];
  providers: ProviderDefinition[];
  error?: string;
}

/** v3: 宿主加载完成的插件（后端运行时使用） */
export interface LoadedPlugin {
  manifest: PluginManifest;
  source: "builtin" | "folder" | "imported";
  enabled: boolean;
  cardBackgrounds: PluginCardBackground[];
  statusSources: PluginStatusSource[];
  providers: PluginProviderContribution[];
  error?: string;
}

/** v3: 插件 manifest（插件目录下的 plugin.json） */
export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  homepage?: string;
  /** 入口 JS（ESM，默认 main.js）；可选，纯声明插件可省略 */
  main?: string;
  /** 声明式卡片背景 */
  cardBackgrounds?: PluginCardBackground[];
  /** 声明式状态源 */
  statusSources?: PluginStatusSource[];
}

export type WidgetDisplayMode = "floating" | "taskbar";
export type WidgetTheme = "light" | "dark" | "glass" | "brand";
export type WidgetAccent = "lime" | "orange" | "blue" | "violet" | "ink";

export interface WidgetPosition {
  /** Electron display.id；为空表示主屏 */
  displayId?: string;
  x: number;
  y: number;
  /** 保存时的显示器工作区，显示器变化时用于校验/兜底 */
  workArea?: { x: number; y: number; width: number; height: number };
}

export type ServiceStatusLevel = "operational" | "degraded" | "outage" | "maintenance" | "unknown";

export interface ServiceStatus {
  id: string;
  name: string;
  /** 关联的服务商 id（可选） */
  providerId?: string;
  level: ServiceStatusLevel;
  description: string;
  updatedAt?: string;
  url: string;
  /** 当前活跃事件标题 */
  incident?: string;
  /** 最近一条已结束/进行中的事件（用于展开详情） */
  recentIncident?: ServiceRecentIncident;
}

export interface ServiceRecentIncident {
  title: string;
  status: string;
  description?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface StatusReport {
  fetchedAt: string;
  services: ServiceStatus[];
}

export interface UpdateAsset {
  name: string;
  url: string;
  size?: number;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion?: string;
  hasUpdate: boolean;
  releaseUrl?: string;
  publishedAt?: string;
  notes?: string;
  assets?: UpdateAsset[];
  checkedAt: string;
  error?: string;
}

/** v2: 单个重置事件（Codex 全球重置 / 赠送 credits 到账） */
export interface ResetEvent {
  kind: "global" | "banked";
  at: number;
  announced?: boolean;
}

export interface RadarAnnouncement {
  kind: "global" | "banked" | "unknown";
  at: number;
  deadline: number;
  score: number | null;
  strong: boolean;
}

/** v2: Tibo / Codex 重置雷达数据（来自 codex-reset.com 公开接口） */
export interface RadarData {
  fetchedAt: string;
  source: string;
  updatedAt?: number;
  expiresAt?: number;
  probability?: { p24: number; p48: number; combined: boolean };
  global?: { p24: number; p48: number };
  announcement?: RadarAnnouncement | null;
  events: ResetEvent[];
  feedCheckedAt?: number;
  error?: string;
  xUrl?: string;
}

export interface AppData {
  version: number;
  connections: ConnectionRecord[];
  history: HistoryPoint[];
  settings: Settings;
  demo?: boolean;
  radar?: RadarData;
  statuses?: StatusReport;
}

export interface AppDataView {
  version: number;
  connections: ConnectionView[];
  history: HistoryPoint[];
  settings: Settings;
  demo?: boolean;
  encryption?: "os" | "local" | "none";
  radar?: RadarData;
  statuses?: StatusReport;
  update?: UpdateInfo;
  plugins?: PluginSummary[];
  /** 插件动态注册的服务商定义（前端收到后注册到本地注册表） */
  providers?: ProviderDefinition[];
}

export interface ConnectionInput {
  providerId: string;
  authMode: AuthMethod;
  label?: string;
  secret?: string;
  meta?: Record<string, string>;
  manualPlan?: ManualPlanInput;
}

export interface ConnectionPatch {
  label?: string;
  meta?: Record<string, string>;
  secret?: string;
  planOverride?: PlanInfo | null;
  enabled?: boolean;
  manualPlan?: ManualPlanInput;
  alert?: AccountAlertOverride | null;
}

export interface DiscoveredCredential {
  id: string;
  providerId: string;
  source: string;
  sourcePath?: string;
  label: string;
  secret: string;
  meta: Record<string, string>;
  masked: string;
  imported?: boolean;
}

export interface DeviceFlowStart {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete?: string;
  expiresIn: number;
  interval: number;
}

export type DeviceFlowPoll =
  | { status: "pending"; interval?: number }
  | { status: "slow_down"; interval: number }
  | { status: "success"; accessToken: string; scope?: string }
  | { status: "error"; code: string; message: string };

export interface DeviceFlowPollResult {
  status: "pending" | "slow_down" | "success" | "error";
  interval?: number;
  accessToken?: string;
  scope?: string;
  code?: string;
  message?: string;
}

export interface WebLoginResult {
  status: "success" | "cancelled";
  view?: AppDataView;
  connectionId?: string;
  label?: string;
}

export interface Backend {
  kind: "local" | "desktop";
  load(): Promise<AppDataView>;
  addConnection(input: ConnectionInput): Promise<AppDataView>;
  updateConnection(id: string, patch: ConnectionPatch): Promise<AppDataView>;
  removeConnection(id: string): Promise<AppDataView>;
  refresh(ids?: string[]): Promise<AppDataView>;
  saveSettings(patch: Partial<Settings>): Promise<AppDataView>;
  importDemo(): Promise<AppDataView>;
  clearAll(): Promise<AppDataView>;
  discover?(): Promise<DiscoveredCredential[]>;
  importDiscovered?(items: DiscoveredCredential[]): Promise<AppDataView>;
  exportVault?(includeSecrets: boolean): Promise<string>;
  importVault?(json: string): Promise<AppDataView>;
  copilotStart?(enterpriseHost?: string): Promise<DeviceFlowStart>;
  copilotPoll?(deviceCode: string, interval: number): Promise<DeviceFlowPollResult>;
  refreshFx?(): Promise<AppDataView>;
  /** v2: 刷新 Tibo / Codex 重置雷达 */
  refreshRadar?(): Promise<AppDataView>;
  /** v3: 刷新各平台服务状态 */
  refreshStatuses?(): Promise<AppDataView>;
  /** v3: 检测 GitHub 更新 */
  checkUpdate?(force?: boolean): Promise<UpdateInfo>;
  /** v2: 在应用内浏览器登录并自动读取登录信息（桌面端 / Android 原生） */
  webLogin?(providerId: string, opts?: { connectionId?: string; label?: string }): Promise<WebLoginResult>;
  onUpdate?(cb: (data: AppDataView) => void): () => void;
  windowControls?: {
    openDashboard(): void;
    hideWidget(): void;
    togglePin(pinned: boolean): void;
    refresh(): void;
    setWidgetHeight?(height: number): void;
    /** v3: 显示/隐藏浮窗（会同步保存设置） */
    showWidget?(): void;
    setWidgetEnabled?(enabled: boolean): void;
    setWidgetDisplayMode?(mode: WidgetDisplayMode): void;
    resetWidgetPosition?(): void;
    quit?(): void;
    minimize?(): void;
  };
  info?: { version: string; platform: string; encryption: string };
}

export interface DisplayRates {
  fxUSDCNY: number;
}

export interface DailyPoint {
  date: string;
  spendCny: number;
  spendSubCny: number;
  balanceCny: number;
  apiSpendCny: number;
  byProvider: Record<string, number>;
  /** 不含订阅月费的按量消费（按服务商） */
  apiByProvider?: Record<string, number>;
  /** v3: 官网每日 tokens 合计 */
  tokens?: number;
  tokenByProvider?: Record<string, number>;
  /** 官网每日请求次数 */
  requests?: number;
  requestByProvider?: Record<string, number>;
  /** 当天是否包含官网官方消费数据 */
  official?: boolean;
}

export interface Insight {
  id: string;
  tone: "danger" | "warning" | "good" | "info";
  icon: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionTarget?: string;
}

export interface HealthBreakdown {
  score: number;
  quotaScore: number;
  balanceScore: number;
  runwayScore: number;
  label: string;
}
