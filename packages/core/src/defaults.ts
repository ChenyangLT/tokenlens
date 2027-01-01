import type { CardBackgroundConfig, CardBackgroundKind, Settings, ShowOffConfig, WidgetAccent, WidgetDisplayMode, WidgetTheme } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  currency: "CNY",
  refreshMinutes: 15,
  lowBalanceCny: 50,
  tokenPlanAlertPct: 20,
  hideAmounts: false,
  fxUSDCNY: 7.2,
  notifications: { lowBalance: true, tokenPlan: true, quota80: true, reset: true, systemStatus: true, update: true },
  autoLaunch: false,
  widgetOpacity: 0.96,
  widgetAlwaysOnTop: true,
  widgetCompact: false,
  widgetProviderIds: [],
  monthlyBudget: 0,
  alertThresholdPct: 80,
  tipsSeen: [],
  onboarded: false,
  showPeak: true,
  peakAlertLeadMinutes: 2,
  peakTimeZone: "local",
  radarEnabled: true,
  radarIntervalMinutes: 15,
  radarAlerts: true,
  autoScan: true,
  widgetEnabled: true,
  widgetDisplayMode: "floating",
  widgetTheme: "light",
  widgetAccent: "lime",
  widgetRadius: 18,
  widgetFontScale: "md",
  widgetShowHero: true,
  widgetShowTokenPlan: true,
  widgetShowStatus: true,
  statusMonitorEnabled: true,
  statusIntervalMinutes: 15,
  statusAlerts: true,
  updateCheckEnabled: true,
  updateCheckIntervalHours: 12,
  mobileWidgetCards: true,
  cardBackground: { kind: "default" },
  cardBackgrounds: {},
  innerCardBackground: { kind: "default" },
  innerCardBackgrounds: {},
  showOffMode: false,
  showOff: { accounts: {} },
};

export function defaultSettings(): Settings {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings;
}

export function normalizeSettings(input: Partial<Settings> | undefined, base?: Settings): Settings {
  const def = base ?? defaultSettings();
  const src = input ?? {};
  const bg = normalizeCardBackground(src.cardBackground ?? def.cardBackground);
  const cardBackgrounds: Record<string, CardBackgroundConfig> = {};
  for (const [key, value] of Object.entries(src.cardBackgrounds ?? def.cardBackgrounds ?? {})) {
    if (value) cardBackgrounds[key] = normalizeCardBackground(value);
  }
  const innerBg = normalizeCardBackground(src.innerCardBackground ?? def.innerCardBackground);
  const innerCardBackgrounds: Record<string, CardBackgroundConfig> = {};
  for (const [key, value] of Object.entries(src.innerCardBackgrounds ?? def.innerCardBackgrounds ?? {})) {
    if (value) innerCardBackgrounds[key] = normalizeCardBackground(value);
  }
  const showOff = normalizeShowOff(src.showOff ?? def.showOff);
  return {
    ...def,
    ...src,
    notifications: { ...def.notifications, ...(src.notifications ?? {}) },
    widgetProviderIds: Array.isArray(src.widgetProviderIds) ? src.widgetProviderIds : def.widgetProviderIds,
    tipsSeen: Array.isArray(src.tipsSeen) ? src.tipsSeen : def.tipsSeen,
    theme: src.theme === "dark" || src.theme === "system" || src.theme === "light" ? src.theme : def.theme,
    currency: src.currency === "USD" ? "USD" : "CNY",
    peakAlertLeadMinutes: clampNum(src.peakAlertLeadMinutes ?? def.peakAlertLeadMinutes, 0, 30, 2),
    radarIntervalMinutes: clampNum(src.radarIntervalMinutes ?? def.radarIntervalMinutes, 5, 240, 15),
    peakTimeZone: typeof src.peakTimeZone === "string" && src.peakTimeZone ? src.peakTimeZone : def.peakTimeZone,
    widgetEnabled: src.widgetEnabled ?? def.widgetEnabled,
    widgetDisplayMode: isWidgetDisplayMode(src.widgetDisplayMode) ? src.widgetDisplayMode : def.widgetDisplayMode,
    widgetPosition: normalizeWidgetPosition(src.widgetPosition ?? def.widgetPosition),
    widgetTheme: isWidgetTheme(src.widgetTheme) ? src.widgetTheme : def.widgetTheme,
    widgetAccent: isWidgetAccent(src.widgetAccent) ? src.widgetAccent : def.widgetAccent,
    widgetRadius: clampNum(src.widgetRadius ?? def.widgetRadius, 4, 32, 18),
    widgetFontScale: src.widgetFontScale === "sm" || src.widgetFontScale === "lg" ? src.widgetFontScale : (src.widgetFontScale === "md" ? "md" : def.widgetFontScale),
    widgetOpacity: Math.min(1, Math.max(0.35, Number(src.widgetOpacity ?? def.widgetOpacity) || def.widgetOpacity)),
    widgetShowHero: src.widgetShowHero ?? def.widgetShowHero,
    widgetShowTokenPlan: src.widgetShowTokenPlan ?? def.widgetShowTokenPlan,
    widgetShowStatus: src.widgetShowStatus ?? def.widgetShowStatus,
    statusMonitorEnabled: src.statusMonitorEnabled ?? def.statusMonitorEnabled,
    statusIntervalMinutes: clampNum(src.statusIntervalMinutes ?? def.statusIntervalMinutes, 5, 240, 15),
    statusAlerts: src.statusAlerts ?? def.statusAlerts,
    statusSourceIds: Array.isArray(src.statusSourceIds)
      ? src.statusSourceIds.filter((x: unknown): x is string => typeof x === "string")
      : src.statusSourceIds === undefined ? def.statusSourceIds : undefined,
    updateCheckEnabled: src.updateCheckEnabled ?? def.updateCheckEnabled,
    updateCheckIntervalHours: clampNum(src.updateCheckIntervalHours ?? def.updateCheckIntervalHours, 1, 168, 12),
    mobileWidgetCards: src.mobileWidgetCards ?? def.mobileWidgetCards,
    cardBackground: bg,
    cardBackgrounds,
    innerCardBackground: innerBg,
    innerCardBackgrounds,
    showOffMode: src.showOffMode ?? def.showOffMode ?? false,
    showOff,
  };
}

