import React from "react";
import type { CardBackgroundConfig, Settings } from "@tokenlens/core";

/** 解析某张卡片真正使用的背景：服务商覆盖优先，否则使用全局默认。 */
export function resolveCardBackground(settings: Settings | undefined, providerId?: string): CardBackgroundConfig {
  if (!settings) return { kind: "default" };
  if (providerId && settings.cardBackgrounds && settings.cardBackgrounds[providerId]) return settings.cardBackgrounds[providerId];
  return settings.cardBackground || { kind: "default" };
}

export function sameBackground(a: CardBackgroundConfig | undefined, b: CardBackgroundConfig | undefined): boolean {
  if (!a || !b) return false;
  return a.kind === b.kind && a.from === b.from && a.via === b.via && a.to === b.to && a.angle === b.angle && a.speed === b.speed && a.grain === b.grain && a.imageUrl === b.imageUrl && a.opacity === b.opacity && a.text === b.text && JSON.stringify(a.colors ?? []) === JSON.stringify(b.colors ?? []);
}

function parseHex(hex?: string): [number, number, number] | null {
  if (!hex) return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let s = m[1];
  if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: [number, number, number]): string {
  return "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** 按比例混合两种颜色：ratio 为 a 的占比（0..1）。 */
function mixHex(a: string, b: string, ratio: number): string {
  const A = parseHex(a) ?? [244, 241, 234];
  const B = parseHex(b) ?? [244, 241, 234];
  const t = Math.min(1, Math.max(0, ratio));
  return toHex([
    A[0] * t + B[0] * (1 - t),
    A[1] * t + B[1] * (1 - t),
    A[2] * t + B[2] * (1 - t),
  ]);
}

function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function averageHex(colors: string[], fallback = "#F4F1EA"): string {
  const parsed = colors.map(parseHex).filter((x): x is [number, number, number] => !!x);
  if (!parsed.length) return fallback;
  return toHex([
    parsed.reduce((a, c) => a + c[0], 0) / parsed.length,
    parsed.reduce((a, c) => a + c[1], 0) / parsed.length,
    parsed.reduce((a, c) => a + c[2], 0) / parsed.length,
  ] as [number, number, number]);
}

export interface AutoCardTheme {
  tone: "light" | "dark";
  vars: Record<string, string>;
}

/**
 * 0.3.3: 根据「软件背景」自动推导内部卡片（侧栏汇总 / 首页主卡 / 套餐卡 / 账户卡）的配色。
 * 深色背景用深色微着色卡片 + 浅色文字，亮色背景用暖白微着色卡片 + 深色文字，避免明暗打架。
 * 默认纸张背景返回 null，沿用应用原有主题。
 */
export function deriveAutoCardTheme(settings: Settings | undefined): AutoCardTheme | null {
  const cfg = settings?.cardBackground;
  if (!cfg || cfg.kind === "default") return null;
  const cols = cfg.kind === "solid"
    ? [cfg.from].filter(Boolean) as string[]
    : cfg.kind === "animated" && cfg.colors?.length
      ? cfg.colors.filter(Boolean)
      : [cfg.from, cfg.via, cfg.to].filter(Boolean) as string[];
  const accent = averageHex(cols.length ? cols : ["#F4F1EA"]);
  let tone: "light" | "dark";
  if (cfg.text === "dark") {
    tone = "light";
  } else if (cfg.text === "light") {
    tone = "dark";
  } else if (cfg.kind === "image") {
    tone = "dark";
  } else if (cfg.kind === "blur") {
    const alpha = Math.min(1, Math.max(0, cfg.opacity ?? 0.5));
    const mixed = mixHex(cfg.from || "#FFFFFF", "#F4F1EA", alpha);
    tone = relativeLuminance(mixed) > 0.34 ? "light" : "dark";
  } else {
    const avgLum = cols.length
      ? cols.reduce((a, c) => a + relativeLuminance(c), 0) / cols.length
      : relativeLuminance(accent);
    tone = avgLum > 0.34 ? "light" : "dark";
  }
  if (tone === "light") {
    const cardBg = mixHex("#FDFBF6", accent, 0.86);
    const cardBg2 = mixHex(cardBg, "#17160F", 0.94);
    return {
      tone,
      vars: {
        "--auto-card-bg": cardBg,
        "--auto-card-bg-2": cardBg2,
        "--auto-card-ink": "#17160F",
        "--auto-card-muted": "#625E53",
        "--auto-card-border": "rgba(23,22,15,.12)",
        "--auto-card-border-strong": "rgba(23,22,15,.22)",
        "--auto-card-track": mixHex(cardBg, "#17160F", 0.88),
        "--auto-card-inset": "rgba(23,22,15,.04)",
        "--auto-card-green-ink": "#3F5F00",
        "--auto-card-green-soft": "rgba(199,242,78,.30)",
        "--auto-card-orange": "#B8461D",
        "--auto-card-orange-soft": "rgba(255,107,61,.15)",
        "--auto-card-danger": "#C93C33",
        "--auto-card-danger-soft": "rgba(224,79,69,.12)",
        "--auto-card-blue": "#3F5BE0",
        "--auto-card-blue-soft": "rgba(77,107,254,.12)",
        "--auto-card-shadow": "0 1px 2px rgba(23,22,15,.05), 0 14px 34px -18px rgba(23,22,15,.24)",
        "--auto-ring-color": "#5F8A00",
        "--auto-ring-track": "rgba(23,22,15,.12)",
      },
    };
  }
  const cardBg = mixHex("#17160F", accent, 0.86);
  const cardBg2 = mixHex(cardBg, "#FFFFFF", 0.92);
  return {
    tone,
    vars: {
      "--auto-card-bg": cardBg,
      "--auto-card-bg-2": cardBg2,
      "--auto-card-ink": "#F4F1EA",
      "--auto-card-muted": "rgba(244,241,234,.68)",
      "--auto-card-border": "rgba(244,241,234,.13)",
      "--auto-card-border-strong": "rgba(244,241,234,.24)",
      "--auto-card-track": "rgba(255,255,255,.13)",
      "--auto-card-inset": "rgba(255,255,255,.05)",
      "--auto-card-green-ink": "#DFFF8F",
      "--auto-card-green-soft": "rgba(199,242,78,.16)",
      "--auto-card-orange": "#FFA07E",
      "--auto-card-orange-soft": "rgba(255,122,77,.18)",
      "--auto-card-danger": "#FF8B84",
      "--auto-card-danger-soft": "rgba(255,104,96,.18)",
      "--auto-card-blue": "#9AAEFF",
      "--auto-card-blue-soft": "rgba(125,149,255,.18)",
      "--auto-card-shadow": "0 1px 2px rgba(0,0,0,.35), 0 16px 40px -18px rgba(0,0,0,.55)",
      "--auto-ring-color": "#C7F24E",
      "--auto-ring-track": "rgba(255,255,255,.14)",
    },
  };
}

function luminance(hex?: string): number {
  if (!hex) return 0;
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000;
}

export function backgroundTextDark(cfg: CardBackgroundConfig): boolean {
  if (cfg.text === "dark") return true;
  if (cfg.text === "light") return false;
  if (cfg.kind === "solid") return luminance(cfg.from) > 150;
  if (cfg.kind === "blur") {
    const alpha = Math.min(1, Math.max(0, cfg.opacity ?? 0.5));
    const lum = luminance(cfg.from || "#FFFFFF") * alpha + 244 * (1 - alpha);
    return lum > 150;
  }
  if (cfg.kind === "gradient" || cfg.kind === "animated" || cfg.kind === "sand") {
    const cols = cfg.kind === "animated" && cfg.colors?.length ? cfg.colors : [cfg.from, cfg.via, cfg.to].filter(Boolean) as string[];
    const avg = cols.reduce((a, c) => a + luminance(c), 0) / Math.max(1, cols.length);
    return avg > 155;
  }
  return true;
}

function backgroundVars(cfg: CardBackgroundConfig): Record<string, string | number> {
  const vars: Record<string, string | number> = {};
  const from = cfg.from || "#F4F1EA";
  const via = cfg.via || from;
  const to = cfg.to || from;
  vars["--cb-from"] = from;
  vars["--cb-via"] = via;
  vars["--cb-to"] = to;
  vars["--cb-angle"] = `${cfg.angle ?? 135}deg`;
  vars["--cb-speed"] = `${Math.max(2, cfg.speed ?? 12)}s`;
  vars["--cb-grain"] = cfg.grain ?? 0.55;
  vars["--cb-opacity"] = cfg.opacity ?? 1;
  const cols = cfg.colors?.length ? cfg.colors : [from, via, to];
  vars["--cb-c1"] = cols[0] || from;
  vars["--cb-c2"] = cols[1] || cols[0] || from;
  vars["--cb-c3"] = cols[2] || cols[1] || cols[0] || from;
  vars["--cb-c4"] = cols[3] || cols[2] || cols[1] || cols[0] || from;
  vars["--cb-c5"] = cols[4] || cols[3] || cols[2] || cols[1] || cols[0] || from;
  if (cfg.kind === "image" && cfg.imageUrl) vars["--cb-image"] = `url("${cfg.imageUrl.replace(/"/g, '%22')}")`;
  const dark = backgroundTextDark(cfg);
  if (dark) {
    vars["--ink"] = "#17160F"; vars["--muted"] = "#6B675C"; vars["--border"] = "rgba(23,22,15,.13)"; vars["--border-strong"] = "rgba(23,22,15,.24)";
    vars["--surface"] = "rgba(255,255,255,.55)"; vars["--surface-2"] = "rgba(255,255,255,.46)"; vars["--green-ink"] = "#3F6B00";
  } else {
    vars["--ink"] = "#FFFFFF"; vars["--muted"] = "rgba(255,255,255,.72)"; vars["--border"] = "rgba(255,255,255,.2)"; vars["--border-strong"] = "rgba(255,255,255,.34)";
    vars["--surface"] = "rgba(255,255,255,.14)"; vars["--surface-2"] = "rgba(255,255,255,.12)"; vars["--green-ink"] = "#DFFF8F";
  }
  return vars;
}

interface CardSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  config?: CardBackgroundConfig;
  as?: "div" | "article" | "section" | "button";
  children?: React.ReactNode;
}

