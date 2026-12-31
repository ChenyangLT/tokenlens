import type { ProviderDefinition } from "./types";

/**
 * v2: 高峰 / 谷时时段。
 * 规则用 UTC 分钟表示：offPeak 是谷时窗口（可跨午夜），其余时间视为高峰。
 * 支持按 UTC 星期限制、指定日期全天谷时（节假日），以及周末全天谷时。
 */
export interface PeakWindow {
  /** 谷时开始，UTC 当天分钟数（0–1440，可含小数，如 16.5h = 990） */
  start: number;
  /** 谷时结束，UTC 当天分钟数；<= start 表示跨越午夜 */
  end: number;
}

export interface PeakRule {
  id: string;
  name: string;
  providerId?: string;
  region?: "cn" | "global";
  /** 谷时窗口（UTC 分钟） */
  offPeak: PeakWindow[];
  /** 规则所用时区的 UTC 偏移分钟数（如北京时间 480）；缺省 0 = UTC。窗口/星期/节假日都按此时区计算 */
  utcOffsetMinutes?: number;
  /** 仅这些 UTC 星期（0=周日）生效；缺省每天 */
  weekdays?: number[];
  /** 周末（UTC 周六/周日）全天谷时 */
  weekendOffPeak?: boolean;
  /** 全天谷时的 UTC 日期（YYYY-MM-DD） */
  holidays?: string[];
  note?: string;
  source?: string;
}

export interface PeakStatus {
  ruleId: string;
  name: string;
  providerId?: string;
  region?: "cn" | "global";
  inPeak: boolean;
  /** 当前时段开始与结束时间（ms） */
  start: number;
  end: number;
  /** 距离下一切换的毫秒数 */
  msToChange: number;
  /** 当前时段已过进度 0–1 */
  progress: number;
  label: "高峰" | "谷时";
  nextLabel: "高峰" | "谷时";
  note?: string;
}

export interface PeakSwitch {
  ruleId: string;
  name: string;
  providerId?: string;
  at: number;
  toPeak: boolean;
  toLabel: "高峰" | "谷时";
}

const MIN = 60_000;
const DAY = 1440 * MIN;
const HOUR = 60 * MIN;

const offsetOf = (rule: PeakRule): number => (rule.utcOffsetMinutes ?? 0) * MIN;

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

const isWeekendOff = (rule: PeakRule, ms: number): boolean => {
  const day = new Date(ms + offsetOf(rule)).getUTCDay();
  return day === 0 || day === 6;
};

export function isOffPeakAt(rule: PeakRule, ms: number): boolean {
  const off = offsetOf(rule);
  const d = new Date(ms + off);
  const day = d.getUTCDay();
  const key = dayKey(ms + off);
  if (rule.holidays?.includes(key)) return true;
  if (rule.weekendOffPeak && isWeekendOff(rule, ms)) return true;
  if (rule.weekdays && rule.weekdays.length > 0 && !rule.weekdays.includes(day)) return false;
  const minute = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / MIN;
  return rule.offPeak.some((w) => {
    if (w.end <= w.start) return minute >= w.start || minute < w.end;
    return minute >= w.start && minute < w.end;
  });
}

/** 收集 [from, to] 区间内所有可能的状态边界（ms） */
function boundaries(rule: PeakRule, from: number, to: number): number[] {
  const set = new Set<number>();
  const off = offsetOf(rule);
  const localFrom = from + off;
  const localTo = to + off;
  const startDay = Math.floor(localFrom / DAY) * DAY;
  const endDay = Math.floor(localTo / DAY) * DAY;
  for (let localDay = startDay - DAY; localDay <= endDay + DAY; localDay += DAY) {
    // 当地时区午夜：星期/节假日/周末状态都在这里切换
    const day = localDay - off;
    if (day >= from - DAY && day <= to + DAY) set.add(day);
    for (const w of rule.offPeak) {
      const a = day + w.start * MIN;
      const b = day + (w.end <= w.start ? w.end + 1440 : w.end) * MIN;
      if (a >= from - DAY && a <= to + DAY) set.add(a);
      if (b >= from - DAY && b <= to + DAY) set.add(b);
    }
  }
  return [...set].sort((a, b) => a - b);
}

