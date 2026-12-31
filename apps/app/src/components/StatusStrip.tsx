import React, { useMemo, useState } from "react";
import { AlertCircle, BellRing, CheckCircle2, ChevronDown, RefreshCw, ShieldAlert, Wrench } from "lucide-react";
import { relativeTime, type ServiceStatus, type ServiceStatusLevel } from "@tokenlens/core";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { Spinner, useNow } from "./ui";

const LEVEL_LABEL: Record<ServiceStatusLevel, string> = {
  operational: "正常", degraded: "性能下降", outage: "服务中断", maintenance: "维护中", unknown: "未知",
};

function levelIcon(level: ServiceStatusLevel) {
  if (level === "operational") return <CheckCircle2 size={14} />;
  if (level === "outage") return <ShieldAlert size={14} />;
  if (level === "degraded") return <AlertCircle size={14} />;
  if (level === "maintenance") return <Wrench size={14} />;
  return <BellRing size={14} />;
}

const SEVERITY: Record<ServiceStatusLevel, number> = { outage: 0, degraded: 1, maintenance: 2, unknown: 3, operational: 4 };

export function StatusStrip() {
  const { data, backend } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = useNow(60000);
  const services = data?.statuses?.services ?? [];
  const settings = data?.settings;
  const sorted = useMemo(() => [...services].sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level] || a.name.localeCompare(b.name)), [services]);
  const trouble = sorted.filter((s) => s.level !== "operational" && s.level !== "unknown");
  const visible = expanded ? sorted : sorted.slice(0, 6);
  if (!settings?.statusMonitorEnabled && services.length === 0) return null;

  const refresh = async () => {
    if (!backend.refreshStatuses || busy) return;
    setBusy(true);
    try { await backend.refreshStatuses(); } finally { setBusy(false); }
  };

  const open = (s: ServiceStatus) => openExternal(s.url);

  return (
    <section className={`status-strip ${trouble.length ? "has-trouble" : ""} enter`} aria-label="各平台服务状态">
      <div className="status-strip-head">
        <div className="ss-title">
          <span className={`status-live ${trouble.length ? "warn" : ""}`}><span /></span>
          <strong>平台状态</strong>
          <span className="ss-count">{services.length ? trouble.length ? `${trouble.length} 个平台异常` : "全部运行正常" : "等待检测"}</span>
          {data?.statuses?.fetchedAt && <span className="ss-time">更新于 {relativeTime(data.statuses.fetchedAt, now)}</span>}
        </div>
        <div className="status-strip-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => void refresh()} disabled={busy || !backend.refreshStatuses} title="刷新各平台服务状态">
            {busy ? <Spinner size={13} /> : <RefreshCw size={13} />} {busy ? "检测中…" : "刷新状态"}
          </button>
          {sorted.length > 6 && (
            <button className="btn btn-ghost btn-sm" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? "收起" : `全部 ${sorted.length}`} <ChevronDown size={13} style={{ transform: expanded ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
            </button>
          )}
        </div>
      </div>
      {services.length === 0 ? (
        <div className="status-empty">
          <span>{!backend.refreshStatuses ? "在桌面端可开启平台状态监控；手机端暂仅展示已获取的数据。" : settings?.statusMonitorEnabled ? "还没有平台状态数据，点击「刷新状态」开始监控。" : "平台状态监控已在设置中关闭。"}</span>
          {backend.refreshStatuses && settings?.statusMonitorEnabled && <button className="link-btn" onClick={() => void refresh()}>立即检测</button>}
        </div>
      ) : (
        <>
          <div className={`status-grid ${expanded ? "is-expanded" : ""}`}>
            {visible.map((s) => (
              <button key={s.id} className={`status-chip lv-${s.level}`} onClick={() => open(s)} title={`${s.name} · ${LEVEL_LABEL[s.level]}${s.description ? ` · ${s.description}` : ""}`}>
                <span className="status-dot">{levelIcon(s.level)}</span>
                <span className="status-chip-main"><strong>{s.name}</strong><small>{LEVEL_LABEL[s.level]}</small></span>
                {s.incident && <span className="status-incident-dot" aria-label="有活跃事件" />}
              </button>
            ))}
          </div>
          {trouble.length > 0 && (
            <div className="status-trouble-bar">
              {trouble.slice(0, 3).map((s) => (
                <button key={s.id} className="status-trouble-item" onClick={() => open(s)}>
                  <span>{levelIcon(s.level)}</span>
                  <strong>{s.name}</strong>
                  <span>{s.incident || s.description || LEVEL_LABEL[s.level]}</span>
                </button>
              ))}
              {trouble.length > 3 && <span className="status-more">另有 {trouble.length - 3} 个异常，点击「全部」查看</span>}
            </div>
          )}
          {expanded && (
            <div className="status-detail-list">
              {sorted.map((s) => (
                <button key={s.id} className={`status-detail-row lv-${s.level}`} onClick={() => open(s)}>
                  <span className="status-dot">{levelIcon(s.level)}</span>
                  <span className="sd-name"><strong>{s.name}</strong><small>{LEVEL_LABEL[s.level]}{s.updatedAt ? ` · ${relativeTime(s.updatedAt, now)}` : ""}</small></span>
                  <span className="sd-desc">{s.incident ? `${s.incident}${s.description ? ` — ${s.description}` : ""}` : s.description}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