/** 带自定义背景（纯色、普通渐变、动态渐变、流沙渐变、图片）的卡片外壳。 */
export function CardSurface({ config, as = "div", className, style, children, ...rest }: CardSurfaceProps) {
  const cfg = config && config.kind !== "default" ? config : undefined;
  const Tag = as as any;
  const lightClass = cfg ? (backgroundTextDark(cfg) ? "cb-dark-text" : "cb-light-text") : "";
  return (
    <Tag
      className={`cb-surface ${cfg ? `cb-${cfg.kind}` : "cb-default"} ${lightClass} ${className ?? ""}`}
      style={cfg ? { ...backgroundVars(cfg), ...style } : style}
      {...rest}
    >
      {cfg && (
        <>
          <span className="cb-bg" aria-hidden="true"><i /><i /><i /></span>
          {cfg.kind === "sand" && <span className="cb-grain" aria-hidden="true" />}
        </>
      )}
      {children}
    </Tag>
  );
}

/** 卡片背景预览用的小样：让设置页无需真实账户也能看到效果。 */
export function CardBackgroundPreview({ config }: { config: CardBackgroundConfig }) {
  return (
    <CardSurface config={config} className="cb-preview">
      <div className="cbp-top"><span className="cbp-mark" /><strong>DeepSeek</strong><span className="cbp-tag">套餐</span></div>
      <div className="cbp-value">¥ 24.93</div>
      <div className="cbp-sub">本月已用 ¥ 12.40 · 余额充足</div>
      <div className="cbp-bar"><span /></div>
    </CardSurface>
  );
}