function labelPeak(rule: PeakRule, ms: number): "高峰" | "谷时" {
  return isOffPeakAt(rule, ms) ? "谷时" : "高峰";
}

export function evaluatePeak(rule: PeakRule, now: number | Date = Date.now()): PeakStatus | null {
  const t = typeof now === "number" ? now : now.getTime();
  if (!Number.isFinite(t)) return null;
  const pts = boundaries(rule, t - 16 * DAY, t + 16 * DAY);
  if (!pts.length) return null;
  // 有些边界（例如节假日中的午夜）不会真正翻转状态：向前/向后找第一个让状态变化的边界
  const off = isOffPeakAt(rule, t);
  const same = (ms: number) => isOffPeakAt(rule, ms) === off;
  let start: number | null = null;
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    if (p > t) continue;
    if (!same(p - 1)) { start = p; break; }
  }
  let end: number | null = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p <= t) continue;
    if (!same(p)) { end = p; break; }
  }
  if (start === null) start = pts[0];
  if (end === null) end = pts[pts.length - 1];
  if (end <= start) end = start + MIN;
  const inPeak = !off;
  return {
    ruleId: rule.id,
    name: rule.name,
    providerId: rule.providerId,
    region: rule.region,
    inPeak,
    start,
    end,
    msToChange: Math.max(0, end - t),
    progress: Math.min(1, Math.max(0, (t - start) / (end - start))),
    label: inPeak ? "高峰" : "谷时",
    nextLabel: inPeak ? "谷时" : "高峰",
    note: rule.note,
  };
}

/** 下一个切换点（当前区间结束时刻） */
export function nextPeakSwitch(rule: PeakRule, now: number | Date = Date.now()): PeakSwitch | null {
  const status = evaluatePeak(rule, now);
  if (!status) return null;
  return {
    ruleId: rule.id,
    name: rule.name,
    providerId: rule.providerId,
    at: status.end,
    toPeak: !status.inPeak,
    toLabel: status.inPeak ? "谷时" : "高峰",
  };
}

/** 距离下次切换在 withinMs 内的规则（用于峰谷提醒） */
export function peakSwitchesWithin(now: number, withinMs: number, rules: PeakRule[] = PEAK_RULES): PeakSwitch[] {
  return rules
    .map((r) => nextPeakSwitch(r, now))
    .filter((s): s is PeakSwitch => !!s && s.at - now <= withinMs && s.at > now);
}

/**
 * 内置峰谷规则（全部来自公开规则/参考实现，可能随厂商调整）。
 * - DeepSeek：北京时间周一至周五（不含中国法定节假日）09:00–12:00、14:00–18:00 为高峰，其余时段（含周末、节假日）谷时 5 折。
 * - Ollama Cloud：UTC 12:00–18:00 为谷时。
 */
