import type { Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  currency: "CNY",
  refreshMinutes: 15,
  lowBalanceCny: 50,
  hideAmounts: false,
  fxUSDCNY: 7.2,
  notifications: { lowBalance: true, quota80: true, reset: true },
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
};

export function defaultSettings(): Settings {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings;
}

export function normalizeSettings(input: Partial<Settings> | undefined, base?: Settings): Settings {
  const def = base ?? defaultSettings();
  const src = input ?? {};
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
  };
}

function clampNum(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
