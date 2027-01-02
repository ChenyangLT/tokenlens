import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity, AlertTriangle, Asterisk, BarChart3, Bot, Box, Brain, Check, CheckCheck, ChevronDown, Clock, Cloud, Code2, Coins, Cpu,
  CreditCard, ExternalLink, Factory as FactoryIcon, Gauge, Gem, Github, Globe, Hourglass, Info, KeyRound, Layers, LoaderCircle, LockKeyhole, MessagesSquare,
  MoonStar, MoreHorizontal, Orbit, PiggyBank, Plus, Radar, Route, Search, Ship, Sparkles, TerminalSquare, Wallet, Waves, X, X as XIcon,
} from "lucide-react";
import { getProvider, moneySymbol, type QuotaWindow, type UsageSnapshot } from "@tokenlens/core";
import { hasProviderIcon, ProviderIcon } from "./ProviderIcon";

/* ---------------- Provider marks ---------------- */

const MARK_ICONS: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  deepseek: Brain, moonshot: MoonStar, "kimi-code": Code2, siliconflow: Layers, openrouter: Route, zhipu: Sparkles,
  "openai-api": Bot, "anthropic-api": Asterisk, xai: X, copilot: Github, codex: TerminalSquare, "claude-code": MessageSquareAlias,
  chatgpt: Bot, claude: Asterisk, cursor: MousePointerAlias, gemini: Sparkles, grok: X, perplexity: Search, minimax: Box,
  qwen: Orbit, custom: Plus,
  aliyun: Cloud, "baidu-qianfan": Search, mimo: Cpu, tokenrhythm: Activity, factory: FactoryIcon, cline: Code2,
  ollama: Bot, openkodo: Gem, commandcode: TerminalSquare, volcengine: Waves, trae: Sparkles, windsurf: Ship,
};

function MessageSquareAlias({ size = 18, strokeWidth = 2.2 }: { size?: number; strokeWidth?: number }) {
  return <MessagesSquare size={size} strokeWidth={strokeWidth} />;
}
function MousePointerAlias({ size = 18, strokeWidth = 2.2 }: { size?: number; strokeWidth?: number }) {
  return <Route size={size} strokeWidth={strokeWidth} style={{ transform: "rotate(-35deg)" }} />;
}

export function ProviderMark({ providerId, size = 42, rounded = 13, muted = false }: { providerId: string; size?: number; rounded?: number; muted?: boolean }) {
  const p = getProvider(providerId);
  const official = hasProviderIcon(providerId);
  const Comp = MARK_ICONS[providerId] ?? Sparkles;
  const light = isLightColor(p.color);
  return (
    <span
      className="provider-mark"
      style={{
        width: size, height: size, borderRadius: rounded,
        background: official ? (muted ? "var(--surface-2)" : "#fff") : muted ? "var(--surface-2)" : p.color,
        color: muted ? "var(--muted)" : official ? p.color : light ? "#17160f" : "#fff",
        boxShadow: official && !muted ? "inset 0 0 0 1px rgba(23,22,15,.10)" : undefined,
        flexShrink: 0,
      }}
      aria-hidden="true"
    >
      {official ? (
        <ProviderIcon providerId={providerId} size={Math.round(size * 0.64)} className="provider-icon-svg" />
      ) : (
        <Comp size={Math.round(size * 0.48)} strokeWidth={2.4} />
      )}
    </span>
  );
}

function isLightColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

/* ---------------- Hooks ---------------- */