export function normalizeShowOff(input: Partial<ShowOffConfig> | undefined): ShowOffConfig {
  const accounts: ShowOffConfig["accounts"] = {};
  for (const [key, raw] of Object.entries(input?.accounts ?? {})) {
    if (!raw || typeof raw !== "object") continue;
    const item: ShowOffConfig["accounts"][string] = {};
    if (typeof raw.balanceAmount === "number" && Number.isFinite(raw.balanceAmount)) item.balanceAmount = raw.balanceAmount;
    if (raw.balanceCurrency === "CNY" || raw.balanceCurrency === "USD") item.balanceCurrency = raw.balanceCurrency;
    if (typeof raw.planName === "string" && raw.planName.trim()) item.planName = raw.planName.trim().slice(0, 60);
    if (typeof raw.tokenPlanPct === "number" && Number.isFinite(raw.tokenPlanPct)) item.tokenPlanPct = clampNum(raw.tokenPlanPct, 0, 100, 0);
    if (typeof raw.tokenPlanRemainingCredits === "number" && Number.isFinite(raw.tokenPlanRemainingCredits)) item.tokenPlanRemainingCredits = Math.max(0, raw.tokenPlanRemainingCredits);
    if (typeof raw.tokenPlanTotalCredits === "number" && Number.isFinite(raw.tokenPlanTotalCredits)) item.tokenPlanTotalCredits = Math.max(0, raw.tokenPlanTotalCredits);
    if (typeof raw.quotaRemainingPct === "number" && Number.isFinite(raw.quotaRemainingPct)) item.quotaRemainingPct = clampNum(raw.quotaRemainingPct, 0, 100, 0);
    if (Object.keys(item).length) accounts[key] = item;
  }
  return { accounts };
}

const CARD_BG_KINDS: CardBackgroundKind[] = ["default", "solid", "gradient", "animated", "sand", "image", "blur"];

export function normalizeCardBackground(input: Partial<CardBackgroundConfig> | undefined): CardBackgroundConfig {
  const src = input ?? {};
  const kind = CARD_BG_KINDS.includes(src.kind as CardBackgroundKind) ? (src.kind as CardBackgroundKind) : "default";
  const colors = Array.isArray(src.colors) ? src.colors.filter((c) => typeof c === "string" && isColor(c)).slice(0, 6) : undefined;
  return {
    kind,
    from: isColor(src.from) ? src.from : kind === "default" ? undefined : "#E9E2CF",
    via: isColor(src.via) ? src.via : undefined,
    to: isColor(src.to) ? src.to : kind === "default" ? undefined : "#C7F24E",
    colors: colors && colors.length ? colors : undefined,
    angle: clampNum(src.angle ?? 135, 0, 360, 135),
    speed: Math.min(60, Math.max(2, Number(src.speed ?? 12) || 12)),
    grain: Math.min(1, Math.max(0, Number(src.grain ?? 0.35) || 0)),
    imageUrl: typeof src.imageUrl === "string" && /^(https?:|data:image\/)/.test(src.imageUrl) ? src.imageUrl : undefined,
    opacity: Number.isFinite(Number(src.opacity)) ? Math.min(1, Math.max(0, Number(src.opacity))) : 1,
    text: src.text === "light" || src.text === "dark" ? src.text : "auto",
  };
}

function isColor(v: unknown): v is string {
  return typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v);
}

function isWidgetDisplayMode(v: unknown): v is WidgetDisplayMode {
  return v === "floating" || v === "taskbar";
}
function isWidgetTheme(v: unknown): v is WidgetTheme {
  return v === "light" || v === "dark" || v === "glass" || v === "brand";
}
function isWidgetAccent(v: unknown): v is WidgetAccent {
  return v === "lime" || v === "orange" || v === "blue" || v === "violet" || v === "ink";
}
function normalizeWidgetPosition(src: Settings["widgetPosition"] | undefined): Settings["widgetPosition"] | undefined {
  if (!src || !Number.isFinite(src.x) || !Number.isFinite(src.y)) return undefined;
  return {
    displayId: typeof src.displayId === "string" ? src.displayId : undefined,
    x: Math.round(src.x),
    y: Math.round(src.y),
    workArea: src.workArea && Number.isFinite(src.workArea.width) && Number.isFinite(src.workArea.height)
      ? { x: Math.round(src.workArea.x), y: Math.round(src.workArea.y), width: Math.round(src.workArea.width), height: Math.round(src.workArea.height) }
      : undefined,
  };
}

function clampNum(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
