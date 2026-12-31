import type { Currency, Money, Settings } from "./types";

export function convert(amount: number, from: Currency, to: Currency, fxUSDCNY = 7.2): number {
  if (from === to) return amount;
  if (from === "USD" && to === "CNY") return amount * fxUSDCNY;
  if (from === "CNY" && to === "USD") return amount / fxUSDCNY;
  return amount;
}

export function toCny(money: Money | undefined, fxUSDCNY = 7.2): number {
  if (!money) return 0;
  return convert(money.amount, money.currency, "CNY", fxUSDCNY);
}

export function toDisplay(amountCny: number, currency: "CNY" | "USD", fxUSDCNY = 7.2): number {
  return convert(amountCny, "CNY", currency, fxUSDCNY);
}

export function moneySymbol(currency: Currency): string {
  if (currency === "CNY") return "¥";
  if (currency === "USD") return "$";
  if (currency === "EUR") return "€";
  if (currency === "GBP") return "£";
  return "";
}

export function formatMoney(
  amount: number,
  currency: Currency,
  opts: { decimals?: number; compact?: boolean; sign?: boolean; hide?: boolean } = {}
): string {
  if (opts.hide) return "••••";
  const abs = Math.abs(amount);
  const decimals = opts.decimals ?? (abs >= 1000 ? 0 : abs >= 100 ? 1 : 2);
  let body: string;
  if (opts.compact && abs >= 100_000_000) {
    body = (abs / 100_000_000).toFixed(2).replace(/\.?0+$/, "") + "亿";
  } else if (opts.compact && abs >= 10_000) {
    body = (abs / 10_000).toFixed(abs >= 100_000 ? 0 : 1).replace(/\.0$/, "") + "万";
  } else {
    body = abs.toLocaleString("zh-CN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  const sign = amount < 0 ? "-" : opts.sign && amount > 0 ? "+" : "";
  return `${sign}${moneySymbol(currency)}${body}`;
}

export function formatNumber(n: number | undefined | null): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(abs >= 1e10 ? 0 : 1) + "B";
  if (abs >= 1e6) return (n / 1e6).toFixed(abs >= 1e7 ? 0 : 1) + "M";
  if (abs >= 1e4) return (n / 1e4).toFixed(abs >= 1e5 ? 0 : 1) + "万";
  return n.toLocaleString("zh-CN");
}

export function formatPct(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return "—";
  return `${n.toFixed(decimals)}%`;
}

export function displayAmountCny(amountCny: number, settings: Pick<Settings, "currency" | "fxUSDCNY" | "hideAmounts">): string {
  return formatMoney(toDisplay(amountCny, settings.currency, settings.fxUSDCNY), settings.currency, {
    hide: settings.hideAmounts,
  });
}

export function relativeTime(iso?: string, now: Date = new Date()): string {
  if (!iso) return "从未";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "未知";
  const diff = now.getTime() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return new Date(t).toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

export function countdown(iso?: string, now: Date = new Date()): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  let diff = t - now.getTime();
  if (diff <= 0) return "即将重置";
  const days = Math.floor(diff / 86400000);
  diff -= days * 86400000;
  const hours = Math.floor(diff / 3600000);
  diff -= hours * 3600000;
  const mins = Math.floor(diff / 60000);
  if (days > 0) return `${days} 天 ${hours} 小时后`;
  if (hours > 0) return `${hours} 小时 ${mins} 分后`;
  return `${mins} 分钟后`;
}

/** v2: 精细倒计时（天 + HH:MM:SS），用于额度重置与峰谷切换 */
export function countdownFine(iso?: string, now: Date = new Date()): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  let diff = t - now.getTime();
  if (diff <= 0) return "已到重置时间";
  const days = Math.floor(diff / 86400000);
  diff -= days * 86400000;
  const h = Math.floor(diff / 3600000);
  diff -= h * 3600000;
  const m = Math.floor(diff / 60000);
  const s = Math.floor((diff - m * 60000) / 1000);
  const hms = [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
  return days > 0 ? `${days} 天 ${hms}` : hms;
}

export function formatDate(iso?: string, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function shortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "夜深了";
  if (h < 11) return "早上好";
  if (h < 13) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function uid(prefix = "c"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function maskedSecret(secret?: string): string {
  if (!secret) return "";
  if (secret.length <= 8) return "••••••••";
  return `${secret.slice(0, 3)}••••••${secret.slice(-4)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
