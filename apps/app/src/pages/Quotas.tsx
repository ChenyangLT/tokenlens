import React, { useMemo, useState } from "react";
import { allQuotas, countdown, countdownFine, effectiveSnapshot, formatDate, formatMoney, getProvider, relativeTime, resolvePlan, worstQuota, type QuotaWindow } from "@tokenlens/core";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock, Edit3, Eye, Gauge, Infinity as InfinityIcon, Info, ListFilter, MoreHorizontal, RefreshCw, ShieldCheck } from "lucide-react";
import { useApp } from "../store";
import { ActionMenu, Bar, EmptyState, PageHead, ProviderMark, Tag, useNow } from "../components/ui";

type QFilter = "all" | "risk" | "ok";

function quotaState(q: QuotaWindow): "danger" | "warn" | "ok" | "unlimited" {
  if (q.unlimited) return "unlimited";
  if (q.usedPct >= 90) return "danger";
  if (q.usedPct >= 75) return "warn";
  return "ok";
}

function quotaValueLabel(q: QuotaWindow): string {
  if (q.unlimited) return "不限量";
  if (q.used !== undefined && q.limit !== undefined) {
    const u = q.unit ?? "";
    return `${Math.round(q.used).toLocaleString("zh-CN")} / ${Math.round(q.limit).toLocaleString("zh-CN")} ${u}`;
  }
  if (q.remaining !== undefined) return `剩余 ${Math.round(q.remaining).toLocaleString("zh-CN")} ${q.unit ?? ""}`;
  return `已用 ${Math.round(q.usedPct)}%`;
}

