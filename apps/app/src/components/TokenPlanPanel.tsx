import React, { useMemo, useState } from "react";
import { countdownFine, formatNumber, type TokenPlanDetail } from "@tokenlens/core";
import { Activity, CalendarClock, ChevronDown, ChevronUp, Clock, Cpu, Info, Layers, PackageOpen, Sparkles } from "lucide-react";
import { Bar, Tag, useNow } from "./ui";

function fullTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function credits(n?: number): string {
  if (n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function addonStatus(s?: string): string {
  if (!s) return "生效中";
  const map: Record<string, string> = { ACTIVE: "生效中", VALID: "生效中", NORMAL: "生效中", EXPIRED: "已过期", CLOSED: "已关闭", RELEASED: "已释放" };
  return map[s.toUpperCase()] ?? s;
}

const MODEL_PREVIEW = 8;

export function TokenPlanPanel({ detail }: { detail: TokenPlanDetail }) {
  const now = useNow(1000);
  const [showAllModels, setShowAllModels] = useState(false);
  const daily = detail.dailyUsage ?? [];
  const maxDaily = useMemo(() => Math.max(1, ...daily.map((d) => d.total ?? 0)), [daily]);
  const total7d = useMemo(() => daily.reduce((a, d) => a + (d.total ?? 0), 0), [daily]);
  const models = detail.models ?? [];
  const shownModels = showAllModels ? models : models.slice(0, MODEL_PREVIEW);
  const addons = detail.addons ?? [];
  const qc = detail.quotaConfig;
  const usedPct = detail.usedPct ?? (detail.remainingPct !== undefined ? 100 - detail.remainingPct : undefined);
  const tone = usedPct === undefined ? "green" : usedPct >= 90 ? "danger" : usedPct >= 75 ? "orange" : "green";
  const statusOk = detail.statusCode === "VALID" || detail.statusCode === "ACTIVE" || detail.statusCode === "NORMAL";

  return (
    <section className="detail-section tokenplan-section">
      <div className="detail-sec-head">
        <h3><Sparkles size={15} /> Token Plan 套餐详情</h3>
        <span>{detail.edition ?? "个人版"}{detail.specName ? ` · ${detail.specName} 套餐` : ""} · 最后更新 {fullTime(detail.updatedAt)}</span>
      </div>

      <div className="tp-card">
        <div className="tp-hero">
          <div className="tp-hero-main">
            <div className="tp-badges">
              {detail.status && <Tag tone={statusOk ? "green" : "neutral"}>{detail.status}</Tag>}
              {detail.edition && <Tag tone="ink">{detail.edition}{detail.specName ? ` · ${detail.specName} 套餐` : ""}</Tag>}
              {detail.autoRenew !== undefined && <Tag tone={detail.autoRenew ? "green" : "neutral"}><CalendarClock size={11} /> 自动续费{detail.autoRenew ? "开" : "关"}</Tag>}
            </div>
            <div className="tp-remaining-head">
              <span className="tp-label">套餐额度剩余量</span>
              {detail.remainingDays !== undefined && <span className="tp-days"><Clock size={12} /> 剩余 {detail.remainingDays} 天</span>}
            </div>
            <div className="tp-remaining-num">
              <strong>{credits(detail.remainingCredits)}</strong>
              {detail.remainingPct !== undefined && <span>{detail.remainingPct.toFixed(detail.remainingPct % 1 === 0 ? 0 : 1)}%</span>}
            </div>
            <span className="tp-sub">总量 {credits(detail.totalCredits)} Credits · 已用 {credits(detail.usedCredits)} Credits{detail.usageUnit ? ` · 单位 ${detail.usageUnit === "tokens" ? "Tokens" : detail.usageUnit}` : ""}</span>
            {usedPct !== undefined && <Bar pct={detail.remainingPct !== undefined ? detail.remainingPct : Math.max(0, 100 - usedPct)} tone={tone} height={10} />}
            <div className="tp-remaining-foot">
              <span>已用 {usedPct !== undefined ? `${usedPct.toFixed(2)}%` : "—"}</span>
              <span>{detail.resetAt ? <><Clock size={12} /> {countdownFine(detail.resetAt, now)} 后重置 · {fullTime(detail.resetAt)}</> : "重置时间 —"}</span>
            </div>
          </div>
          <div className="tp-metrics">
            <div><span>状态</span><strong>{detail.status ?? "—"}</strong></div>
            <div><span>剩余天数</span><strong>{detail.remainingDays !== undefined ? `${detail.remainingDays} 天` : "—"}</strong></div>
            <div><span>开始时间</span><strong>{fullTime(detail.startAt)}</strong></div>
            <div><span>到期时间</span><strong>{fullTime(detail.endAt)}</strong></div>
            <div><span>重置时间</span><strong>{fullTime(detail.resetAt)}</strong></div>
            <div><span>自动续费</span><strong>{detail.autoRenew === undefined ? "—" : detail.autoRenew ? "开" : "关"}</strong></div>
          </div>
        </div>

        {(qc || detail.instanceCode || detail.region) && (
          <div className="tp-config">
            {qc && (
              <div className="tp-config-block">
                <div className="tp-config-title"><Layers size={14} /> 套餐额度配置</div>
                <div className="tp-config-grid">
                  <div><span>5 小时窗口上限</span><strong>{qc.fiveHour !== undefined ? `${credits(qc.fiveHour)} Credits` : "—"}</strong></div>
                  <div><span>月度额度上限</span><strong>{qc.monthly !== undefined ? `${credits(qc.monthly)} Credits` : "—"}</strong></div>
                  <div><span>加油包额度</span><strong>{qc.addonExtraBundle !== undefined ? `${credits(qc.addonExtraBundle)} Credits / 包` : "—"}</strong></div>
                </div>
                <p className="tp-config-note"><Info size={12} /> 控制台仅提供 5 小时窗口上限，未提供 5 小时已用量接口；月度用量与下方 7 天明细为实时数据。</p>
              </div>
            )}
            <div className="tp-config-block tp-meta-block">
              <div className="tp-config-title"><Info size={14} /> 套餐信息</div>
              <div className="tp-config-grid">
                <div><span>订阅实例</span><strong className="tp-mono">{detail.instanceCode ?? "—"}</strong></div>
                <div><span>区域</span><strong>{detail.region ?? "—"}</strong></div>
                <div><span>档位</span><strong>{detail.specName ?? detail.specCode ?? "—"}</strong></div>
              </div>
            </div>
          </div>
        )}

        <div className="tp-block">
          <div className="tp-block-head">
            <h4><Activity size={15} /> 近 7 天模型用量</h4>
            <span>合计 {formatNumber(total7d)} Tokens · {daily.length} 天</span>
          </div>
          {daily.length ? (
            <>
              <div className="tp-chart-legend">
                <span><i className="tp-dot tp-dot-in" /> 输入 Tokens</span>
                <span><i className="tp-dot tp-dot-out" /> 输出 Tokens</span>
                <span><i className="tp-dot tp-dot-img" /> 图片 Tokens</span>
                <span><i className="tp-dot tp-dot-other" /> 其他</span>
              </div>
              <div className="tp-chart" role="img" aria-label="近 7 天模型用量柱状图">
                {daily.map((d) => {
                  const total = d.total ?? 0;
                  const input = d.input ?? 0;
                  const output = d.output ?? 0;
                  const image = d.image ?? 0;
                  const other = Math.max(0, total - input - output - image);
                  const h = total > 0 ? Math.max(3, (total / maxDaily) * 100) : 0;
                  const pctOf = (v: number) => total > 0 ? `${(v / total) * 100}%` : "0%";
                  return (
                    <div key={d.date} className="tp-col" tabIndex={0}>
                      <div className="tp-col-area">
                        <div className="tp-col-bar" style={{ height: `${h}%` }}>
                          {other > 0 && <i className="tp-seg tp-seg-other" style={{ height: pctOf(other) }} />}
                          {image > 0 && <i className="tp-seg tp-seg-img" style={{ height: pctOf(image) }} />}
                          {output > 0 && <i className="tp-seg tp-seg-out" style={{ height: pctOf(output) }} />}
                          {input > 0 && <i className="tp-seg tp-seg-in" style={{ height: pctOf(input) }} />}
                        </div>
                        <div className="tp-tip" role="tooltip">
                          <strong>{d.date}</strong>
                          <span><em>总计</em><b>{total.toLocaleString("zh-CN")}</b></span>
                          <span><em>输入</em><b>{input.toLocaleString("zh-CN")}</b></span>
                          <span><em>输出</em><b>{output.toLocaleString("zh-CN")}</b></span>
                          <span><em>图片</em><b>{image.toLocaleString("zh-CN")}</b></span>
                          <span><em>缓存</em><b>{(d.cached ?? 0).toLocaleString("zh-CN")}</b></span>
                        </div>
                      </div>
                      <span className="tp-col-label">{d.date.slice(5)}</span>
                      <span className="tp-col-total">{formatNumber(total)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="tp-table-wrap">
                <table className="tp-table">
                  <thead><tr><th>日期</th><th>总计</th><th>输入</th><th>输出</th><th>图片</th><th>缓存</th></tr></thead>
                  <tbody>
                    {daily.map((d) => (
                      <tr key={d.date}>
                        <td>{d.date}</td>
                        <td><strong>{formatNumber(d.total ?? 0)}</strong></td>
                        <td>{formatNumber(d.input ?? 0)}</td>
                        <td>{formatNumber(d.output ?? 0)}</td>
                        <td>{formatNumber(d.image ?? 0)}</td>
                        <td>{formatNumber(d.cached ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="tp-empty">暂无近 7 天用量数据（可能接口暂未返回或该时间段没有调用）。</p>
          )}
        </div>

        <div className="tp-block">
          <div className="tp-block-head">
            <h4><PackageOpen size={15} /> 订阅加油包</h4>
            <span>共 {detail.addonTotal ?? addons.length} 个 · 加油包额度上限 {qc?.addonExtraBundle !== undefined ? `${credits(qc.addonExtraBundle)} Credits / 包` : "—"}</span>
          </div>
          {addons.length ? (
            <ul className="tp-addon-list">
              {addons.map((a, i) => (
                <li key={a.id ?? i} className="tp-addon">
                  <div className="tp-addon-main">
                    <strong>{a.name}</strong>
                    <span>{a.id ? `实例 ${a.id}` : "Token Plan 加油包"}{a.id ? " · " : ""}{addonStatus(a.status)}</span>
                  </div>
                  <div className="tp-addon-nums">
                    <span>总量 <b>{credits(a.totalCredits)}</b></span>
                    <span>已用 <b>{credits(a.usedCredits)}</b></span>
                    <span>剩余 <b>{credits(a.remainingCredits)}</b></span>
                  </div>
                  <div className="tp-addon-times">
                    <span>开始 {fullTime(a.startAt)}</span>
                    <span>到期 {fullTime(a.expireAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tp-empty">暂无生效中的订阅加油包。当前套餐额度为 {credits(detail.totalCredits)} Credits{detail.addonTotal ? `（共 ${detail.addonTotal} 个加油包记录）` : ""}。</p>
          )}
        </div>

        <div className="tp-block">
          <div className="tp-block-head">
            <h4><Cpu size={15} /> 支持模型</h4>
            <span>共 {detail.modelTotal ?? models.length} 个模型{models.length > MODEL_PREVIEW ? ` · 当前显示 ${shownModels.length} 个` : ""}</span>
          </div>
          {models.length ? (
            <>
              <ul className="tp-model-list">
                {shownModels.map((m) => (
                  <li key={m.id} className="tp-model">
                    <div className="tp-model-head">
                      <strong>{m.name}</strong>
                      {m.isNew && <Tag tone="green">New</Tag>}
                      {m.badgeLabel && <Tag tone="orange" className="tp-badge" >{m.badgeLabel}</Tag>}
                      <span className="tp-model-id">{m.id}</span>
                    </div>
                    <div className="tp-model-tags">
                      {m.provider && <Tag tone="neutral">{m.provider}</Tag>}
                      {(m.capabilities ?? []).map((c) => <Tag key={c} tone="blue">{c}</Tag>)}
                      {(m.editions ?? []).map((e) => <Tag key={e} tone="neutral">{e === "PERSONAL" ? "个人版" : e === "TEAM" ? "团队版" : e}</Tag>)}
                    </div>
                    {m.badgeDescription && <p className="tp-model-badge-desc">{m.badgeDescription}</p>}
                    {m.description && <p className="tp-model-desc">{m.description}</p>}
                  </li>
                ))}
              </ul>
              {models.length > MODEL_PREVIEW && (
                <button type="button" className="btn btn-ghost btn-sm tp-more" onClick={() => setShowAllModels((v) => !v)}>
                  {showAllModels ? <><ChevronUp size={14} /> 收起模型列表</> : <><ChevronDown size={14} /> 展开全部 {models.length} 个模型</>}
                </button>
              )}
            </>
          ) : (
            <p className="tp-empty">暂无支持模型列表。</p>
          )}
        </div>
      </div>
    </section>
  );
}
