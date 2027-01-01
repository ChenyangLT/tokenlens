import React, { useEffect, useMemo, useState } from "react";
import {
  allQuotas, countdown, countdownFine, displayAmountCny, effectiveAlerts, effectiveSnapshot, formatDate, formatMoney, formatNumber, getProvider, resolvePlan, toCny, worstQuota, type AccountAlertOverride, type ConnectionView,
} from "@tokenlens/core";
import {
  AlertCircle, BellRing, CalendarClock, CirclePause, CirclePlay, Clock, CreditCard, Edit3, ExternalLink, KeyRound, RefreshCw, ReceiptText, Save, ShieldCheck, Trash2, TrendingUp, Wallet, Zap,
} from "lucide-react";
import { useApp, useConnection } from "../store";
import { openExternal } from "../backend";
import { Bar, BalanceText, MiniSparkline, ProviderMark, Segmented, Sheet, Spinner, Tag, Toggle, useNow } from "./ui";
import { TokenPlanPanel } from "./TokenPlanPanel";

function SelectMini({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <select className="input alert-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export default function ConnectionDetail() {
  const { detailId, closeDetail, data, refresh, refreshingIds, updateConnection, removeConnection, confirm, openAdd, toast } = useApp();
  const c = useConnection(detailId);
  const now = useNow(1000);
  const settingsNow = data?.settings;
  const [muted, setMuted] = useState(false);
  const [lowMode, setLowMode] = useState<"inherit" | "custom" | "off">("inherit");
  const [lowVal, setLowVal] = useState("");
  const [lowCur, setLowCur] = useState("CNY");
  const [quotaMode, setQuotaMode] = useState<"inherit" | "custom" | "off">("inherit");
  const [quotaVal, setQuotaVal] = useState("90");
  const [tpMode, setTpMode] = useState<"inherit" | "custom" | "off">("inherit");
  const [tpVal, setTpVal] = useState("20");
  const [resetMode, setResetMode] = useState<"off" | "custom">("off");
  const [resetVal, setResetVal] = useState("30");
  const [savingAlert, setSavingAlert] = useState(false);
  const alertKey = JSON.stringify(c?.alert ?? null);
  useEffect(() => {
    const a = c?.alert;
    setMuted(a?.muted === true);
    setLowMode(a?.lowBalance === null ? "off" : typeof a?.lowBalance === "number" ? "custom" : "inherit");
    setLowVal(typeof a?.lowBalance === "number" ? String(a.lowBalance) : "");
    setLowCur(a?.currency ?? c?.snapshot?.balance?.currency ?? "CNY");
    setQuotaMode(a?.quotaWarnPct === null ? "off" : typeof a?.quotaWarnPct === "number" ? "custom" : "inherit");
    setQuotaVal(typeof a?.quotaWarnPct === "number" ? String(a.quotaWarnPct) : String(settingsNow?.alertThresholdPct ?? 90));
    setTpMode(a?.tokenPlanPct === null ? "off" : typeof a?.tokenPlanPct === "number" ? "custom" : "inherit");
    setTpVal(typeof a?.tokenPlanPct === "number" ? String(a.tokenPlanPct) : String(settingsNow?.tokenPlanAlertPct ?? 20));
    setResetMode(typeof a?.resetBeforeMinutes === "number" ? "custom" : "off");
    setResetVal(typeof a?.resetBeforeMinutes === "number" ? String(a.resetBeforeMinutes) : "30");
  }, [c?.id, c?.providerId, alertKey]);

  const history = useMemo(() => {
    if (!c || !data) return [];
    return data.history
      .filter((h) => h.connectionId === c.id)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  }, [c, data]);

  if (!detailId) return null;
  if (!c) {
    return (
      <Sheet open onClose={closeDetail} title="账户详情">
        <div className="detail-missing">这个账户已经被移除了。</div>
      </Sheet>
    );
  }

  const p = getProvider(c.providerId);
  const settings = data!.settings;
  const snap = effectiveSnapshot(c);
  const plan = resolvePlan(c);
  const quotas = allQuotas(c);
  const worst = worstQuota(c);
  const busy = refreshingIds.has(c.id);
  const hide = settings.hideAmounts;
  const manual = p.methods.includes("manual");
  const low = snap?.balance ? toCny(snap.balance, settings.fxUSDCNY) < settings.lowBalanceCny : false;
  const balances = history.filter((h) => h.balance).map((h) => toCny(h.balance, settings.fxUSDCNY));
  const spends = history.filter((h) => h.todaySpend).map((h) => toCny(h.todaySpend, settings.fxUSDCNY));

  const doRemove = () => {
    confirm({
      title: `移除「${c.label}」？`,
      body: "将删除这个连接保存的密钥、快照与历史记录，此操作无法撤销。",
      confirmLabel: "确认移除",
      danger: true,
      onConfirm: async () => { await removeConnection(c.id); closeDetail(); },
    });
  };

  const doSaveAlert = async () => {
    if (lowMode === "custom" && !(Number(lowVal) > 0)) { toast("请输入大于 0 的低余额阈值", "error"); return; }
    if (quotaMode === "custom" && !(Number(quotaVal) > 0)) { toast("请输入 1–100 之间的额度告警百分比", "error"); return; }
    if (tpMode === "custom" && !(Number(tpVal) > 0 && Number(tpVal) <= 100)) { toast("请输入 1–100 之间的 Token Plan 剩余提醒百分比", "error"); return; }
    const next: AccountAlertOverride = {};
    if (muted) next.muted = true;
    if (lowMode === "off") next.lowBalance = null;
    else if (lowMode === "custom") { next.lowBalance = Number(lowVal); next.currency = lowCur; }
    if (quotaMode === "off") next.quotaWarnPct = null;
    else if (quotaMode === "custom") next.quotaWarnPct = Math.min(100, Math.max(1, Number(quotaVal)));
    if (tpMode === "off") next.tokenPlanPct = null;
    else if (tpMode === "custom") next.tokenPlanPct = Math.min(100, Math.max(1, Number(tpVal)));
    if (resetMode === "custom") next.resetBeforeMinutes = Math.max(1, Number(resetVal) || 30);
    setSavingAlert(true);
    try {
      await updateConnection(c.id, { alert: null });
      await updateConnection(c.id, { alert: next });
      toast("已保存账户级提醒设置");
    } finally { setSavingAlert(false); }
  };
  const eff = effectiveAlerts(c, settings);

  return (
    <Sheet
      open
      onClose={closeDetail}
      wide
      title={
        <span className="sheet-title-row">
          <ProviderMark providerId={c.providerId} size={36} rounded={11} />
          <span className="detail-head-name"><strong>{c.label}</strong><small>{plan?.name ?? p.name}</small></span>
        </span>
      }
      subtitle={`${p.name} · ${c.enabled ? "同步中" : "已暂停"} · ${c.lastSyncAt ? `上次同步 ${formatDate(c.lastSyncAt, true)}` : "尚未同步"}`}
      footer={
        <>
          <button className="btn btn-danger-ghost" onClick={doRemove}><Trash2 size={15} /> 移除连接</button>
          <div className="detail-foot-right">
            <button className="btn btn-ghost" onClick={() => { closeDetail(); openAdd({ connectionId: c.id }); }}><Edit3 size={15} /> 编辑</button>
            {!manual && <button className="btn btn-primary" disabled={busy || !c.enabled} onClick={() => void refresh([c.id])}>{busy ? <Spinner size={15} /> : <RefreshCw size={15} />} {busy ? "同步中…" : "立即刷新"}</button>}
          </div>
        </>
      }
    >
      <div className="detail-body">
        {c.lastError && (
          <div className="detail-error" role="alert">
            <AlertCircle size={18} />
            <div><strong>最近一次同步失败</strong><span>{c.lastError}</span></div>
            {!manual && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void refresh([c.id])}><RefreshCw size={13} className={busy ? "spin" : ""} /> 重试</button>}
          </div>
        )}
        {!c.enabled && (
          <div className="notice notice-neutral">
            <CirclePause size={17} />
            <div><strong>这个账户已暂停同步</strong><span>暂停期间不会发起请求、也不会计入总余额；历史数据仍会保留。</span></div>
            <button className="btn btn-ghost btn-sm" onClick={() => void updateConnection(c.id, { enabled: true })}><CirclePlay size={14} /> 恢复同步</button>
          </div>
        )}

        {snap?.balance ? (
          <section className={`detail-balance ${low ? "low" : ""}`}>
            <div className="db-top">
              <span className="db-label"><Wallet size={15} /> 可用余额{low ? " · 低于提醒阈值" : ""}</span>
              <Tag tone={snap.confidence === "live" ? "green" : snap.confidence === "manual" ? "blue" : "orange"}>{snap.confidence === "live" ? "实时数据" : snap.confidence === "manual" ? "手动记录" : "估算"}</Tag>
            </div>
            <div className="db-amount"><BalanceText snapshot={snap} /></div>
            <div className="db-meta">
              <span>折合 {displayAmountCny(toCny(snap.balance, settings.fxUSDCNY), settings)}</span>
              <span>来源：{snap.sourceLabel}</span>
              <span>{formatDate(snap.fetchedAt, true)} 更新</span>
            </div>
            {snap.balanceBreakdown && snap.balanceBreakdown.length > 0 && (
              <ul className="db-breakdown">
                {snap.balanceBreakdown.map((b, i) => (
                  <li key={i}><span>{b.label}</span><strong>{formatMoney(b.amount, snap.balance?.currency ?? "CNY", { hide })}</strong></li>
                ))}
              </ul>
            )}
            {balances.length > 1 && (
              <div className="db-spark">
                <span>余额走势</span>
                <MiniSparkline values={balances} width={220} height={40} color="currentColor" />
              </div>
            )}
          </section>
        ) : !manual && quotas.length === 0 && (
          <section className="detail-balance muted">
            <div className="db-top"><span className="db-label"><Wallet size={15} /> 暂无余额数据</span></div>
            <div className="db-amount db-empty-amount">—</div>
            <div className="db-meta"><span>{c.enabled ? "点击立即刷新，或检查密钥权限" : "恢复同步后会自动获取"}</span></div>
          </section>
        )}

        {(snap?.spend || snap?.tokens) && (
          <section className="detail-grid-2">
            {snap.spend && (
              <div className="detail-stat">
                <div className="ds-icon"><ReceiptText size={17} /></div>
                <span>消费数据</span>
                <div className="ds-values">
                  {snap.spend.today !== undefined && <div><small>今日</small><strong>{formatMoney(snap.spend.today, snap.spend.currency, { hide })}</strong></div>}
                  {snap.spend.month !== undefined && <div><small>本月</small><strong>{formatMoney(snap.spend.month, snap.spend.currency, { hide })}</strong></div>}
                  {snap.spend.total !== undefined && <div><small>累计</small><strong>{formatMoney(snap.spend.total, snap.spend.currency, { hide })}</strong></div>}
                </div>
                {snap.spend.label && <em>{snap.spend.label}</em>}
                {spends.length > 1 && <MiniSparkline values={spends.slice(-14)} width={160} height={30} color="var(--ink)" />}
              </div>
            )}
            {snap.tokens && (
              <div className="detail-stat">
                <div className="ds-icon"><Zap size={17} /></div>
                <span>Token 用量</span>
                <div className="ds-values">
                  {snap.tokens.today !== undefined && <div><small>今日</small><strong>{formatNumber(snap.tokens.today)}</strong></div>}
                  {snap.tokens.month !== undefined && <div><small>本月</small><strong>{formatNumber(snap.tokens.month)}</strong></div>}
                  {snap.tokens.requests !== undefined && <div><small>请求</small><strong>{formatNumber(snap.tokens.requests)}</strong></div>}
                </div>
              </div>
            )}
          </section>
        )}

        {quotas.length > 0 && (
          <section className="detail-section">
            <div className="detail-sec-head"><h3>套餐额度窗口</h3><span>共 {quotas.length} 个窗口{worst ? ` · 最高已用 ${Math.round(worst.usedPct)}%` : ""}</span></div>
            <div className="detail-quotas">
              {quotas.map((q) => {
                const st = q.unlimited ? "unlimited" : q.usedPct >= 90 ? "danger" : q.usedPct >= 75 ? "warn" : "ok";
                return (
                  <div key={q.id} className={`dq-item dq-${st}`}>
                    <div className="dq-main">
                      <div className="dq-head">
                        <strong>{q.label}</strong>
                        {q.unlimited ? <Tag tone="green">不限</Tag> : st === "danger" ? <Tag tone="danger">即将用尽</Tag> : st === "warn" ? <Tag tone="orange">留意</Tag> : <Tag tone="green">充足</Tag>}
                        {!q.unlimited && <span className="dq-remain">剩余 {Math.round(100 - q.usedPct)}%</span>}
                      </div>
                      <Bar pct={q.unlimited ? 100 : Math.max(0, 100 - q.usedPct)} tone={q.unlimited ? "green" : st === "danger" ? "danger" : st === "warn" ? "orange" : "green"} height={8} />
                      <div className="dq-meta">
                        <span>{q.unlimited ? "无限制" : q.used !== undefined && q.limit !== undefined ? `已用 ${Math.round(q.used).toLocaleString("zh-CN")} / ${Math.round(q.limit).toLocaleString("zh-CN")} ${q.unit ?? ""}` : `已用 ${Math.round(q.usedPct)}%`}</span>
                        <span>{q.resetAt ? <><Clock size={12} /> {countdownFine(q.resetAt, now)} 后重置 · {formatDate(q.resetAt, true)}</> : q.note ?? ""}</span>
                      </div>
                      {q.note && q.resetAt && <p className="dq-note">{q.note}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {plan && (
          <section className="detail-section">
            <div className="detail-sec-head"><h3>套餐与费用</h3><span>{plan.source === "api" ? "来自服务商接口" : "手动记录"}</span></div>
            <div className="detail-plan">
              <div className="dp-icon"><CreditCard size={19} /></div>
              <div className="dp-main">
                <strong>{plan.name}</strong>
                <span>{plan.price !== undefined ? `${formatMoney(plan.price, plan.currency ?? "CNY", { hide })} / ${plan.cycle === "yearly" ? "年" : "月"}` : "未填写价格"}{plan.renewAt ? ` · ${formatDate(plan.renewAt)} 续费` : ""}</span>
                {plan.note && <em>{plan.note}</em>}
              </div>
              {plan.renewAt && (
                <div className="dp-renew">
                  <CalendarClock size={14} />
                  <span>{new Date(plan.renewAt).getTime() > now.getTime() ? `${countdownFine(plan.renewAt, now)} 后续费` : "续费日已过"}</span>
                </div>
              )}
            </div>
          </section>
        )}

        {snap?.tokenPlan && <TokenPlanPanel detail={snap.tokenPlan} />}

        {snap?.models && snap.models.length > 0 && (
          <section className="detail-section">
            <div className="detail-sec-head"><h3>模型用量分布</h3><span>按官方接口返回</span></div>
            <ul className="model-list">
              {snap.models.slice(0, 8).map((m, i) => (
                <li key={i}><span>{m.name}</span><div>{m.tokens !== undefined && <em>{formatNumber(m.tokens)} tokens</em>}{m.cost !== undefined && <strong>{formatMoney(m.cost, m.currency ?? "USD", { hide })}</strong>}</div></li>
              ))}
            </ul>
          </section>
        )}

        <section className="detail-section alert-section">
          <div className="detail-sec-head"><h3><BellRing size={15} /> 账户级提醒</h3><span>只覆盖这个账户的全局提醒规则</span></div>
          <div className="alert-current">
            <span>当前生效：{eff.muted ? "已静音（不提醒）" : `充值余额 ${eff.lowBalanceCny !== null ? formatMoney(eff.lowBalanceCny, "CNY", { hide }) : "关闭"} · Token Plan 剩余 ≤ ${eff.tokenPlanLowPct !== null ? `${eff.tokenPlanLowPct}%` : "关闭"} · 额度 ≥ ${eff.quotaWarnPct !== null ? `${eff.quotaWarnPct}%` : "关闭"} · 重置前 ${eff.resetBeforeMinutes !== null ? `${eff.resetBeforeMinutes} 分钟` : "不提醒"}`}</span>
          </div>
          <div className="alert-grid">
            <div className="alert-field">
              <div className="alert-label">充值余额阈值</div>
              <Segmented size="sm" value={lowMode} onChange={(v) => setLowMode(v as typeof lowMode)} options={[{ value: "inherit", label: "跟随全局" }, { value: "custom", label: "自定义" }, { value: "off", label: "关闭" }]} />
              {lowMode === "custom" && (
                <div className="alert-input-row">
                  <input className="input" type="number" min={0} step="1" value={lowVal} placeholder={String(settings.lowBalanceCny || 50)} onChange={(e) => setLowVal(e.target.value)} />
                  <SelectMini value={lowCur} onChange={setLowCur} options={["CNY", "USD"]} />
                </div>
              )}
              <span className="alert-hint">全局默认：{settings.lowBalanceCny > 0 ? formatMoney(settings.lowBalanceCny, "CNY", { hide }) : "未开启"}（按 CNY 折算比较，与 Token Plan 分开检测）</span>
            </div>
            <div className="alert-field">
              <div className="alert-label">Token Plan 剩余提醒</div>
              <Segmented size="sm" value={tpMode} onChange={(v) => setTpMode(v as typeof tpMode)} options={[{ value: "inherit", label: "跟随全局" }, { value: "custom", label: "自定义" }, { value: "off", label: "关闭" }]} />
              {tpMode === "custom" && (
                <div className="alert-input-row">
                  <input className="input" type="number" min={1} max={100} step="1" value={tpVal} placeholder={String(settings.tokenPlanAlertPct || 20)} onChange={(e) => setTpVal(e.target.value)} />
                  <span className="alert-unit">% 剩余</span>
                </div>
              )}
              <span className="alert-hint">全局默认：{(settings.tokenPlanAlertPct ?? 20) > 0 ? `剩余 ≤ ${settings.tokenPlanAlertPct}%` : "未开启"}（Token Plan 账户按剩余百分比提醒）</span>
            </div>
            <div className="alert-field">
              <div className="alert-label">额度告警阈值</div>
              <Segmented size="sm" value={quotaMode} onChange={(v) => setQuotaMode(v as typeof quotaMode)} options={[{ value: "inherit", label: "跟随全局" }, { value: "custom", label: "自定义" }, { value: "off", label: "关闭" }]} />
              {quotaMode === "custom" && (
                <div className="alert-input-row">
                  <input className="input" type="number" min={1} max={100} step="1" value={quotaVal} onChange={(e) => setQuotaVal(e.target.value)} />
                  <span className="alert-unit">% 已用</span>
                </div>
              )}
              <span className="alert-hint">全局默认：{settings.alertThresholdPct > 0 ? `已用 ${settings.alertThresholdPct}%` : "未开启"}</span>
            </div>
            <div className="alert-field">
              <div className="alert-label">重置前提醒</div>
              <Segmented size="sm" value={resetMode} onChange={(v) => setResetMode(v as typeof resetMode)} options={[{ value: "off", label: "不提醒" }, { value: "custom", label: "自定义" }]} />
              {resetMode === "custom" && (
                <div className="alert-input-row">
                  <input className="input" type="number" min={1} step="1" value={resetVal} onChange={(e) => setResetVal(e.target.value)} />
                  <span className="alert-unit">分钟前</span>
                </div>
              )}
              <span className="alert-hint">额度窗口即将重置时提醒你提前续用</span>
            </div>
            <div className="alert-field">
              <div className="alert-label">静音此账户</div>
              <div className="alert-mute">
                <Toggle checked={muted} onChange={setMuted} label="静音此账户" />
                <span>{muted ? "不发送此账户的任何低余额/额度提醒" : "正常接收提醒"}</span>
              </div>
              <span className="alert-hint">仅影响本机通知与提醒列表，不影响同步</span>
            </div>
          </div>
          <div className="alert-actions">
            <button className="btn btn-primary btn-sm" disabled={savingAlert} onClick={() => void doSaveAlert()}><Save size={14} /> {savingAlert ? "保存中…" : "保存提醒设置"}</button>
          </div>
        </section>

        <section className="detail-section">
          <div className="detail-sec-head"><h3>连接信息</h3></div>
          <ul className="detail-info-list">
            <li><span><KeyRound size={14} /> 认证方式</span><strong>{({ apikey: "API Key / AccessKey", oauth: "GitHub OAuth 授权", local: "本机登录凭证", manual: "手动记录", cookie: "网页登录 Cookie" } as Record<string, string>)[c.authMode] ?? c.authMode}</strong></li>
            {c.hasSecret && <li><span><ShieldCheck size={14} /> 密钥</span><strong>{c.secretHint ?? "已加密保存"}</strong></li>}
            <li><span><TrendingUp size={14} /> 添加时间</span><strong>{formatDate(c.addedAt, true)}</strong></li>
            <li><span><Clock size={14} /> 数据来源</span><strong>{snap?.sourceLabel ?? "尚未同步"}</strong></li>
            {p.consoleUrl && <li><span><ExternalLink size={14} /> 官方控制台</span><button className="link-btn" onClick={() => openExternal(p.consoleUrl!)}>{p.consoleUrl.replace(/^https?:\/\//, "").slice(0, 36)}</button></li>}
          </ul>
        </section>

        {snap?.notes && snap.notes.length > 0 && (
          <div className="detail-notes">
            {snap.notes.map((n, i) => <p key={i}><AlertCircle size={14} /> {n}</p>)}
          </div>
        )}

        <div className="detail-toggle-row">
          <div><strong>启用自动同步</strong><span>{manual ? "手动订阅不发起网络请求，暂停后不计入统计" : "暂停后不再请求此账户的余额与额度"}</span></div>
          <Toggle checked={c.enabled} onChange={(v) => void updateConnection(c.id, { enabled: v })} label="启用同步" />
        </div>
      </div>
    </Sheet>
  );
}
