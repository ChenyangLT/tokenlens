import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, BellRing, CheckCircle2, ChevronDown, ExternalLink, Globe2, RefreshCw, Settings2, SlidersHorizontal, Wrench } from "lucide-react";
import { STATUS_SOURCES, incidentStatusLabel, relativeTime, type ServiceStatus, type ServiceStatusLevel } from "@tokenlens/core";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { hasProviderIcon } from "./ProviderIcon";
import { ProviderMark, Spinner, useNow } from "./ui";

const LEVEL_LABEL: Record<ServiceStatusLevel, string> = {
  operational: "正常", degraded: "性能下降", outage: "服务中断", maintenance: "维护中", unknown: "获取失败",
};

function levelIcon(level: ServiceStatusLevel) {
  if (level === "operational") return <CheckCircle2 size={13} />;
  if (level === "outage") return <BellRing size={13} />;
  if (level === "degraded") return <AlertCircle size={13} />;
  if (level === "maintenance") return <Wrench size={13} />;
  return <AlertCircle size={13} />;
}

interface UiSource {
  id: string;
  name: string;
  providerId?: string;
  pageUrl: string;
  description?: string;
  pluginId?: string;
}

/** 可选监测源：内置公开状态源（国内优先）+ 插件声明/注册的状态源。 */
function collectSources(plugins: { id: string; name: string; statusSources: { id: string; name: string; providerId?: string; url: string; description?: string }[] }[] | undefined): UiSource[] {
  const out: UiSource[] = STATUS_SOURCES.filter((s) => s.kind !== "unknown").map((s) => ({ id: s.id, name: s.name, providerId: s.providerId, pageUrl: s.pageUrl, description: s.description }));
  const seen = new Set(out.map((s) => s.id));
  for (const p of plugins ?? []) {
    for (const s of p.statusSources ?? []) {
      const id = s.id.startsWith("plugin:") ? s.id : `plugin:${p.id}:${s.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name: s.name, providerId: s.providerId, pageUrl: s.url, description: s.description, pluginId: p.id });
    }
  }
  return out;
}

export function StatusStrip() {
  const { data, backend, saveSettings, applyData } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [savingSources, setSavingSources] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const now = useNow(60000);
  const settings = data?.settings;
  const services = data?.statuses?.services ?? [];
  const allSources = useMemo(() => collectSources(data?.plugins), [data?.plugins]);
  const sourceOrder = useMemo(() => new Map(allSources.map((s, i) => [s.id, i])), [allSources]);
  const selectedIds = useMemo(() => {
    if (Array.isArray(settings?.statusSourceIds)) return settings!.statusSourceIds!.filter((id) => allSources.some((s) => s.id === id));
    return allSources.map((s) => s.id);
  }, [settings?.statusSourceIds, allSources]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const sorted = useMemo(() => {
    const orderOf = (id: string) => sourceOrder.get(id) ?? 999;
    return [...services].sort((a, b) => orderOf(a.id) - orderOf(b.id) || a.name.localeCompare(b.name, "zh-CN"));
  }, [services, sourceOrder]);
  const trouble = sorted.filter((s) => s.level === "outage" || s.level === "degraded" || s.level === "maintenance");
  const pending = sorted.filter((s) => s.level === "unknown");
  const visible = expanded ? sorted : sorted.slice(0, 6);
  const sourceOf = (id: string) => allSources.find((s) => s.id === id);
  const openService = openId ? sorted.find((s) => s.id === openId) : undefined;

  useEffect(() => {
    if (!openId && !manageOpen) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenId(null);
        setManageOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpenId(null); setManageOpen(false); }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId, manageOpen]);

  const enabled = settings?.statusMonitorEnabled ?? true;
  const canRefresh = Boolean(backend.refreshStatuses);
  const allSelected = selectedIds.length === allSources.length && allSources.length > 0;
  const noneSelected = selectedIds.length === 0;

  const autoTriedRef = useRef(0);
  useEffect(() => {
    if (!enabled || !canRefresh || busy || noneSelected) return;
    const intervalMs = Math.max(5, settings?.statusIntervalMinutes ?? 15) * 60000;
    const fetched = data?.statuses?.fetchedAt ? new Date(data.statuses.fetchedAt).getTime() : 0;
    const hasData = (data?.statuses?.services ?? []).length > 0;
    const stale = !fetched || Date.now() - fetched > intervalMs;
    if (hasData && !stale) return;
    if (Date.now() - autoTriedRef.current < 15000) return;
    autoTriedRef.current = Date.now();
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, canRefresh, noneSelected, settings?.statusIntervalMinutes, data?.statuses?.fetchedAt]);

  const refresh = async () => {
    if (!canRefresh || busy || !enabled) return;
    setBusy(true);
    try {
      const view = await backend.refreshStatuses!();
      if (view) applyData(view);
    } finally {
      setBusy(false);
    }
  };

  const persistSources = async (nextIds: string[], enable?: boolean) => {
    if (savingSources) return;
    setSavingSources(true);
    try {
      const patch: Record<string, unknown> = { statusSourceIds: nextIds };
      if (enable !== undefined) patch.statusMonitorEnabled = enable;
      await saveSettings(patch as any);
      const shouldMonitor = enable ?? enabled;
      if (shouldMonitor && backend.refreshStatuses) {
        setBusy(true);
        try {
          const view = await backend.refreshStatuses();
          if (view) applyData(view);
        } finally { setBusy(false); }
      }
    } finally {
      setSavingSources(false);
    }
  };

  const toggleSource = (id: string) => {
    const next = selectedSet.has(id) ? selectedIds.filter((x) => x !== id) : allSources.map((s) => s.id).filter((x) => x === id || selectedSet.has(x));
    void persistSources(next);
  };

  const renderSourceIcon = (source: UiSource | undefined, fallbackId: string, size = 16) => {
    const pid = source?.providerId ?? fallbackId;
    if (hasProviderIcon(pid)) return <ProviderMark providerId={pid} size={Math.round(size * 1.5)} rounded={Math.round(size * 0.42)} />;
    return <span className="status-fallback-icon"><Globe2 size={size} /></span>;
  };

  return (
    <section ref={rootRef} className={`status-strip ${trouble.length ? "has-trouble" : ""} ${!enabled ? "is-disabled" : ""} enter`} aria-label="各 AI 平台服务状态">
      <div className="status-strip-head">
        <button type="button" className="ss-title" onClick={() => setManageOpen((v) => !v)} aria-expanded={manageOpen} title="选择监测的平台">
          <span className={`status-live ${trouble.length ? "warn" : ""}`}><span /></span>
          <strong>平台状态</strong>
          <span className="ss-count">
            {!enabled ? "监控已关闭" : services.length === 0 ? (busy ? "正在检测…" : "等待检测") : trouble.length ? `${trouble.length} 个平台异常` : pending.length ? `${pending.length} 个平台获取失败` : "全部运行正常"}
          </span>
          {data?.statuses?.fetchedAt && enabled && services.length > 0 && <span className="ss-time">更新于 {relativeTime(data.statuses.fetchedAt, now)}</span>}
          <ChevronDown size={13} className="ss-title-caret" style={{ transform: manageOpen ? "rotate(180deg)" : undefined }} />
        </button>
        <div className="status-strip-actions">
          <button type="button" className={`btn btn-ghost btn-sm ss-manage-btn ${manageOpen ? "is-active" : ""}`} onClick={() => setManageOpen((v) => !v)} aria-expanded={manageOpen} title="选择监测哪些平台">
            <SlidersHorizontal size={13} /> 管理
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()} disabled={busy || !canRefresh || !enabled} title="重新抓取各平台官网状态">
            {busy ? <Spinner size={13} /> : <RefreshCw size={13} />} {busy ? "检测中…" : "刷新"}
          </button>
          {sorted.length > 6 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? "收起" : `全部 ${sorted.length}`} <ChevronDown size={13} style={{ transform: expanded ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
            </button>
          )}
        </div>
      </div>

      {manageOpen && (
        <div className="status-manage" role="dialog" aria-label="选择监测的平台状态源">
          <div className="sm-head">
            <div>
              <strong>选择监测的平台</strong>
              <small>直接抓取各平台官网状态页并整合展示，国内平台优先排列。</small>
            </div>
            <Settings2 size={16} />
          </div>
          <label className="sm-enable">
            <input
              type="checkbox"
              checked={enabled}
              disabled={savingSources}
              onChange={(e) => void persistSources(selectedIds, e.target.checked)}
            />
            <span><strong>启用平台状态监控</strong><small>定期自动刷新，异常时发送提醒</small></span>
          </label>
          <div className="sm-list">
            {allSources.map((s) => {
              const checked = selectedSet.has(s.id);
              return (
                <label key={s.id} className={`sm-item ${checked ? "is-on" : ""} ${!enabled ? "is-off" : ""}`}>
                  <input type="checkbox" checked={checked} disabled={savingSources} onChange={() => toggleSource(s.id)} />
                  <span className="sm-icon">{renderSourceIcon(s, s.id, 16)}</span>
                  <span className="sm-text">
                    <strong>{s.name}</strong>
                    {s.description && <small>{s.description}</small>}
                  </span>
                  {s.pluginId && <span className="tag">插件</span>}
                </label>
              );
            })}
          </div>
          <div className="sm-foot">
            <span className="sm-count">已选 {selectedIds.length} / {allSources.length}</span>
            <div className="sm-foot-actions">
              <button type="button" className="link-btn" disabled={savingSources || allSelected || !enabled} onClick={() => void persistSources(allSources.map((s) => s.id))}>全选</button>
              <button type="button" className="link-btn" disabled={savingSources || noneSelected || !enabled} onClick={() => void persistSources([])}>清空</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setManageOpen(false)}>完成</button>
            </div>
          </div>
        </div>
      )}

      {!enabled ? (
        <div className="status-empty">
          <span>平台状态监控已关闭，开启后即可随时查看各平台官网的实时状态。</span>
          <button type="button" className="link-btn" disabled={savingSources} onClick={() => void persistSources(selectedIds, true)}>开启监控</button>
        </div>
      ) : services.length === 0 ? (
        <div className="status-empty">
          <span>{noneSelected ? "还没有选择要监测的平台，点击「管理」勾选平台。" : !canRefresh ? "当前环境暂不支持获取平台状态。" : busy ? "正在抓取各平台官网状态…" : "还没有平台状态数据，点击「刷新」开始检测。"}</span>
          {noneSelected ? (
            <button type="button" className="link-btn" onClick={() => setManageOpen(true)}>选择平台</button>
          ) : canRefresh && (
            <button type="button" className="link-btn" disabled={busy} onClick={() => void refresh()}>立即检测</button>
          )}
        </div>
      ) : (
        <>
          <div className={`status-grid ${expanded ? "is-expanded" : ""}`}>
            {visible.map((s) => {
              const src = sourceOf(s.id);
              const isOpen = openId === s.id;
              return (
                <div key={s.id} className={`status-chip-wrap ${isOpen ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className={`status-chip lv-${s.level}`}
                    onClick={() => setOpenId(isOpen ? null : s.id)}
                    aria-expanded={isOpen}
                    title={`${s.name} · ${LEVEL_LABEL[s.level]}`}
                  >
                    <span className="status-provider">{renderSourceIcon(src, s.id, 15)}</span>
                    <span className="status-chip-main">
                      <strong>{s.name}</strong>
                      <small><i className={`status-dot-solo lv-${s.level}`} />{LEVEL_LABEL[s.level]}</small>
                    </span>
                    <ChevronDown size={12} className="status-chip-caret" />
                  </button>
                  {isOpen && (
                    <div className={`status-dropdown lv-${s.level}`} role="dialog" aria-label={`${s.name} 状态详情`}>
                      <div className="sd-head">
                        <span className="sd-icon">{renderSourceIcon(src, s.id, 22)}</span>
                        <div className="sd-title">
                          <strong>{s.name}</strong>
                          <span className={`sd-level lv-${s.level}`}>{levelIcon(s.level)} {LEVEL_LABEL[s.level]}</span>
                        </div>
                        <button type="button" className="icon-btn sd-close" onClick={() => setOpenId(null)} aria-label="关闭">×</button>
                      </div>
                      <p className="sd-desc">
                        {s.incident && s.incident !== s.description && <strong>{s.incident}</strong>}
                        {s.description || (s.incident ? "" : "暂无详细说明")}
                      </p>
                      {s.recentIncident && (
                        <div className="sd-recent">
                          <span className="sd-recent-label">最近事件</span>
                          <strong className="sd-event-title">{s.recentIncident.title}</strong>
                          <span className="sd-event-status">事件状态：{incidentStatusLabel(s.recentIncident.status)}</span>
                          {s.recentIncident.description && s.recentIncident.description !== s.recentIncident.title && (
                            <p className="sd-event-desc">{s.recentIncident.description}</p>
                          )}
                          {s.recentIncident.updatedAt && <span className="sd-event-time">{relativeTime(s.recentIncident.updatedAt, now)}</span>}
                        </div>
                      )}
                      <div className="sd-meta">
                        {s.updatedAt && <span>状态时间：{relativeTime(s.updatedAt, now)}</span>}
                        {src?.description && <span>{src.description}</span>}
                      </div>
                      <div className="sd-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openExternal(s.url)}>
                          <ExternalLink size={13} /> 打开官网状态页
                        </button>
                        <button type="button" className="link-btn" onClick={() => { setOpenId(null); setManageOpen(true); }}>监测设置</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {openService && expanded && (
            <div className="status-detail-list" aria-label="所选平台详情">
              <div className={`status-detail-row lv-${openService.level}`}>
                <span className="status-provider">{renderSourceIcon(sourceOf(openService.id), openService.id, 16)}</span>
                <span className="sd-name">
                  <strong>{openService.name}</strong>
                  <small>{LEVEL_LABEL[openService.level]}{openService.updatedAt ? ` · ${relativeTime(openService.updatedAt, now)}` : ""}</small>
                </span>
                <span className="sd-desc">
                  {openService.incident ? `${openService.incident}${openService.description && openService.description !== openService.incident ? ` — ${openService.description}` : ""}` : openService.description}
                  {openService.recentIncident && (
                    <span className="sd-event-inline">{openService.recentIncident.title} · 事件状态：{incidentStatusLabel(openService.recentIncident.status)}</span>
                  )}
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => openExternal(openService.url)}><ExternalLink size={13} /> 官网</button>
              </div>
            </div>
          )}

          {trouble.length > 0 && (
            <div className="status-trouble-bar">
              {trouble.slice(0, 3).map((s) => (
                <button key={s.id} type="button" className={`status-trouble-item lv-${s.level}`} onClick={() => { if (!visible.some((v) => v.id === s.id)) setExpanded(true); setOpenId(s.id); }}>
                  <span>{levelIcon(s.level)}</span>
                  <strong>{s.name}</strong>
                  <span>{s.incident || s.description || LEVEL_LABEL[s.level]}</span>
                </button>
              ))}
              {trouble.length > 3 && <span className="status-more">另有 {trouble.length - 3} 个异常，点击「全部」查看</span>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
