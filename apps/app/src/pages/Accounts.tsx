import React, { useMemo, useState } from "react";
import { allQuotas, effectiveAlerts, effectiveSnapshot, formatDate, formatMoney, formatNumber, formatPct, getProvider, isManualProvider, peakStatusFor, relativeTime, resolvePlan, supportsTokenPlan, toCny, tokenPlanRemainingPct, worstQuota, type ConnectionView } from "@tokenlens/core";
import {
  AlertCircle, BellOff, ChevronRight, CirclePause, CirclePlay, Clock, Edit3, Eye, EyeOff, Flame, MoreHorizontal, Plus, RefreshCw, Search, Sparkles, Trash2, Wallet, Zap, X,
} from "lucide-react";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { ActionMenu, BalanceText, Bar, Dot, EmptyState, PageHead, ProviderMark, QuotaMini, Segmented, Spinner, Tag, useNow } from "../components/ui";
import { InnerSurface, resolveInnerCardBackground } from "../components/CardBackground";

function countdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "即将切换";
  const totalMin = Math.ceil(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d} 天 ${h} 小时`;
  if (h > 0) return `${h} 小时 ${m} 分`;
  return `${m} 分钟`;
}

function tpStatusLabel(status?: string): string {
  const s = (status ?? "").toLowerCase();
  if (!s) return "—";
  if (s.includes("active") || s.includes("normal") || s.includes("running") || s.includes("有效")) return "生效中";
  if (s.includes("expir") || s.includes("end") || s.includes("过期")) return "已到期";
  if (s.includes("freeze") || s.includes("suspend") || s.includes("暂停")) return "已暂停";
  return status!;
}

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
  const bjNow = new Date(now.getTime() + 8 * 3600_000);
  const dayPct = Math.max(0, Math.min(100, ((bjNow.getUTCHours() * 60 + bjNow.getUTCMinutes()) / 1440) * 100));

  const tpLowRisk = (c: ConnectionView) => {
    const effA = effectiveAlerts(c, settings);
    const pct = tokenPlanRemainingPct(c);
    return Boolean(c.snapshot?.tokenPlan) && !effA.muted && effA.tokenPlanLowPct !== null && pct !== undefined && pct <= effA.tokenPlanLowPct;
  };
  const counts = useMemo(() => {
    const base = { all: connections.length, attention: 0, api: 0, quota: 0, sub: 0 };
    for (const c of connections) {
      const type = accountType(c);
      base[type] += 1;
      const worst = worstQuota(c);
      const effA = effectiveAlerts(c, settings);
      const low = c.snapshot?.balance && effA.lowBalanceCny !== null && !effA.muted ? toCny(c.snapshot.balance, settings.fxUSDCNY) < effA.lowBalanceCny : false;
      const quotaRisk = worst && effA.quotaWarnPct !== null && !effA.muted && worst.usedPct >= Math.max(effA.quotaWarnPct, 75);
      if (c.lastError || low || quotaRisk || tpLowRisk(c)) base.attention += 1;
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
        return Boolean(c.lastError) || low || Boolean(quotaRisk) || tpLowRisk(c);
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
        <div className={`account-grid ${settings.mobileWidgetCards ? "mobile-widget-cards" : ""}`}>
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
            const tp = snap?.tokenPlan;
            const tpPct = tp?.remainingPct ?? (tp?.usedPct !== undefined ? 100 - tp.usedPct : undefined);
            return (
              <InnerSurface key={c.id} as="article" config={resolveInnerCardBackground(settings, c.providerId)} className={`account-card ${!c.enabled ? "is-paused" : ""} ${c.lastError ? "has-error" : ""} ${tp ? "has-tokenplan" : ""}`} style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}>
                <div className="acc-head">
                  <ProviderMark providerId={c.providerId} size={44} rounded={14} muted={!c.enabled} />
                  <div className="acc-title">
                    <div className="acc-name-row">
                      <strong>{c.label}</strong>
                      {(type === "quota" || tp) && <Tag tone="ink">{tp ? "Token Plan" : "套餐"}</Tag>}
                      {type === "sub" && <Tag tone="blue">订阅</Tag>}
                      {peak && <Tag tone={peak.inPeak ? "orange" : "green"}>{peak.inPeak ? <><Flame size={11} /> 高峰</> : "谷时"}</Tag>}
                      {effA.muted && <Tag tone="neutral"><BellOff size={11} /> 已静音</Tag>}
                      {data?.demo && <Tag tone="neutral">演示</Tag>}
                      {settings.showOffMode && <Tag tone="orange">装B</Tag>}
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
                  {tp ? (
                    <div className="acc-tp">
                      <div className="acc-tp-top">
                        <div>
                          <span className="acc-caption">{tp.edition ?? "个人版"}{tp.specName ? ` · ${tp.specName}` : ""} · 剩余额度</span>
                          <strong className={tpPct !== undefined && tpPct <= 10 ? "text-danger" : tpPct !== undefined && tpPct <= 25 ? "text-orange" : ""}>
                            {settings.hideAmounts ? "••••" : formatNumber(tp.remainingCredits ?? 0)}
                            <small> / {settings.hideAmounts ? "••••" : formatNumber(tp.totalCredits ?? 0)}</small>
                          </strong>
                        </div>
                        <div className="acc-tp-pct">
                          <strong>{tpPct !== undefined ? `${tpPct.toFixed(1)}%` : "—"}</strong>
                          <small>剩余{tp.usedPct !== undefined ? ` · 已用 ${tp.usedPct.toFixed(1)}%` : ""}</small>
                        </div>
                      </div>
                      <Bar pct={Math.max(0, Math.min(100, tpPct ?? 0))} tone={tpPct !== undefined && tpPct <= 10 ? "danger" : tpPct !== undefined && tpPct <= 25 ? "orange" : "green"} height={7} />
                      <div className="acc-tp-grid">
                        <span><em>状态</em><b>{tpStatusLabel(tp.status)}</b></span>
                        <span><em>剩余天数</em><b>{tp.remainingDays !== undefined ? `${tp.remainingDays} 天` : "—"}</b></span>
                        <span><em>重置时间</em><b>{formatDate(tp.resetAt ?? tp.endAt ?? "", true) || "—"}</b></span>
                        <span><em>自动续费</em><b>{tp.autoRenew === undefined ? "—" : tp.autoRenew ? "是" : "否"}</b></span>
                        <span><em>开始时间</em><b>{formatDate(tp.startAt ?? "", true) || "—"}</b></span>
                        <span><em>到期时间</em><b>{formatDate(tp.endAt ?? "", true) || "—"}</b></span>
                        {tp.quotaConfig && (
                          <span className="acc-tp-wide"><em>额度配置</em><b>
                            {tp.quotaConfig.fiveHour !== undefined ? `5 小时 ${formatNumber(tp.quotaConfig.fiveHour)}` : ""}
                            {tp.quotaConfig.monthly !== undefined ? ` · 月度 ${formatNumber(tp.quotaConfig.monthly)}` : ""}
                            {tp.quotaConfig.addonExtraBundle ? ` · 加油包 ${formatNumber(tp.quotaConfig.addonExtraBundle)}` : ""}
                          </b></span>
                        )}
                        <span className="acc-tp-wide"><em>实例 / 区域</em><b>{tp.instanceCode ?? "—"}{tp.region ? ` · ${tp.region}` : ""}</b></span>
                      </div>
                      {snap.balance && (
                        <div className="acc-tp-balance">
                          <div className="acc-balance">
                            <span className="acc-caption">账户余额{low ? " · 偏低" : ""}</span>
                            <strong className={low ? "text-orange" : ""}><BalanceText snapshot={snap} /></strong>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : snap?.balance ? (
                    <div className="acc-balance">
                      <span className="acc-caption">账户余额{low ? " · 偏低" : ""}</span>
                      <strong className={low ? "text-orange" : ""}><BalanceText snapshot={snap} /></strong>
                      <span className="acc-sub">
                        {snap.spend?.month !== undefined ? `本月已用 ${formatMoney(snap.spend.month, snap.spend.currency, { hide: settings.hideAmounts })}` : snap.sourceLabel}
                      </span>
                      {peak && (
                        <div className={`acc-peak ${peak.inPeak ? "is-peak" : "is-off"}`}>
                          <div className="acc-peak-row">
                            <span className="acc-peak-state"><Clock size={12} /> {peak.inPeak ? "高峰时段" : "谷时"}</span>
                            <span className="acc-peak-next">距{peak.nextLabel}还有 {countdown(peak.msToChange)}</span>
                          </div>
                          <div className="acc-peak-track" role="img" aria-label="今日高峰与谷时时间轴">
                            {peak.ruleId === "deepseek-offpeak" && (
                              <>
                                <span className="apt-peak" style={{ left: "37.5%", width: "12.5%" }} title="高峰 09:00–12:00" />
                                <span className="apt-peak" style={{ left: "58.333%", width: "16.667%" }} title="高峰 14:00–18:00" />
                              </>
                            )}
                            <span className="apt-now" style={{ left: `${dayPct}%` }} title="当前时间" />
                          </div>
                          <div className="acc-peak-axis">
                            <span style={{ left: "0%" }}>00:00</span>
                            <span style={{ left: "37.5%" }}>09:00</span>
                            <span style={{ left: "58.333%" }}>14:00</span>
                            <span style={{ left: "75%" }}>18:00</span>
                            <span style={{ left: "100%" }}>24:00</span>
                          </div>
                          <div className="acc-peak-legend">
                            <span><i className="apt-lg apt-lg-peak" />高峰（工作日）</span>
                            <span><i className="apt-lg apt-lg-off" />谷时 5 折</span>
                            <em>当前时段 {Math.round(peak.progress * 100)}%</em>
                          </div>
                          {peak.note && <p className="acc-peak-note">{peak.note}</p>}
                        </div>
                      )}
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

                  {!tp && quotas.length > 0 && snap?.balance && (
                    <div className="acc-quotas">
                      <QuotaMini quotas={quotas} max={2} />
                    </div>
                  )}
                </button>

                {!tp && (quotas.some((q) => !q.unlimited) || plan?.price !== undefined || (plan && !snap?.balance)) && (
                  <div className="acc-plan-summary">
                    {!snap?.balance && (
                      <div className="acc-plan-row"><span>账户余额</span><b>—</b></div>
                    )}
                    {quotas.filter((q) => !q.unlimited).slice(0, 3).map((q) => {
                      const rem = q.remaining ?? (q.limit !== undefined && q.used !== undefined ? q.limit - q.used : undefined);
                      return (
                        <div key={q.id} className="acc-plan-row">
                          <span>{q.label}</span>
                          <b>已用 {formatPct(q.usedPct)}{q.kind !== "percent" && rem !== undefined ? ` · 剩 ${settings.hideAmounts ? "••••" : formatNumber(rem)} ${q.unit ?? ""}` : ""}</b>
                        </div>
                      );
                    })}
                    {plan?.price !== undefined && (
                      <div className="acc-plan-row">
                        <span>{plan.source === "manual" ? "手动套餐" : "套餐费用"}</span>
                        <b>{formatMoney(plan.price, plan.currency ?? "CNY", { hide: settings.hideAmounts })}{plan.cycle === "yearly" ? "/年" : "/月"}{plan.renewAt ? ` · ${formatDate(plan.renewAt)} 续费` : ""}</b>
                      </div>
                    )}
                  </div>
                )}

                {supportsTokenPlan(c.providerId) && !tp && (
                  <div className="acc-plan-none">
                    <span>Token Plan</span>
                    <b>无</b>
                  </div>
                )}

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
              </InnerSurface>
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