/** 软件整体背景：全局背景配置铺满整个应用窗口，色调做柔化处理。 */
export function AppBackdrop({ settings }: { settings?: Settings }) {
  const cfg = settings?.cardBackground;
  if (!cfg || cfg.kind === "default") return null;
  return (
    <div className={`app-backdrop cb-${cfg.kind}`} style={backgroundVars(cfg) as React.CSSProperties} aria-hidden="true">
      <span className="cb-bg"><i /><i /><i /></span>
      {cfg.kind === "sand" && <span className="cb-grain" />}
    </div>
  );
}

export const CARD_BG_KINDS: { value: CardBackgroundConfig["kind"]; label: string; hint: string }[] = [
  { value: "default", label: "默认", hint: "跟随应用主题的纸张色" },
  { value: "solid", label: "纯色", hint: "单一颜色背景" },
  { value: "gradient", label: "普通渐变", hint: "两到三种颜色的柔和过渡" },
  { value: "animated", label: "动态渐变", hint: "缓慢流动的多色渐变" },
  { value: "sand", label: "流沙渐变", hint: "带颗粒感、缓慢流淌的沙丘质感" },
  { value: "image", label: "图片", hint: "使用网络或本地图片作为背景" },
  { value: "blur", label: "模糊背景", hint: "毛玻璃：模糊背后的画面，只加一层淡淡的颜色" },
];