function expandDates(ranges: Array<[string, string]>, singles: string[] = []): string[] {
  const out: string[] = [...singles];
  for (const [a, b] of ranges) {
    const start = Date.parse(a + "T00:00:00Z");
    const end = Date.parse(b + "T00:00:00Z");
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    for (let t = start; t <= end; t += DAY) out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** 中国法定节假日放假安排（国办发明电〔2025〕7号、〔2026〕10号，2026–2027） */
export const CN_PUBLIC_HOLIDAYS: string[] = expandDates([
  ["2026-01-01", "2026-01-03"],
  ["2026-02-15", "2026-02-23"],
  ["2026-04-04", "2026-04-06"],
  ["2026-05-01", "2026-05-05"],
  ["2026-06-19", "2026-06-21"],
  ["2026-09-25", "2026-09-27"],
  ["2026-10-01", "2026-10-07"],
  ["2027-01-01", "2027-01-03"],
  ["2027-02-05", "2027-02-13"],
  ["2027-04-03", "2027-04-05"],
  ["2027-05-01", "2027-05-05"],
  ["2027-10-01", "2027-10-07"],
], ["2027-06-09", "2027-09-15"]);

export const PEAK_RULES: PeakRule[] = [
  {
    id: "deepseek-offpeak",
    name: "DeepSeek 错峰计价",
    providerId: "deepseek",
    region: "cn",
    utcOffsetMinutes: 480,
    weekdays: [1, 2, 3, 4, 5],
    weekendOffPeak: true,
    // 北京时间工作日：09:00–12:00、14:00–18:00 为高峰，其余为谷时；周末与法定节假日全天谷时
    offPeak: [
      { start: 0, end: 9 * 60 },
      { start: 12 * 60, end: 14 * 60 },
      { start: 18 * 60, end: 24 * 60 },
    ],
    holidays: CN_PUBLIC_HOLIDAYS,
    note: "高峰：北京时间工作日 09:00–12:00、14:00–18:00；其余时段（含周末与法定节假日）谷时 5 折",
    source: "DeepSeek 官方价格文档（2026-12-31 核对）",
  },
  {
    id: "ollama-offpeak",
    name: "Ollama Cloud 谷时",
    providerId: "ollama",
    region: "global",
    utcOffsetMinutes: 0,
    offPeak: [{ start: 12 * 60, end: 18 * 60 }],
    note: "UTC 12:00–18:00 谷时",
    source: "公开参考实现",
  },
];

export function peakRulesForProvider(providerId: string, region?: string): PeakRule[] {
  return PEAK_RULES.filter(
    (r) => r.providerId === providerId && (!r.region || !region || r.region === region),
  );
}

export function peakStatusFor(providerId: string, now: number | Date = Date.now(), region?: string, rules: PeakRule[] = PEAK_RULES): PeakStatus | null {
  const list = rules.filter((r) => r.providerId === providerId && (!r.region || !region || r.region === region));
  if (!list.length) return null;
  return evaluatePeak(list[0], now);
}

export function peakStatuses(now: number | Date = Date.now(), rules: PeakRule[] = PEAK_RULES): PeakStatus[] {
  return rules.map((r) => evaluatePeak(r, now)).filter((s): s is PeakStatus => !!s);
}

/** 根据平台定义给出峰谷规则提示 */
export function providerPeakHint(provider: ProviderDefinition): string | undefined {
  const rules = PEAK_RULES.filter((r) => r.providerId === provider.id);
  return rules.length ? rules[0].note : undefined;
}

export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "00:00:00";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const hms = [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
  return d > 0 ? d + " 天 " + hms : hms;
}

export function formatCountdownCompact(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0 分";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return d + " 天 " + h + " 小时";
  if (h > 0) return h + " 小时 " + m + " 分";
  if (m > 0) return m + " 分 " + String(s).padStart(2, "0") + " 秒";
  return s + " 秒";
}

/** 将 ms 按指定时区格式化 HH:mm（用于展示下一窗口时间） */
export function formatClockInZone(ms: number, timeZone = "Asia/Shanghai"): string {
  try {
    return new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(11, 16);
  }
}

export function resolveTimeZone(tz?: string): string {
  if (tz && tz !== "local") {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return tz;
    } catch {
      /* fall through */
    }
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** 给 UI 的完整时段描述 */
export function peakDescription(status: PeakStatus, timeZone?: string): { phaseText: string; switchText: string; rangeText: string; countdown: string } {
  const tz = resolveTimeZone(timeZone);
  const rangeText = formatClockInZone(status.start, tz) + "–" + formatClockInZone(status.end, tz);
  return {
    phaseText: status.label + (status.note ? " · " + status.note : ""),
    switchText: formatClockInZone(status.end, tz) + " 转" + status.nextLabel,
    rangeText,
    countdown: formatCountdown(status.msToChange),
  };
}