export default function Quotas() {
  const { data, refresh, refreshingIds, openDetail, openAdd, setTab } = useApp();
  const now = useNow(1000);
  const [filter, setFilter] = useState<QFilter>("all");
  const connections = data?.connections ?? [];
  const settings = data?.settings;

  const withQuotas = useMemo(
    () => connections.filter((c) => c.enabled && allQuotas(c).length > 0).sort((a, b) => (worstQuota(b)?.usedPct ?? 0) - (worstQuota(a)?.usedPct ?? 0)),
    [connections]
  );
  const riskCount = withQuotas.filter((c) => (worstQuota(c)?.usedPct ?? 0) >= 90).length;
  const warnCount = withQuotas.filter((c) => { const u = worstQuota(c)?.usedPct ?? 0; return u >= 75 && u < 90; }).length;
  const shown = withQuotas.filter((c) => {
    if (filter === "all") return true;
    const u = worstQuota(c)?.usedPct ?? 0;
    return filter === "risk" ? u >= 75 : u < 75;
  });
  const allWindows: { conn: (typeof connections)[number]; q: QuotaWindow }[] = [];
  for (const c of withQuotas) for (const q of allQuotas(c)) allWindows.push({ conn: c, q: q });
  const avgRemaining = allWindows.filter((w) => !w.q.unlimited).length
    ? allWindows.filter((w) => !w.q.unlimited).reduce((a, w) => a + (100 - w.q.usedPct), 0) / allWindows.filter((w) => !w.q.unlimited).length
    : 100;
  const filterOptions: { value: QFilter; label: string }[] = [
    { value: "all", label: `全部 ${withQuotas.length}` },
    { value: "risk", label: `需关注 ${riskCount + warnCount}` },
    { value: "ok", label: `充足 ${withQuotas.length - riskCount - warnCount}` },
  ];
  const filterLabel = filterOptions.find((o) => o.value === filter)?.label ?? "全部";

  if (!settings) return null;

  return (
    <div className="page quotas-page">
      <PageHead
        eyebrow="额度"
        title="套餐额度哨兵"
        desc="5 小时、5 天、每周、每月与加量包窗口实时汇总，快用完时会提前提醒你"
        actions={<button className="btn btn-ghost" onClick={() => void refresh()} disabled={refreshingIds.size > 0}><RefreshCw size={16} className={refreshingIds.size > 0 ? "spin" : ""} /> 刷新额度</button>}
      />

      {withQuotas.length === 0 ? (
        <div className="card enter">
          <EmptyState
            icon={<Gauge size={28} />}
            title="还没有可以监控的套餐额度"
            body="连接 Kimi Code、智谱 GLM Coding Plan、Claude Code、Codex · ChatGPT、GitHub Copilot 或 OpenRouter，这里会展示每个时间窗口的剩余比例与重置倒计时。"
            action={
              <ActionMenu
                label="连接编程套餐"
                icon={<Gauge size={16} />}
                variant="primary"
                items={[
                  { label: "Kimi Code", onClick: () => openAdd({ providerId: "kimi-code" }) },
                  { label: "智谱 GLM Coding Plan", onClick: () => openAdd({ providerId: "zhipu" }) },
                  { label: "Claude Code", onClick: () => openAdd({ providerId: "claude-code" }) },
                  { label: "Codex · ChatGPT", onClick: () => openAdd({ providerId: "codex" }) },
                  { label: "GitHub Copilot", onClick: () => openAdd({ providerId: "copilot" }) },
                  { label: "OpenRouter", onClick: () => openAdd({ providerId: "openrouter" }) },
                  { label: "浏览全部服务商", onClick: () => openAdd() },
                ]}
              />
            }
          />
        </div>
      ) : (
        <>
          <div className="quota-summary enter-stagger">
            <div className="card qs-card">
              <div className="qs-icon qs-icon-green"><ShieldCheck size={20} /></div>
              <div><span>平均剩余</span><strong>{avgRemaining.toFixed(0)}%</strong></div>
              <div className="qs-remain-bar"><Bar pct={avgRemaining} tone={avgRemaining >= 50 ? "green" : avgRemaining >= 25 ? "orange" : "danger"} height={6} /></div>
            </div>
            <div className="card qs-card">
              <div className="qs-icon qs-icon-orange"><AlertTriangle size={20} /></div>
              <div><span>额度偏紧</span><strong>{riskCount + warnCount}</strong><small>{riskCount} 个 ≥ 90% · {warnCount} 个 ≥ 75%</small></div>
            </div>
            <div className="card qs-card">
              <div className="qs-icon qs-icon-ink"><Gauge size={20} /></div>
              <div><span>监控中的套餐</span><strong>{withQuotas.length}</strong><small>共 {allWindows.length} 个额度窗口</small></div>
            </div>
            <div className="card qs-card">
              <div className="qs-icon qs-icon-blue"><Clock size={20} /></div>
              <div><span>最近一次重置</span><strong className="qs-time">{(() => {
                const next = allWindows.filter((w) => w.q.resetAt && new Date(w.q.resetAt).getTime() > now.getTime()).sort((a, b) => new Date(a.q.resetAt!).getTime() - new Date(b.q.resetAt!).getTime())[0];
                return next ? `${next.conn.label} · ${next.q.label}` : "暂无";
              })()}</strong><small>{(() => {
                const next = allWindows.filter((w) => w.q.resetAt && new Date(w.q.resetAt).getTime() > now.getTime()).sort((a, b) => new Date(a.q.resetAt!).getTime() - new Date(b.q.resetAt!).getTime())[0];
                return next ? countdown(next.q.resetAt, now) : "等待同步";
              })()}</small></div>
            </div>
          </div>

          <div className="toolbar enter">
            <ActionMenu
              label={filterLabel}
              icon={<ListFilter size={15} />}
              ariaLabel="筛选额度"
              items={filterOptions.map((o) => ({ label: o.label, active: filter === o.value, onClick: () => setFilter(o.value) }))}
            />
            <span className="toolbar-hint"><Clock size={14} /> 每 15 分钟自动刷新 · 倒计时实时更新</span>
          </div>

          {shown.length === 0 ? (
            <div className="card enter"><EmptyState icon={<CheckCircle2 size={26} />} title={filter === "risk" ? "所有套餐额度都很充足" : "没有符合条件的套餐"} body={filter === "risk" ? "没有任何窗口使用超过 75%，继续保持。" : "试试切换上面的筛选条件。"} /></div>
          ) : (
            <div className="quota-panels">
              {shown.map((c, idx) => {
                const p = getProvider(c.providerId);
                const plan = resolvePlan(c);
                const quotas = allQuotas(c);
                const worst = worstQuota(c);
                const busy = refreshingIds.has(c.id);
                const snap = effectiveSnapshot(c);
                return (
                  <section key={c.id} className={`card quota-panel ${worst && worst.usedPct >= 90 ? "quota-panel-risk" : ""}`} style={{ animationDelay: `${Math.min(idx * 70, 420)}ms` }}>
                    <header className="qp-head">
                      <ProviderMark providerId={c.providerId} size={44} rounded={14} />
                      <div className="qp-title">
                        <div><strong>{c.label}</strong><Tag tone="neutral">{plan?.name ?? p.name}</Tag></div>
                        <span>{snap?.sourceLabel ?? p.name} · 更新于 {relativeTime(c.lastSyncAt, now)}</span>
                      </div>
                      {worst && (
                        <div className="qp-worst">
                          <span>最高已用</span>
                          <strong className={worst.usedPct >= 90 ? "text-danger" : worst.usedPct >= 75 ? "text-orange" : ""}>{worst.unlimited ? "不限" : `${Math.round(worst.usedPct)}%`}</strong>
                        </div>
                      )}
                    </header>
                    <div className="qp-rows">
                      {quotas.map((q) => {
                        const st = quotaState(q);
                        return (
                          <div key={q.id} className={`qp-row qp-${st}`}>
                            <div className="qp-row-head">
                              <div className="qp-row-label">
                                <strong>{q.label}</strong>
                                {(q.windowLabel ?? (q.windowSeconds ? windowLabel(q.windowSeconds) : q.category ? CATEGORY_LABEL[q.category] : undefined)) ? <Tag tone="neutral">{q.windowLabel ?? (q.windowSeconds ? windowLabel(q.windowSeconds) : q.category ? CATEGORY_LABEL[q.category] : "")}</Tag> : null}
                                {q.pool && <Tag tone="blue">{q.pool}</Tag>}
                                {st === "danger" && <Tag tone="danger">即将用尽</Tag>}
                                {st === "warn" && <Tag tone="orange">留意</Tag>}
                                {st === "unlimited" && <Tag tone="green">不限</Tag>}
                              </div>
                              <div className="qp-row-num">
                                <strong>{q.unlimited ? "∞" : `${Math.max(0, 100 - q.usedPct).toFixed(q.usedPct % 1 === 0 ? 0 : 1)}%`}</strong>
                                <span>{q.unlimited ? <><InfinityIcon size={13} /> 无限制</> : "剩余"}</span>
                              </div>
                            </div>
                            <Bar pct={q.unlimited ? 100 : Math.max(0, 100 - q.usedPct)} tone={q.unlimited ? "green" : st === "danger" ? "danger" : st === "warn" ? "orange" : "green"} height={10} />
                            <div className="qp-row-foot">
                              <span>{quotaValueLabel(q)}</span>
                              <span className="qp-reset">
                                {q.resetAt ? <><Clock size={13} /> <b className="qp-count">{countdownFine(q.resetAt, now)}</b> 后重置 · {formatDate(q.resetAt, true)}</> : q.note ?? "重置时间由服务商决定"}
                              </span>
                            </div>
                            {q.note && q.resetAt && <p className="qp-note"><Info size={13} /> {q.note}</p>}
                          </div>
                        );
                      })}
                    </div>
                    <footer className="qp-foot">
                      <span>{plan?.price !== undefined ? `套餐 ${formatMoney(plan.price, plan.currency ?? "USD", { hide: settings.hideAmounts })} / ${plan.cycle === "yearly" ? "年" : "月"}` : "额度由服务商实时返回"}</span>
                      <div>
                        <ActionMenu
                          small
                          label="管理"
                          icon={<MoreHorizontal size={15} />}
                          align="right"
                          items={[
                            { label: busy ? "刷新中…" : "刷新此套餐", icon: <RefreshCw size={15} className={busy ? "spin" : ""} />, disabled: busy, onClick: () => void refresh([c.id]) },
                            { label: "查看账户详情", icon: <Eye size={15} />, onClick: () => openDetail(c.id) },
                            { label: "编辑连接", icon: <Edit3 size={15} />, onClick: () => openAdd({ connectionId: c.id }) },
                          ]}
                        />
                      </div>
                    </footer>
                  </section>
                );
              })}
            </div>
          )}

          <div className="card soft-empty enter">
            <div className="soft-empty-icon"><Info size={20} /></div>
            <div><strong>还有更多额度没有接入？</strong><p>ChatGPT、Claude、Cursor、Gemini、Grok 等手动订阅可以在「订阅」页记录费用和续费日；编程套餐支持自动读取窗口额度。</p></div>
            <button className="btn btn-ghost btn-sm" onClick={() => setTab("subs")}>查看订阅</button>
          </div>
        </>
      )}
    </div>
  );
}

const CATEGORY_LABEL: Record<NonNullable<QuotaWindow["category"]>, string> = {
  short: "短周期窗口", weekly: "每周窗口", monthly: "每月窗口", addon: "加量包", other: "额度窗口",
};

function windowLabel(sec: number): string {
  if (sec >= 86400 * 6) return "每周窗口";
  if (sec >= 86400) return "每日窗口";
  if (sec >= 3600 * 4) return "5 小时窗口";
  if (sec >= 3600) return "每小时窗口";
  return "短窗口";
}
