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
  hideAmounts: boolean;
  fxUSDCNY: number;
  fxUpdatedAt?: string;
  notifications: { lowBalance: boolean; quota80: boolean; reset: boolean };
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
}

export interface AppDataView {
  version: number;
  connections: ConnectionView[];
  history: HistoryPoint[];
  settings: Settings;
  demo?: boolean;
  encryption?: "os" | "local" | "none";
  radar?: RadarData;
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
  /** v2: 在应用内浏览器登录并自动读取登录信息（桌面端 / Android 原生） */
  webLogin?(providerId: string, opts?: { connectionId?: string; label?: string }): Promise<WebLoginResult>;
  onUpdate?(cb: (data: AppDataView) => void): () => void;
  windowControls?: {
    openDashboard(): void;
    hideWidget(): void;
    togglePin(pinned: boolean): void;
    refresh(): void;
    setWidgetHeight?(height: number): void;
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