export function useNow(intervalMs = 30000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

export function useElementWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/* ---------------- CountUp ---------------- */

export function CountUp({ value, format, duration = 750, className }: { value: number; format: (n: number) => string; duration?: number; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    if (reduced || duration <= 0) {
      setDisplay(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = from + (value - from) * eased;
      setDisplay(v);
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [value, duration, reduced]);
  return <span className={className}>{format(display)}</span>;
}

/* ---------------- Ring ---------------- */

export function Ring({
  value, size = 72, stroke = 7, color, track, children, label, pctText, danger = false, className = "",
}: {
  value: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode; label?: string; pctText?: string; danger?: boolean; className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const colorFinal = color ?? (danger ? "var(--danger)" : pct >= 80 ? "var(--orange)" : "var(--ink)");
  return (
    <div className={`ring ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? "var(--track)"} strokeWidth={stroke} />
        <circle
          className="ring-arc"
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colorFinal} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="ring-center">
        {children ?? (
          <>
            <strong>{pctText ?? `${Math.round(pct)}%`}</strong>
            {label && <span>{label}</span>}
          </>
        )}
      </div>
    </div>
  );
}

export function QuotaRing({ quota, size = 68, showRemaining = false }: { quota: QuotaWindow; size?: number; showRemaining?: boolean }) {
  const pct = quota.unlimited ? 0 : quota.usedPct;
  return (
    <Ring
      value={pct} size={size} stroke={7}
      danger={pct >= 95}
      color={quota.unlimited ? "var(--green-ink)" : pct >= 90 ? "var(--danger)" : pct >= 75 ? "var(--orange)" : undefined}
    >
      <strong className="ring-pct">{quota.unlimited ? "∞" : `${Math.round(100 - pct)}%`}</strong>
      <span>{showRemaining ? "剩余" : quota.label.length > 6 ? quota.label.slice(0, 5) : quota.label}</span>
    </Ring>
  );
}

/* ---------------- Bars & badges ---------------- */

export function Bar({ pct, tone = "ink", height = 8, animated = true, style }: { pct: number; tone?: "ink" | "green" | "orange" | "danger" | "blue" | "muted"; height?: number; animated?: boolean; style?: React.CSSProperties }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <div className={`bar bar-${tone}`} style={{ height, ...style }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
      <span style={{ width: animated ? `${v}%` : 0, animation: animated ? "bar-grow 900ms cubic-bezier(.22,1,.36,1) forwards" : undefined, ["--bar-w" as any]: `${v}%` }} />
    </div>
  );
}

export function Tag({ children, tone = "neutral", className = "" }: { children: React.ReactNode; tone?: "neutral" | "green" | "orange" | "danger" | "ink" | "blue"; className?: string }) {
  return <span className={`tag tag-${tone} ${className}`}>{children}</span>;
}

export function Dot({ tone = "neutral", pulse = false }: { tone?: "ok" | "warn" | "danger" | "neutral" | "manual"; pulse?: boolean }) {
  return <span className={`dot dot-${tone} ${pulse ? "dot-pulse" : ""}`} aria-hidden="true" />;
}

/* ---------------- Sheet / Modal ---------------- */

export function Sheet({ open, onClose, title, subtitle, children, footer, wide = false, className = "" }: {
  open: boolean; onClose: () => void; title?: React.ReactNode; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; startY: number; lastY: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sheet-open");
    document.documentElement.style.setProperty("--sheet-p", "1");
    setDragY(0);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      document.body.classList.remove("sheet-open");
      document.documentElement.style.setProperty("--sheet-p", "0");
    };
  }, [open]);
  const onDragStart = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onDragMove = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - drag.current.startY);
    drag.current.lastY = e.clientY;
    setDragY(dy);
    document.documentElement.style.setProperty("--sheet-p", String(Math.max(0.05, 1 - dy / 300)));
  };
  const endDrag = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const dy = Math.max(0, drag.current.lastY - drag.current.startY);
    drag.current = null;
    setDragging(false);
    if (dy > 96) closeRef.current();
    setDragY(0);
    document.documentElement.style.setProperty("--sheet-p", open ? "1" : "0");
  };
  if (!open) return null;
  return createPortal((
    <div className={`sheet-layer ${dragging ? "is-dragging" : ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "对话框"}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet ${wide ? "sheet-wide" : ""} ${className}`} ref={ref} style={dragY ? { transform: `translateY(${dragY}px)`, transition: dragging ? "none" : undefined } : undefined}>
        <div className="sheet-grab" aria-hidden="true" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={endDrag} onPointerCancel={endDrag}><span /></div>
        {(title || subtitle) && (
          <div className="sheet-head" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
            <div>
              {title && <h2>{title}</h2>}
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button className="icon-btn sheet-close" onClick={onClose} aria-label="关闭" onPointerDown={(e) => e.stopPropagation()}><X size={18} /></button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  ), document.body);
}

/* ---------------- Form controls ---------------- */

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      className={`toggle ${checked ? "toggle-on" : ""}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Segmented<T extends string>({ options, value, onChange, size = "md", full = false }: {
  options: { value: T; label: React.ReactNode; title?: string }[]; value: T; onChange: (v: T) => void; size?: "sm" | "md"; full?: boolean;
}) {
  return (
    <div className={`segmented segmented-${size} ${full ? "segmented-full" : ""}`} role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} title={o.title}
          className={value === o.value ? "seg-on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, required, htmlFor }: { label: string; hint?: React.ReactNode; children: React.ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}{required && <em>*</em>}{hint && <small>{hint}</small>}</span>
      {children}
    </label>
  );
}

export function IconBtn({ title, onClick, children, className = "", disabled }: { title: string; onClick?: () => void; children: React.ReactNode; className?: string; disabled?: boolean }) {
  return <button type="button" className={`icon-btn ${className}`} title={title} aria-label={title} onClick={onClick} disabled={disabled}>{children}</button>;
}

/* ---------------- Trend chart ---------------- */

export interface ChartPoint { label: string; value: number; sub?: number; total?: number; }

export function TrendChart({ series, height = 210, format, mode = "area", color, yAxis = false, stackSub = false, compactAxis }: {
  series: ChartPoint[]; height?: number; format: (n: number) => string; mode?: "area" | "bar"; color?: string; yAxis?: boolean; stackSub?: boolean; compactAxis?: (n: number) => string;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");
  const pad = { l: yAxis ? 48 : 8, r: 10, t: 18, b: 26 };
  const w = Math.max(240, width);
  const h = height;
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const values = series.map((s) => (stackSub ? Math.max(s.value + (s.sub ?? 0), s.total ?? 0) : s.value));
  const max = Math.max(1, ...values) * 1.12;
  const n = series.length;
  const x = (i: number) => pad.l + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => pad.t + innerH - (Math.max(0, v) / max) * innerH;
  const linePath = useMemo(() => {
    if (!n) return "";
    const pts = series.map((p, i) => [x(i), y(p.value)] as const);
    if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i += 1) {
      const [px, py] = pts[i - 1];
      const [cx, cy] = pts[i];
      const mx = (px + cx) / 2;
      d += ` C ${mx} ${py}, ${mx} ${cy}, ${cx} ${cy}`;
    }
    return d;
  }, [series, w, h, max]);
  const areaPath = n ? `${linePath} L ${x(n - 1)} ${pad.t + innerH} L ${x(0)} ${pad.t + innerH} Z` : "";
  const stroke = color ?? "var(--ink)";
  const onMove = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const idx = n <= 1 ? 0 : Math.round(((px - pad.l) / innerW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, idx)));
  };
  const hoverPoint = hover !== null ? series[hover] : null;
  const hoverX = hover !== null ? x(hover) : 0;
  const hoverY = hoverPoint ? (mode === "bar" ? y(stackSub ? hoverPoint.value + (hoverPoint.sub ?? 0) : (hoverPoint.total ?? hoverPoint.value)) : y(hoverPoint.value)) : 0;
  const labelEvery = n > 20 ? 6 : n > 10 ? 2 : 1;
  if (!n) return <div className="chart-empty">暂无趋势数据</div>;
  return (
    <div className="trend-chart" ref={wrapRef} style={{ height }}>
      <svg width={w} height={h} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="趋势图">
        <defs>
          <linearGradient id={`grad-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.22} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={w - pad.r} y1={pad.t + innerH * f} y2={pad.t + innerH * f} className="chart-grid" />
            {yAxis && (
              <text x={pad.l - 8} y={pad.t + innerH * f + 3.5} textAnchor="end" className="chart-axis">
                {(compactAxis ?? format)(max * (1 - f))}
              </text>
            )}
          </g>
        ))}
        {mode === "area" ? (
          <>
            <path d={areaPath} fill={`url(#grad-${gid})`} className="chart-area" />
            <path d={linePath} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" className="chart-line" />
          </>
        ) : (
          series.map((p, i) => {
            if (Math.max(0, p.value) <= 0) return null;
            const bw = Math.max(4, Math.min(22, innerW / n - 4));
            const totalV = stackSub ? p.value + (p.sub ?? 0) : p.value;
            if (totalV <= 0) return null;
            const bh = Math.max(3, (Math.max(0, totalV) / max) * innerH);
            const subV = stackSub ? Math.max(0, p.sub ?? 0) : 0;
            const subH = subV > 0 && p.value > 0 ? Math.max(3, (subV / totalV) * bh) : subV > 0 ? bh : 0;
            const valH = Math.max(0, bh - subH);
            return (
              <g key={i}>
                {valH > 0 && (
                  <rect x={x(i) - bw / 2} y={pad.t + innerH - bh} width={bw} height={valH} rx={Math.min(5, bw / 2)}
                    fill={hover === i ? "var(--orange)" : stroke} className="chart-bar" style={{ animationDelay: `${Math.min(i * 18, 360)}ms`, transformOrigin: `${x(i)}px ${pad.t + innerH}px` }} />
                )}
                {subH > 0 && (
                  <rect x={x(i) - bw / 2} y={pad.t + innerH - bh + valH} width={bw} height={Math.max(2, subH - (valH > 0 ? 2 : 0))} rx={Math.min(4, bw / 2)}
                    fill="var(--sub-bar, #FF6B3D)" opacity={hover === i ? 1 : 0.82} className="chart-bar chart-bar-sub" style={{ animationDelay: `${Math.min(i * 18, 360)}ms`, transformOrigin: `${x(i)}px ${pad.t + innerH}px` }} />
                )}
              </g>
            );
          })
        )}
        {hover !== null && (
          <g>
            <line x1={hoverX} x2={hoverX} y1={pad.t} y2={pad.t + innerH} className="chart-cursor" />
            {mode === "area" && <circle cx={hoverX} cy={hoverY} r={5} fill="var(--surface)" stroke={stroke} strokeWidth={3} />}
          </g>
        )}
        {series.map((p, i) => {
          if (i % labelEvery !== 0 && i !== n - 1) return null;
          return <text key={i} x={x(i)} y={h - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="chart-label">{p.label}</text>;
        })}
      </svg>
      {hoverPoint && (
        <div className="chart-tip" style={{ left: Math.max(8, Math.min(w - 168, hoverX - 78)), top: Math.max(2, Math.min(h - 76, hoverY - 64)) }}>
          <span>{hoverPoint.label}</span>
          <strong>{format(stackSub || hoverPoint.total !== undefined ? (hoverPoint.total ?? hoverPoint.value + (hoverPoint.sub ?? 0)) : hoverPoint.value)}</strong>
          {hoverPoint.sub !== undefined && hoverPoint.sub > 0 && (
            <em>{stackSub ? "含订阅 " + format(hoverPoint.sub) : format(hoverPoint.sub)}</em>
          )}
        </div>
      )}
    </div>
  );
}

export function MiniSparkline({ values, width = 96, height = 30, color = "var(--ink)" }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => [ (i / Math.max(1, values.length - 1)) * width, height - 2 - ((v - min) / span) * (height - 4) ]);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------------- misc ---------------- */

export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle size={size} className="spin" aria-hidden="true" />;
}

export function PageHead({ eyebrow, title, desc, actions }: { eyebrow?: string; title: string; desc?: string; actions?: React.ReactNode }) {
  return (
    <div className="page-head enter">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </div>
  );
}

export function SectionHead({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="section-head">
      <div><h2>{title}</h2>{desc && <p>{desc}</p>}</div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon ?? <Wallet size={26} />}</div>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function BalanceText({ snapshot, className = "" }: { snapshot?: UsageSnapshot; className?: string }) {
  if (!snapshot?.balance) return null;
  const b = snapshot.balance;
  const abs = Math.abs(b.amount);
  const decimals = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return <span className={className}>{moneySymbol(b.currency)}{b.amount.toLocaleString("zh-CN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
}

export function QuotaMini({ quotas, max = 2 }: { quotas?: QuotaWindow[]; max?: number }) {
  if (!quotas?.length) return null;
  return (
    <div className="quota-mini">
      {quotas.slice(0, max).map((q) => {
        const remaining = q.unlimited ? 100 : Math.max(0, 100 - q.usedPct);
        return (
          <div key={q.id} className="quota-mini-row">
            <span className="quota-mini-label">{q.label}</span>
            <Bar pct={q.unlimited ? 100 : Math.max(0, 100 - q.usedPct)} tone={q.unlimited ? "green" : q.usedPct >= 90 ? "danger" : q.usedPct >= 75 ? "orange" : "green"} height={6} />
            <span className="quota-mini-pct">{q.unlimited ? "不限" : `${Math.round(remaining)}%`}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) { return <kbd>{children}</kbd>; }

export interface ActionMenuItem {
  label: string;
  icon?: React.ReactNode;
  hint?: string;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
}

/** 单按钮下拉菜单：把卡片/页面上重复的按钮收进一个「点击选择」入口。 */
export function ActionMenu({
  label, icon, items, variant = "ghost", small = false, align = "right", className = "", ariaLabel, iconOnly = false,
}: {
  label: string;
  icon?: React.ReactNode;
  items: ActionMenuItem[];
  variant?: "ghost" | "primary" | "soft" | "ink";
  small?: boolean;
  align?: "left" | "right";
  className?: string;
  ariaLabel?: string;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top?: number; bottom?: number; maxHeight: number; width: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const close = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);
  const openMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = Math.min(248, window.innerWidth - 16);
    const needed = Math.min(items.length * 42 + 14, 380);
    const below = window.innerHeight - rect.bottom - 10;
    const above = rect.top - 10;
    const up = below < needed && above > below;
    const left = Math.max(8, Math.min(align === "right" ? rect.right - width : rect.left, window.innerWidth - width - 8));
    setCoords(up ? { left, width, bottom: window.innerHeight - rect.top + 6, maxHeight: Math.max(120, above) } : { left, width, top: rect.bottom + 6, maxHeight: Math.max(120, below) });
    setOpen(true);
  };
  return (
    <div className={`action-menu ${open ? "is-open" : ""} ${className}`}>
      <button
        type="button"
        className={iconOnly ? "icon-btn action-menu-trigger" : `btn btn-${variant} ${small ? "btn-sm" : ""} action-menu-trigger`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel ?? label}
        onClick={(e) => {
          if (open) setOpen(false);
          else openMenu(e);
        }}
      >
        {icon}
        {!iconOnly && (<><span>{label}</span><ChevronDown size={14} className="action-menu-caret" /></>)}
      </button>
      {open && coords && createPortal(
        <>
          <div className="menu-scrim menu-portal-scrim" onClick={() => setOpen(false)} />
          <div
            className={`menu action-menu-list portal-menu align-${align}`}
            role="menu"
            style={{
              position: "fixed",
              left: coords.left,
              right: "auto",
              width: coords.width,
              top: coords.top ?? "auto",
              bottom: coords.bottom ?? "auto",
              maxHeight: coords.maxHeight,
              zIndex: 1201,
            }}
          >
            {items.map((item, i) => (
              <button
                key={`${item.label}-${i}`}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={`${item.danger ? "menu-danger" : ""} ${item.active ? "on" : ""}`}
                onClick={() => { setOpen(false); item.onClick(); }}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.hint && <span className="menu-hint">{item.hint}</span>}
                {item.active && <Check size={14} className="menu-check" />}
              </button>
            ))}
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}

export function useCopy(): [(text: string, label?: string) => Promise<void>, string | null] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback(async (text: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* ignore */ }
      ta.remove();
    }
    setCopied(label ?? text);
    window.setTimeout(() => setCopied(null), 1800);
  }, []);
  return [copy, copied];
}