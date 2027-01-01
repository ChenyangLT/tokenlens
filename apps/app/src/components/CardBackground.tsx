import React from "react";
import type { CardBackgroundConfig, Settings } from "@tokenlens/core";

/** 解析某张卡片真正使用的背景：服务商覆盖优先，否则使用全局默认。 */
export function resolveCardBackground(settings: Settings | undefined, providerId?: string): CardBackgroundConfig {
  if (!settings) return { kind: "default" };
  if (providerId && settings.cardBackgrounds && settings.cardBackgrounds[providerId]) return settings.cardBackgrounds[providerId];
  return settings.cardBackground || { kind: "default" };
}

/** 解析软件内部卡片（首页主卡 / 套餐卡 / 账户卡）的主题：服务商覆盖优先，否则使用全局内部主题。 */
export function resolveInnerCardBackground(settings: Settings | undefined, providerId?: string): CardBackgroundConfig {
  if (!settings) return { kind: "default" };
  if (providerId && settings.innerCardBackgrounds && settings.innerCardBackgrounds[providerId]) return settings.innerCardBackgrounds[providerId];
  return settings.innerCardBackground || { kind: "default" };
}

export function sameBackground(a: CardBackgroundConfig | undefined, b: CardBackgroundConfig | undefined): boolean {
  if (!a || !b) return false;
  return a.kind === b.kind && a.from === b.from && a.via === b.via && a.to === b.to && a.angle === b.angle && a.speed === b.speed && a.grain === b.grain && a.imageUrl === b.imageUrl && a.opacity === b.opacity && a.text === b.text && JSON.stringify(a.colors ?? []) === JSON.stringify(b.colors ?? []);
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

/** 0.3.3: 内部卡片主题外壳。默认（default）时原样渲染标签，不改变原有样式。 */
export function InnerSurface({ config, as = "div", className, style, children, ...rest }: CardSurfaceProps) {
  if (!config || config.kind === "default") {
    const Tag = as as any;
    return <Tag className={className} style={style} {...rest}>{children}</Tag>;
  }
  return (
    <CardSurface config={config} as={as} className={`inner-surface ${className ?? ""}`} style={style} {...rest}>
      {children}
    </CardSurface>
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
