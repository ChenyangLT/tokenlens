import React, { useMemo, useState } from "react";
import { allQuotas, effectiveAlerts, effectiveSnapshot, formatDate, formatMoney, getProvider, isManualProvider, peakStatusFor, relativeTime, resolvePlan, toCny, worstQuota, type ConnectionView } from "@tokenlens/core";
import {
  AlertCircle, BellOff, ChevronRight, CirclePause, CirclePlay, Clock, Edit3, Eye, EyeOff, Flame, MoreHorizontal, Plus, RefreshCw, Search, Sparkles, Trash2, Wallet, Zap, X,
} from "lucide-react";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { ActionMenu, BalanceText, Bar, Dot, EmptyState, PageHead, ProviderMark, QuotaMini, Segmented, Spinner, Tag, useNow } from "../components/ui";

type Filter = "all" | "attention" | "api" | "quota" | "sub";

function accountType(c: ConnectionView): "api" | "quota" | "sub" {
  const p = getProvider(c.providerId);
  if (c.authMode === "manual") return "sub";
  if (p.tags.includes("编程套餐")) return "quota";
  return "api";
}

export default function Accounts() {
  const { data, refresh, refreshingIds, toast, confirm, removeConnection, updateConnection, openAdd, openDetail, setTab, importDemo } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const now = useNow(30000);
  const connections = data?.connections ?? [];
  const settings = data?.settings;
  if (!settings) return null;

  const counts = useMemo(() => {
    const base = { all: connections.length, attention: 0, api: 0, quota: 0, sub: 0 };
    for (const c of connections) {
      const type = accountType(c);
      base[type] += 1;
      const worst = worstQuota(c);
      const effA = effectiveAlerts(c, settings);
      const low = c.snapshot?.balance && effA.lowBalanceCny !== null && !effA.muted ? toCny(c.snapshot.balance, settings.fxUSDCNY) < effA.lowBalanceCny : false;
      const quotaRisk = worst && effA.quotaWarnPct !== null && !effA.muted && worst.usedPct >= Math.max(effA.quotaWarnPct, 75);
      if (c.lastError || low || quotaRisk) base.attention += 1;
    }
    return base;
  }, [connections, settings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return connections.filter((c) => {
      const p = getProvider(c.providerId);
      if (q && !(c.label.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q))) return false;
      if (filter === "all") return true;
      if (filter === "attention") {
        const worst = worstQuota(c);
        const effA = effectiveAlerts(c, settings);
        const low = c.snapshot?.balance && effA.lowBalanceCny !== null && !effA.muted ? toCny(c.snapshot.balance, settings.fxUSDCNY) < effA.lowBalanceCny : false;
        const quotaRisk = worst && effA.quotaWarnPct !== null && !effA.muted && worst.usedPct >= Math.max(effA.quotaWarnPct, 75);
        return Boolean(c.lastError) || low || Boolean(quotaRisk);
      }
      return accountType(c) === filter;
    });
  }, [connections, filter, query, settings]);

  const toggleEnabled = async (c: ConnectionView) => {
    await updateConnection(c.id, { enabled: !c.enabled });
  };

  const askRemove = (c: ConnectionView) => {
    confirm({
      title: `移除「${c.label}」？`,
      body: "将删除这个连接在本机保存的密钥和快照，历史记录中属于它的数据也会一起清掉。此操作无法撤销。",
      confirmLabel: "确认移除",
      danger: true,
      onConfirm: async () => { await removeConnection(c.id); },
    });
  };

  return (
    <div className="page accounts-page">
      <PageHead
        eyebrow="账户"
        title="我的 AI 账户"
        desc={`${connections.length} 个连接 · ${counts.attention} 个需要关注 · 密钥只保存在这台设备上`}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => setTab("quotas")}>额度总览</button>
            <button className="btn btn-primary" onClick={() => openAdd()}><Plus size={17} /> 添加账号</button>
          </>
        }
      />

      {data?.demo && (
        <div className="notice notice-ink enter">
          <Sparkles size={18} />
          <div><strong>当前展示的是演示数据</strong><span>所有余额与额度都是虚构示例。添加真实账户或清空数据后即可开始真实同步。</span></div>
          <button className="btn btn-ghost btn-sm" onClick={() => openAdd()}>添加真实账户</button>
        </div>
      )}

      <div className="toolbar enter">
        <div className="search-box">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索名称或服务商…" aria-label="搜索账户" />
          {query && <button className="search-clear" onClick={() => setQuery("")} aria-label="清空搜索"><X size={14} /></button>}
        </div>
        <div className="filter-chips" role="tablist" aria-label="账户筛选">
          {([["all", "全部"], ["attention", "需关注"], ["api", "按量 API"], ["quota", "编程套餐"], ["sub", "订阅"]] as [Filter, string][]).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={filter === v} className={`chip ${filter === v ? "chip-on" : ""}`} onClick={() => setFilter(v)}>
              {l}<span>{counts[v]}</span>
            </button>
          ))}
        </div>
      </div>

      {connections.length === 0 ? (
        <div className="card enter">
          <EmptyState
            icon={<Wallet size={28} />}
            title="还没有连接任何 AI 账户"
            body="DeepSeek、Kimi、通义千问、MiniMax、OpenRouter、GitHub Copilot、Claude Code 等 30+ 家服务，填一个 Key、登录本机 CLI 或扫码授权就能自动获取余额与额度。"
            action={
              <div className="empty-actions">
                <button className="btn btn-primary" onClick={() => openAdd()}><Plus size={16} /> 连接第一个账户</button>
                <button className="btn btn-ghost" onClick={() => void importDemo()}>先看看演示数据</button>
              </div>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card enter"><EmptyState icon={<Search size={26} />} title="没有匹配的账户" body="换个关键词，或者切换上面的筛选条件。" /></div>
      ) : (
        <div className="account-grid">
          {filtered.map((c, idx) => {
            const p = getProvider(c.providerId);
            const snap = effectiveSnapshot(c);
            const quotas = allQuotas(c);
            const worst = worstQuota(c);
            const plan = resolvePlan(c);
            const type = accountType(c);
            const manual = isManualProvider(c.providerId);
            const effA = effectiveAlerts(c, settings);
            const low = snap?.balance && effA.lowBalanceCny !== null ? toCny(snap.balance, settings.fxUSDCNY) < effA.lowBalanceCny : false;
            const peak = settings.showPeak ? peakStatusFor(c.providerId, now.getTime(), c.meta?.region) : null;
            const busy = refreshingIds.has(c.id);
            return (
              <article key={c.id} className={`account-card ${!c.enabled ? "is-paused" : ""} ${c.lastError ? "has-error" : ""}`} style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}>
                <div className="acc-head">
                  <ProviderMark providerId={c.providerId} size={44} rounded={14} muted={!c.enabled} />
                  <div className="acc-title">
                    <div className="acc-name-row">
                      <strong>{c.label}</strong>
                      {type === "quota" && <Tag tone="ink">套餐</Tag>}
                      {type === "sub" && <Tag tone="blue">订阅</Tag>}
                      {peak && <Tag tone={peak.inPeak ? "orange" : "green"}>{peak.inPeak ? <><Flame size={11} /> 高峰</> : "谷时"}</Tag>}
                      {effA.muted && <Tag tone="neutral"><BellOff size={11} /> 已静音</Tag>}
                      {data?.demo && <Tag tone="neutral">演示</Tag>}
                    </div>
                    <span>{plan?.name ?? p.name}{c.enabled ? "" : " · 已暂停"}{manual ? " · 手动记录" : c.hasSecret ? "" : " · 缺少密钥"}</span>
                  </div>
                  <div className="acc-menu-wrap">
                    <ActionMenu
                      iconOnly
                      icon={<MoreHorizontal size={18} />}
                      label="更多操作"
                      items={[
                        { label: "查看详情", icon: <Eye size={15} />, onClick: () => openDetail(c.id) },
                        { label: "编辑连接", icon: <Edit3 size={15} />, onClick: () => openAdd({ connectionId: c.id }) },
                        { label: c.enabled ? "暂停同步" : "恢复同步", icon: c.enabled ? <CirclePause size={15} /> : <CirclePlay size={15} />, onClick: () => void toggleEnabled(c) },
                        ...(p.consoleUrl ? [{ label: "打开官方控制台", icon: <Zap size={15} />, onClick: () => openExternal(p.consoleUrl!) }] : []),
                        { label: "移除连接", icon: <Trash2 size={15} />, danger: true, onClick: () => askRemove(c) },
                      ]}
                    />
                  </div>
                </div>

                <button className="acc-main" onClick={() => openDetail(c.id)}>
                  {snap?.balance ? (
                    <div className="acc-balance">
                      <span className="acc-caption">账户余额{low ? " · 偏低" : ""}</span>
                      <strong className={low ? "text-orange" : ""}><BalanceText snapshot={snap} /></strong>
                      <span className="acc-sub">
                        {snap.spend?.month !== undefined ? `本月已用 ${formatMoney(snap.spend.month, snap.spend.currency, { hide: settings.hideAmounts })}` : snap.sourceLabel}
                      </span>
                    </div>
                  ) : quotas.length > 0 ? (
                    <div className="acc-quota-hero">
                      <div className="acc-quota-top">
                        <div>
                          <span className="acc-caption">{worst ? `${worst.label}剩余` : "套餐额度"}</span>
                          <strong className={worst && worst.usedPct >= 90 ? "text-danger" : ""}>{worst ? (worst.unlimited ? "不限" : `${Math.round(100 - worst.usedPct)}%`) : "—"}</strong>
                        </div>
                        {worst && !worst.unlimited && <span className="acc-quota-used">已用 {Math.round(worst.usedPct)}%</span>}
                      </div>
                      {worst && <Bar pct={worst.unlimited ? 100 : Math.max(0, 100 - worst.usedPct)} tone={worst.unlimited ? "green" : worst.usedPct >= 90 ? "danger" : worst.usedPct >= 75 ? "orange" : "green"} height={8} />}
                      <span className="acc-sub">{worst?.resetAt ? `${worst.label}重置 ${formatDate(worst.resetAt, true)}` : snap?.sourceLabel}</span>
                    </div>
                  ) : (
                    <div className="acc-balance">
                      <span className="acc-caption">{manual ? "订阅记录" : "暂无余额数据"}</span>
                      <strong>{plan?.price !== undefined ? formatMoney(plan.price, plan.currency ?? "USD", { hide: settings.hideAmounts }) : "—"}</strong>
                      <span className="acc-sub">{plan?.renewAt ? `${formatDate(plan.renewAt)} 续费` : c.lastError ? "同步遇到问题" : "点击查看或刷新"}</span>
                    </div>
                  )}

                  {quotas.length > 0 && snap?.balance && (
                    <div className="acc-quotas">
                      <QuotaMini quotas={quotas} max={2} />
                    </div>
                  )}
                </button>

                {c.lastError && (
                  <div className="acc-error" role="alert"><AlertCircle size={14} /><span>{c.lastError}</span></div>
                )}

                <div className="acc-foot">
                  <span className="acc-sync">
                    {busy ? <><Spinner size={13} /> 同步中…</> : c.lastError ? <><Dot tone="danger" /> 同步失败</> : c.enabled ? <><Dot tone={manual ? "manual" : "ok"} /> {c.lastSyncAt ? relativeTime(c.lastSyncAt, now) : "尚未同步"}</> : <><Dot tone="neutral" /> 已暂停</>}
                  </span>
                  <div className="acc-actions">
                    {!manual && (
                      <button className="btn btn-ghost btn-sm" disabled={busy || !c.enabled} onClick={(e) => { e.stopPropagation(); void refresh([c.id]); }}>
                        <RefreshCw size={14} className={busy ? "spin" : ""} /> 刷新
                      </button>
                    )}
                    <button className="btn btn-ghost btn-sm" onClick={() => openDetail(c.id)}>详情 <ChevronRight size={14} /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {connections.length > 0 && (
        <div className="card add-more-card enter">
          <div className="add-more-icon"><Plus size={20} /></div>
          <div><strong>还想看别家的余额？</strong><span>还有 30 多家服务商可以连接，也支持手动记录任意订阅。</span></div>
          <button className="btn btn-ghost btn-sm" onClick={() => openAdd()}>添加更多</button>
        </div>
      )}
    </div>
  );
}
