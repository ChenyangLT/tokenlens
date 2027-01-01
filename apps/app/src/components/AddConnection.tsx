import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PROVIDERS, getProvider, resolvePlan, type AuthMethod, type ConnectionPatch, type ConnectionView, type DeviceFlowStart, type DiscoveredCredential, type ProviderDefinition, type ProviderField,
} from "@tokenlens/core";
import {
  AlertCircle, ArrowLeft, ArrowRight, Check, ChevronLeft, Cookie, Copy, ExternalLink, Eye, EyeOff, Github, KeyRound, Link2, LoaderCircle, LockKeyhole,
  MonitorSmartphone, RefreshCw, ScanSearch, Search, ShieldCheck, Smartphone, Sparkles, TerminalSquare, X, Flame, LogIn,
} from "lucide-react";
import { useApp } from "../store";
import { openExternal } from "../backend";
import { Field, ProviderMark, Sheet, Spinner, Tag, useCopy } from "./ui";

const FILTERS = ["全部", "热门", "国内", "海外", "编程套餐", "按量 API", "订阅"];

function matchesFilter(p: ProviderDefinition, f: string): boolean {
  if (f === "全部") return true;
  if (f === "热门") return p.popular === true || (p.priority ?? 0) >= 80;
  if (f === "国内") return p.region === "cn" || p.region === "both" || p.tags.includes("国内");
  if (f === "海外") return p.region === "global" || p.region === "both" || p.tags.includes("海外");
  if (f === "按量 API") return p.methods.includes("apikey") && !p.tags.includes("编程套餐");
  if (f === "编程套餐") return p.tags.includes("编程套餐");
  if (f === "订阅") return p.methods.includes("manual");
  return p.tags.includes(f);
}

function methodLabel(p: ProviderDefinition, m: AuthMethod): string {
  if (m === "manual") return "手动记录订阅";
  if (m === "oauth") return "GitHub 授权登录";
  if (m === "cookie") return p.id === "qwen" ? "浏览器登录（推荐）" : "浏览器登录";
  if (m === "local") return p.id === "qwen" ? "本机 CLI 自动读取" : "本机凭证 / Token";
  if (p.id === "qwen") return "阿里云 AK 自动读取";
  if (p.id === "aliyun") return "AccessKey 自动读取";
  if (p.id === "volcengine") return "AccessKey 自动读取";
  return "API Key";
}

/** 某接入方式下哪些字段需要展示 / 提交 */
function fieldApplies(f: ProviderField, p: ProviderDefinition, m: AuthMethod): boolean {
  if (p.id === "qwen") {
    if (m === "cookie") return false;
    if (f.key === "accessKeyId" || f.key === "securityToken") return m === "apikey";
    if (f.key === "cli") return m === "local";
  }
  if (m === "local") {
    if (f.key === "region") return true;
    return f.key !== "accessKeyId" && f.key !== "securityToken";
  }
  if (m === "apikey") {
    if (f.key === "cli" || f.key === "subscriptionType") return false;
  }
  return true;
}

function localNeedsNoSecret(p: ProviderDefinition, m: AuthMethod): boolean {
  return p.id === "qwen" && m === "local";
}

function methodIcon(m: AuthMethod) {
  if (m === "manual") return <Sparkles size={14} />;
  if (m === "oauth") return <Github size={14} />;
  if (m === "cookie") return <Cookie size={14} />;
  if (m === "local") return <TerminalSquare size={14} />;
  return <KeyRound size={14} />;
}

function supportLabel(s: string): string {
  return ({ balance: "余额", quota: "额度", spend: "花费", tokens: "Token" } as Record<string, string>)[s] ?? s;
}

export default function AddConnection() {
  const { addOpen, setAddOpen, addPreset, data, addConnection, updateConnection, toast, discover, importDiscovered, copilotStart, copilotPoll, backend, applyData } = useApp();
  const canDiscover = typeof backend.discover === "function";
  const canWebLogin = typeof backend.webLogin === "function";
  const [copy] = useCopy();
  const [mode, setMode] = useState<"pick" | "form" | "discover">("pick");
  const [providerId, setProviderId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("全部");
  const [label, setLabel] = useState("");
  const [authMode, setAuthMode] = useState<AuthMethod>("apikey");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [planId, setPlanId] = useState("custom");
  const [planName, setPlanName] = useState("");
  const [planPrice, setPlanPrice] = useState("");
  const [planCurrency, setPlanCurrency] = useState("USD");
  const [planCycle, setPlanCycle] = useState<"monthly" | "yearly">("monthly");
  const [renewAt, setRenewAt] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);

  // GitHub device flow state
  const [flow, setFlow] = useState<DeviceFlowStart | null>(null);
  const [oauthStatus, setOauthStatus] = useState<"idle" | "starting" | "waiting" | "success" | "error">("idle");
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [enterpriseHost, setEnterpriseHost] = useState("");
  const pollToken = useRef(0);

  // Discovery state
  const [disc, setDisc] = useState<DiscoveredCredential[] | null>(null);
  const [discBusy, setDiscBusy] = useState(false);
  const [discError, setDiscError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [discImporting, setDiscImporting] = useState(false);

  const editing: ConnectionView | undefined = editingId ? data?.connections.find((c) => c.id === editingId) : undefined;
  const provider = providerId ? getProvider(providerId) : null;
  const connectionsRef = useRef(data?.connections);
  connectionsRef.current = data?.connections;

  const resetForm = useCallback(() => {
    setError(null); setFlow(null); setOauthStatus("idle"); setOauthError(null); setEnterpriseHost(""); pollToken.current += 1;
    setLabel(""); setSecret(""); setShowSecret(false); setValues({}); setSaving(false); setAuthMode("apikey");
    setPlanId("custom"); setPlanName(""); setPlanPrice(""); setPlanCurrency("USD"); setPlanCycle("monthly"); setRenewAt(""); setPlanNote("");
  }, []);

  const openForm = useCallback((pid: string, edit?: ConnectionView) => {
    const p = getProvider(pid);
    resetForm();
    setProviderId(pid);
    setEditingId(edit?.id ?? null);
    setAuthMode(edit?.authMode ?? p.methods[0] ?? "apikey");
    if (edit) {
      setLabel(edit.label);
      setValues({ ...edit.meta });
      const plan = resolvePlan(edit);
      const first = p.plans?.[0];
      const chosenId = plan?.id ?? edit.manualPlan?.planId ?? first?.id ?? "custom";
      setPlanId(chosenId);
      setPlanName(plan?.name ?? edit.manualPlan?.name ?? first?.name ?? "");
      if (plan?.price !== undefined) setPlanPrice(String(plan.price));
      else if (first?.price !== undefined) setPlanPrice(String(first.price));
      setPlanCurrency(plan?.currency ?? edit.manualPlan?.currency ?? first?.currency ?? "USD");
      setPlanCycle((plan?.cycle ?? edit.manualPlan?.cycle ?? first?.cycle ?? "monthly") as "monthly" | "yearly");
      setRenewAt((plan?.renewAt ?? edit.manualPlan?.renewAt ?? "").slice(0, 10));
      setPlanNote(plan?.note ?? edit.manualPlan?.note ?? "");
    } else {
      const defaults: Record<string, string> = {};
      for (const f of p.fields ?? []) if (f.defaultValue !== undefined) defaults[f.key] = f.defaultValue;
      setValues(defaults);
      const first = p.plans?.[0];
      if (first) {
        setPlanId(first.id); setPlanName(first.name); setPlanPrice(first.price !== undefined ? String(first.price) : ""); setPlanCurrency(first.currency ?? "USD"); setPlanCycle((first.cycle ?? "monthly") as "monthly" | "yearly");
      } else if (p.methods.includes("manual")) {
        setPlanId("custom"); setPlanName(""); setPlanCurrency("CNY");
      }
    }
    setMode("form");
  }, [resetForm]);

  useEffect(() => {
    if (!addOpen) {
      pollToken.current += 1;
      setFlow(null);
      return;
    }
    if (addPreset?.connectionId) {
      const c = connectionsRef.current?.find((x) => x.id === addPreset.connectionId);
      if (c) openForm(c.providerId, c);
    } else if (addPreset?.providerId) {
      openForm(addPreset.providerId);
    } else {
      resetForm();
      setEditingId(null); setProviderId(null); setMode("pick"); setQuery(""); setFilter("全部"); setDisc(null); setDiscError(null);
    }
  }, [addOpen, addPreset, openForm, resetForm]);

  // Poll GitHub device flow while waiting.
  useEffect(() => {
    if (!flow || oauthStatus !== "waiting") return;
    const myToken = ++pollToken.current;
    let cancelled = false;
    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    (async () => {
      let interval = Math.max(5, flow.interval || 5);
      while (!cancelled && myToken === pollToken.current) {
        await sleep(interval * 1000);
        if (cancelled || myToken !== pollToken.current) return;
        try {
          const res = await copilotPoll(flow.deviceCode, interval);
          if (cancelled || myToken !== pollToken.current) return;
          if (res.status === "success" && res.accessToken) {
            setOauthStatus("success");
            await addConnection({ providerId: "copilot", authMode: "oauth", label: (label || "GitHub Copilot").trim(), secret: res.accessToken, meta: {} });
            setAddOpen(false);
            return;
          }
          if (res.status === "slow_down") { interval = Math.max(interval + 5, res.interval ?? 0); continue; }
          if (res.status === "error") {
            setOauthStatus("error");
            setOauthError(res.message || res.code || "GitHub 授权失败，请重试");
            return;
          }
        } catch (e: any) {
          if (cancelled || myToken !== pollToken.current) return;
          setOauthStatus("error");
          setOauthError(e?.message ?? "轮询授权状态失败，请重试");
          return;
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow, oauthStatus]);

  const startOauth = async () => {
    setOauthError(null); setOauthStatus("starting");
    try {
      const start = await copilotStart(enterpriseHost.trim() || undefined);
      setFlow(start);
      setOauthStatus("waiting");
    } catch (e: any) {
      setOauthStatus("error");
      setOauthError(e?.message ?? "无法发起 GitHub 登录，请检查网络后重试");
    }
  };

  const cancelOauth = () => {
    pollToken.current += 1;
    setFlow(null); setOauthStatus("idle"); setOauthError(null);
  };

  const runDiscover = async () => {
    setMode("discover"); setDisc(null); setDiscError(null); setDiscBusy(true);
    const list = await discover();
    setDisc(list);
    setPicked(new Set(list.filter((x) => !x.imported).map((x) => x.id)));
    setDiscBusy(false);
  };

  const doImportDiscovered = async () => {
    if (!disc) return;
    const items = disc.filter((x) => picked.has(x.id) && !x.imported);
    if (!items.length) { toast("请先勾选要导入的登录", "info"); return; }
    setDiscImporting(true);
    try {
      await importDiscovered(items);
      setAddOpen(false);
    } catch (e: any) {
      setDiscError(e?.message ?? "导入失败");
    } finally { setDiscImporting(false); }
  };

  const selectedPlanDef = provider?.plans?.find((p) => p.id === planId);
  const choosePlan = (id: string) => {
    setPlanId(id);
    if (id === "custom") { setPlanName(""); setPlanPrice(""); setPlanCurrency("CNY"); setPlanCycle("monthly"); return; }
    const pd = provider?.plans?.find((p) => p.id === id);
    if (!pd) return;
    setPlanName(pd.name); setPlanPrice(pd.price !== undefined ? String(pd.price) : ""); setPlanCurrency(pd.currency ?? "USD"); setPlanCycle((pd.cycle ?? "monthly") as "monthly" | "yearly");
  };

  const submit = async () => {
    if (!provider) return;
    setError(null);
    const p = provider;
    if (!editing && authMode === "oauth") return;
    const manual = authMode === "manual";
    if (manual) {
      const name = (planId === "custom" ? planName : (planName || selectedPlanDef?.name || "")).trim();
      if (!name) { setError("请填写订阅名称"); return; }
      const priceNum = planPrice.trim() === "" ? undefined : Number(planPrice);
      if (priceNum !== undefined && (!Number.isFinite(priceNum) || priceNum < 0)) { setError("请填写有效的价格（大于等于 0 的数字）"); return; }
      const manualPlan = {
        planId: planId === "custom" ? undefined : planId,
        name,
        price: priceNum,
        currency: planCurrency,
        cycle: planCycle,
        renewAt: renewAt ? new Date(renewAt + "T09:00:00").toISOString() : undefined,
        note: planNote.trim() || undefined,
      };
      const finalLabel = (label.trim() || name);
      setSaving(true);
      try {
        if (editing) await updateConnection(editing.id, { label: finalLabel, manualPlan });
        else await addConnection({ providerId: p.id, authMode: "manual", label: finalLabel, meta: {}, manualPlan });
        setAddOpen(false);
      } catch (e: any) { setError(e?.message ?? "保存失败"); }
      finally { setSaving(false); }
      return;
    }
    // API key / local token / CLI
    const fields = (p.fields ?? []).filter((f) => fieldApplies(f, p, authMode));
    for (const f of fields) {
      if (f.required && !(values[f.key] ?? "").trim()) { setError(`请填写「${f.label}」`); return; }
    }
    const trimmedSecret = secret.trim();
    const noSecret = authMode === "local" && localNeedsNoSecret(p, authMode);
    const secretLabel = p.id === "qwen" && authMode === "cookie" ? "千问控制台 Cookie" : (p.secretLabel ?? "密钥");
    if (!editing && !noSecret && !trimmedSecret) { setError(`请填写 ${secretLabel}`); return; }
    if (trimmedSecret && trimmedSecret.length < 6) { setError("密钥长度看起来不太对，请检查后重试"); return; }
    const meta: Record<string, string> = {};
    for (const f of fields) {
      const v = (values[f.key] ?? "").trim();
      if (v) meta[f.key] = v;
    }
    const finalLabel = label.trim() || p.name;
    setSaving(true);
    try {
      if (editing) {
        const patch: ConnectionPatch = { label: finalLabel, meta };
        if (trimmedSecret) patch.secret = trimmedSecret;
        await updateConnection(editing.id, patch);
      } else {
        await addConnection({ providerId: p.id, authMode, label: finalLabel, secret: trimmedSecret, meta });
      }
      setAddOpen(false);
    } catch (e: any) { setError(e?.message ?? "连接失败，请稍后重试"); }
    finally { setSaving(false); }
  };

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROVIDERS.filter((p) => matchesFilter(p, filter) && (!q || p.name.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q))));
  }, [query, filter]);

  const title = mode === "pick" ? "连接 AI 账户" : mode === "discover" ? "本机自动发现" : editing ? `编辑 ${provider?.name ?? ""}` : `连接 ${provider?.name ?? ""}`;
  const qwenCookie = provider?.id === "qwen" && authMode === "cookie";
  const showWebLogin = Boolean(provider?.webLogin) && authMode !== "manual" && (provider?.id !== "qwen" || authMode === "cookie");
  const secretTitle = qwenCookie ? "千问控制台 Cookie" : (provider?.secretLabel ?? "API Key");
  const secretHelp = qwenCookie ? "登录 platform.qianwenai.com，按 F12 打开开发者工具 → Network，刷新页面点任意 platform-home / cs-data 请求，复制请求头里的整个 Cookie 粘贴到这里。" : (provider?.secretHelp ?? "在服务商控制台创建密钥后粘贴到这里。");
  const subtitle = mode === "pick" ? `${PROVIDERS.length} 家 AI 服务商 · 密钥只保存在本机，连接后自动获取余额与额度` : mode === "discover" ? "扫描这台电脑已登录的 AI 工具与 CLI" : provider?.tagline;

  const doWebLogin = async () => {
    if (!provider || !provider.webLogin || !backend.webLogin) return;
    setError(null);
    setLoginBusy(true);
    try {
      const res = await backend.webLogin(provider.id, { connectionId: editing?.id, label: label.trim() || undefined });
      if (res.status === "success" && res.view) {
        applyData(res.view);
        const saved = res.connectionId ? res.view.connections.find((c) => c.id === res.connectionId) : undefined;
        if (saved?.lastError) toast(`已读取登录信息，但获取额度失败：${saved.lastError}`, "warning");
        else toast("已自动读取登录信息并刷新额度", "success");
        setAddOpen(false);
      }
    } catch (e: any) {
      setError(e?.message ?? "登录失败，请稍后重试");
    } finally {
      setLoginBusy(false);
    }
  };

  return (
    <Sheet
      open={addOpen}
      onClose={() => { if (!saving) setAddOpen(false); }}
      title={mode === "form" ? (
        <span className="sheet-title-row">
          {mode === "form" && <button className="icon-btn sheet-back" onClick={() => { resetForm(); setEditingId(null); setMode("pick"); }} aria-label="返回服务商列表"><ChevronLeft size={18} /></button>}
          {provider && <ProviderMark providerId={provider.id} size={30} rounded={9} />} {title}
        </span>
      ) : title}
      subtitle={subtitle}
      wide={mode === "pick" || mode === "form" && provider?.fields?.length !== undefined}
      footer={mode === "form" && provider && authMode !== "oauth" ? (
        <>
          <button className="btn btn-ghost" onClick={() => setAddOpen(false)} disabled={saving}>取消</button>
          <button className="btn btn-primary" onClick={() => void submit()} disabled={saving || loginBusy}>
            {saving ? <><Spinner size={15} /> {authMode === "manual" ? "保存中…" : "正在连接并获取…"}</> : editing ? <>保存修改</> : authMode === "manual" ? <>保存订阅</> : authMode === "cookie" && canWebLogin ? <><Cookie size={15} /> 使用粘贴的 Cookie 连接</> : <><Sparkles size={15} /> 连接并获取数据</>}
          </button>
        </>
      ) : undefined}
    >
      {mode === "pick" && (
        <div className="pick-body">
          {canDiscover && (
            <button className="discover-banner" onClick={() => void runDiscover()}>
              <div className="db-icon"><ScanSearch size={22} /></div>
              <div><strong>一键扫描本机已登录的 AI 工具</strong><span>自动读取 Claude Code、Codex、环境变量里的 API Key 与千问 / 百炼 CLI，不用手动复制 Token</span></div>
              <ArrowRight size={18} />
            </button>
          )}
          <div className="pick-toolbar">
            <div className="search-box">
              <Search size={16} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`搜索 ${PROVIDERS.length} 家服务商…`} aria-label="搜索服务商" />
              {query && <button className="search-clear" onClick={() => setQuery("")} aria-label="清空"><X size={14} /></button>}
            </div>
            <div className="filter-chips">
              {FILTERS.map((f) => <button key={f} className={`chip ${filter === f ? "chip-on" : ""}`} onClick={() => setFilter(f)}>{f}</button>)}
            </div>
          </div>
          {filteredProviders.length === 0 ? (
            <div className="pick-empty"><Search size={22} /><strong>没有找到相关服务商</strong><span>换个关键词试试，或选择「自定义订阅」手动记录。</span><button className="btn btn-ghost btn-sm" onClick={() => openForm("custom")}>自定义订阅</button></div>
          ) : (
            <div className="provider-list">
              {filteredProviders.map((p) => (
                <button key={p.id} className="provider-option" onClick={() => openForm(p.id)}>
                  <ProviderMark providerId={p.id} size={42} rounded={13} />
                  <div className="po-text">
                    <div className="po-name">
                      <strong>{p.name}</strong>
                      {p.popular && <Tag tone="green"><Flame size={11} /> 热门</Tag>}
                      {p.region === "cn" && <Tag tone="orange">国内</Tag>}
                      {p.badge && <Tag tone={p.badge.includes("自动") || p.badge.includes("扫码") ? "green" : "neutral"}>{p.badge}</Tag>}
                    </div>
                    <span>{p.tagline}</span>
                    {p.autoHint && <span className="po-auto"><Sparkles size={12} /> {p.autoHint}</span>}
                    <div className="po-tags">{p.supports.map((s) => <em key={s}>{supportLabel(s)}</em>)}{p.methods.includes("manual") && <em>手动记录</em>}{p.methods.includes("local") && <em>本机自动</em>}</div>
                  </div>
                  <ChevronLeft size={16} className="po-arrow" style={{ transform: "rotate(180deg)" }} />
                </button>
              ))}
            </div>
          )}
          <p className="pick-foot-note"><LockKeyhole size={13} /> 所有密钥仅存储在你的设备上，不会经过余量的服务器。</p>
        </div>
      )}

      {mode === "discover" && (
        <div className="discover-body">
          <div className="discover-head">
            <div className="discover-status">
              {discBusy ? <><Spinner size={16} /> 正在扫描常见凭证位置…</> : <><ShieldCheck size={16} /> 扫描完成，仅在本机读取，不会修改官方文件</>}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => void runDiscover()} disabled={discBusy}><RefreshCw size={14} className={discBusy ? "spin" : ""} /> 重新扫描</button>
          </div>
          {discError && <div className="form-error"><AlertCircle size={15} /> {discError}</div>}
          {disc && disc.length === 0 && (
            <div className="discover-empty">
              <ScanSearch size={28} />
              <strong>没有发现可导入的本机登录</strong>
              <p>可能这台电脑还没有登录过 Claude Code / Codex，或者凭证不在默认位置。你也可以返回手动填写 API Key，或粘贴认证文件内容。</p>
              <button className="btn btn-ghost btn-sm" onClick={() => { setMode("pick"); setEditingId(null); setProviderId(null); }}><ArrowLeft size={14} /> 返回手动选择</button>
            </div>
          )}
          {disc && disc.length > 0 && (
            <>
              <div className="disc-list">
                {disc.map((d) => {
                  const on = picked.has(d.id) || Boolean(d.imported);
                  const p = getProvider(d.providerId);
                  return (
                    <button key={d.id} disabled={Boolean(d.imported)} className={`disc-item ${on ? "on" : ""} ${d.imported ? "imported" : ""}`} onClick={() => { if (d.imported) return; setPicked((prev) => { const n = new Set(prev); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; }); }}>
                      <span className="disc-check">{d.imported ? <Check size={14} /> : picked.has(d.id) ? <Check size={14} /> : null}</span>
                      <ProviderMark providerId={d.providerId} size={36} rounded={11} />
                      <div className="disc-text"><strong>{d.label}</strong><span>{p.name} · {d.source}{d.sourcePath ? ` · ${d.sourcePath}` : ""}</span></div>
                      <code>{d.masked}</code>
                      {d.imported ? <Tag tone="neutral">已导入</Tag> : <Tag tone="green">可导入</Tag>}
                    </button>
                  );
                })}
              </div>
              <div className="disc-foot">
                <span>已选择 {disc.filter((d) => picked.has(d.id) && !d.imported).length} / {disc.filter((d) => !d.imported).length} 个可导入登录</span>
                <div>
                  <button className="btn btn-ghost btn-sm" onClick={() => { setMode("pick"); setEditingId(null); setProviderId(null); }}>手动添加</button>
                  <button className="btn btn-primary btn-sm" disabled={discImporting || disc.filter((d) => picked.has(d.id) && !d.imported).length === 0} onClick={() => void doImportDiscovered()}>
                    {discImporting ? <Spinner size={14} /> : <Sparkles size={14} />} 导入并自动同步
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {mode === "form" && provider && (
        <div className="form-body">
          {!editing && provider.methods.length > 1 && (
            <div className="method-tabs">
              <div className="method-tabs-label">接入方式</div>
              <div className="method-tabs-row">
                {provider.methods.map((m) => (
                  <button key={m} type="button" className={`method-tab ${authMode === m ? "on" : ""}`} onClick={() => { setAuthMode(m); setError(null); }}>
                    {methodIcon(m)} {methodLabel(provider, m)}
                  </button>
                ))}
              </div>
              {provider.autoHint && <p className="method-hint"><Sparkles size={13} /> {provider.autoHint}</p>}
            </div>
          )}
          {!canDiscover && authMode === "local" && (
            <div className="notice notice-neutral">
              <Smartphone size={17} />
              <div>
                <strong>{provider.id === "qwen" ? "本机 CLI 自动读取需要在桌面端使用" : "本机凭证自动发现需要在桌面端使用"}</strong>
                <span>{provider.id === "qwen" ? "手机端请改用「阿里云 AK 自动读取」或手动记录订阅；桌面端可直接调用 qianwen / bl 命令读取用量。" : "手机端可以直接粘贴 Access Token（以及 Account ID 等字段），数据同样会正常同步。"}</span>
              </div>
            </div>
          )}
          {editing && (
            <div className="notice notice-neutral">
              <AlertCircle size={17} />
              <div><strong>正在编辑已有连接</strong><span>{authMode === "manual" ? "修改套餐或续费信息会立即更新账单与提醒。" : authMode === "local" && localNeedsNoSecret(provider, authMode) ? "CLI 选择与字段修改后会重新调用本机命令读取用量。" : "密钥留空表示保持不变；填写新密钥后会替换旧密钥并重新同步。"}</span></div>
            </div>
          )}

          {provider.notes && (
            <p className="provider-note"><AlertCircle size={14} /> {provider.notes}</p>
          )}

          {authMode === "oauth" && !editing ? (
            <div className="oauth-panel">
              <div className="oauth-head">
                <div className="oauth-logo"><Github size={26} /></div>
                <div><strong>使用 GitHub 账号安全登录</strong><p>余量只申请 <code>read:user</code> 权限，用于读取你的 GitHub Copilot 套餐额度。整个授权在 GitHub 官方页面完成，余量不会接触你的 GitHub 密码。</p></div>
              </div>
              <Field label="账号名称（可选）" hint="方便在列表里区分多个 GitHub 账号">
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="例如：个人 GitHub" maxLength={40} />
              </Field>
              <details className="oauth-enterprise">
                <summary>使用 GitHub Enterprise？</summary>
                <Field label="企业主机地址（可选）" hint="例如 github.example.com；公开 GitHub 留空即可">
                  <input value={enterpriseHost} onChange={(e) => setEnterpriseHost(e.target.value)} placeholder="github.example.com" />
                </Field>
              </details>
              {(oauthStatus === "idle" || oauthStatus === "starting" || oauthStatus === "error") && (
                <>
                  {oauthError && <div className="form-error"><AlertCircle size={15} /> {oauthError}</div>}
                  <button className="btn btn-primary btn-block" onClick={() => void startOauth()} disabled={oauthStatus === "starting"}>
                    {oauthStatus === "starting" ? <><Spinner size={15} /> 正在向 GitHub 申请设备码…</> : <><Github size={16} /> 获取 GitHub 设备码</>}
                  </button>
                </>
              )}
              {flow && oauthStatus === "waiting" && (
                <div className="device-flow">
                  <div className="df-steps">
                    <span className="df-step on">1</span><em /><span className="df-step on">2</span><em /><span className="df-step">3</span>
                  </div>
                  <p className="df-title">在 GitHub 页面输入下面的设备码</p>
                  <button className="df-code" onClick={() => { void copy(flow.userCode, "设备码"); toast("设备码已复制", "success"); }} title="点击复制">
                    <span>{flow.userCode}</span><Copy size={16} />
                  </button>
                  <button className="btn btn-primary btn-block" onClick={() => openExternal(flow.verificationUriComplete || flow.verificationUri)}>
                    打开 GitHub 登录页面 <ExternalLink size={15} />
                  </button>
                  <ol className="df-guide">
                    <li>在弹出的 GitHub 页面输入上方设备码</li>
                    <li>确认授权 <code>read:user</code> 权限</li>
                    <li>回到这里，余量会在几秒内自动完成连接</li>
                  </ol>
                  <p className="df-wait"><Spinner size={14} /> 等待你在浏览器中完成授权，设备码 {Math.max(1, Math.round(flow.expiresIn / 60))} 分钟内有效…</p>
                  <div className="df-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => openExternal(flow.verificationUriComplete || flow.verificationUri)}><Link2 size={14} /> 没有自动弹出？点这里打开</button>
                    <button className="btn btn-ghost btn-sm" onClick={cancelOauth}>取消授权</button>
                  </div>
                </div>
              )}
              {oauthStatus === "success" && (
                <div className="oauth-success"><Check size={22} /><div><strong>授权成功，正在连接…</strong><span>马上为你读取 Copilot 额度</span></div></div>
              )}
              <p className="oauth-privacy"><ShieldCheck size={13} /> 授权得到的令牌只保存在本机，仅用于读取你的 Copilot 额度，不会用于其他用途。</p>
            </div>
          ) : authMode === "manual" ? (
            <div className="manual-form">
              <div className="plan-grid">
                {(provider.plans ?? []).map((pl) => (
                  <button key={pl.id} type="button" className={`plan-option ${planId === pl.id ? "on" : ""}`} onClick={() => choosePlan(pl.id)}>
                    <div><strong>{pl.name}</strong>{pl.tagline && <span>{pl.tagline}</span>}</div>
                    <em>{pl.price !== undefined ? `${pl.currency === "USD" ? "$" : "¥"}${pl.price}` : ""}<small>/{pl.cycle === "yearly" ? "年" : "月"}</small></em>
                    {planId === pl.id && <span className="plan-check"><Check size={12} /></span>}
                  </button>
                ))}
                <button type="button" className={`plan-option ${planId === "custom" ? "on" : ""}`} onClick={() => choosePlan("custom")}>
                  <div><strong>自定义订阅</strong><span>自己填名称和价格</span></div>
                  <em>任意</em>
                  {planId === "custom" && <span className="plan-check"><Check size={12} /></span>}
                </button>
              </div>
              <div className="form-grid">
                <Field label="显示名称" required hint={planId !== "custom" ? "可自定义，例如「工作号」" : "例如：某平台会员"}>
                  <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={planName || provider.name} maxLength={40} />
                </Field>
                <Field label="订阅/套餐名称" required>
                  <input value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="例如：ChatGPT Plus" maxLength={50} />
                </Field>
                <Field label="价格" hint="留空表示只记录续费日">
                  <div className="input-affix">
                    <span>{planCurrency === "USD" ? "$" : planCurrency === "CNY" ? "¥" : planCurrency}</span>
                    <input inputMode="decimal" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} placeholder="20" />
                  </div>
                </Field>
                <Field label="币种">
                  <select value={planCurrency} onChange={(e) => setPlanCurrency(e.target.value)}>
                    <option value="USD">USD 美元</option>
                    <option value="CNY">CNY 人民币</option>
                    <option value="EUR">EUR 欧元</option>
                    <option value="GBP">GBP 英镑</option>
                  </select>
                </Field>
                <Field label="付费周期">
                  <select value={planCycle} onChange={(e) => setPlanCycle(e.target.value as "monthly" | "yearly")}>
                    <option value="monthly">按月付费</option>
                    <option value="yearly">按年付费</option>
                  </select>
                </Field>
                <Field label="下次续费日" hint="会根据这个日期算倒计时和提醒">
                  <input type="date" value={renewAt} onChange={(e) => setRenewAt(e.target.value)} />
                </Field>
                <div className="form-span-2">
                  <Field label="备注">
                    <input value={planNote} onChange={(e) => setPlanNote(e.target.value)} placeholder="例如：年付优惠价、家庭共享…" maxLength={80} />
                  </Field>
                </div>
              </div>
              <p className="form-hint"><AlertCircle size={13} /> 手动订阅不会自动查询余额；所有费用会折算成人民币计入月度总支出、预算进度和续费日历。</p>
            </div>
          ) : (
            <div className="credential-form">
              {showWebLogin && provider.webLogin && (
                <div className="web-login-card">
                  <div className="wl-icon"><LogIn size={20} /></div>
                  <div className="wl-text">
                    <strong>{canWebLogin ? "用应用内浏览器登录，自动获取额度" : "在浏览器登录后，复制 Cookie 手动粘贴"}</strong>
                    <span>{canWebLogin ? (provider.webLogin.note ?? "打开内置登录窗口，登录完成后关闭窗口即可自动读取登录信息。") : `当前是网页版，无法自动读取 Cookie。点击按钮打开 ${provider.name} 登录页，登录后按 F12 → Network 复制请求头 Cookie，粘贴到下方即可。`}</span>
                  </div>
                  {canWebLogin ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void doWebLogin()} disabled={loginBusy || saving}>
                      {loginBusy ? <><Spinner size={14} /> 等待登录窗口…</> : <><LogIn size={14} /> 打开登录窗口</>}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openExternal(provider.webLogin!.url)}>
                      <ExternalLink size={14} /> 打开登录页
                    </button>
                  )}
                </div>
              )}
              {localNeedsNoSecret(provider, authMode) ? (
                <div className="cred-head cred-head-cli">
                  <div>
                    <strong><TerminalSquare size={15} /> 本机 CLI 自动读取（免密钥）</strong>
                    <span>余量会调用你电脑上的 {values.cli === "bl" ? "bl（阿里云百炼 CLI）" : "qianwen（通义千问 CLI）"} 命令，直接读取套餐用量与重置时间，不需要填写密钥。</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="cred-head">
                    <div><strong>{secretTitle}</strong><span>{secretHelp}</span></div>
                    {provider.consoleUrl && <button className="btn btn-ghost btn-sm" onClick={() => openExternal(provider.consoleUrl!)}>去获取 <ExternalLink size={13} /></button>}
                  </div>
                  {qwenCookie && (
                    <div className="cred-hint"><Cookie size={15} /><span>推荐先打开 <button className="link-btn" onClick={() => openExternal("https://platform.qianwenai.com/home/billing/subscription/token-plan-individual")}>千问 Token Plan 控制台</button> 登录，再复制请求头 Cookie；余量会直接读取 5 小时、每周、每月额度与重置时间。</span></div>
                  )}
                  {authMode === "local" && (
                    <div className="cred-hint"><MonitorSmartphone size={15} /><span>本机登录凭证会从默认位置自动读取；如果读不到，你也可以把 Access Token 直接粘贴到下面。</span></div>
                  )}
                  <Field label={secretTitle} required={!editing && authMode !== "local"} hint={editing ? "留空保持不变" : authMode === "local" ? "已登录本机工具可留空，由自动发现读取" : "仅保存在本机"}>
                    <div className="secret-input">
                      {qwenCookie ? <Cookie size={16} /> : <KeyRound size={16} />}
                      <input type={showSecret ? "text" : "password"} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={editing ? (editing.secretHint ? `当前：${editing.secretHint}` : "留空保持不变") : qwenCookie ? "粘贴 platform.qianwenai.com 的完整 Cookie" : (provider.id === "deepseek" ? "sk-..." : provider.id === "qwen" ? "阿里云 AccessKey Secret" : "粘贴你的密钥")} autoComplete="off" spellCheck={false} />
                      <button type="button" className="icon-btn" onClick={() => setShowSecret((v) => !v)} aria-label={showSecret ? "隐藏密钥" : "显示密钥"}>{showSecret ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </Field>
                </>
              )}
              {(provider.fields ?? []).filter((f) => fieldApplies(f, provider, authMode)).map((f) => (
                <ProviderFieldInput key={f.key} field={f} value={values[f.key] ?? ""} onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />
              ))}
              <Field label="账号名称（可选）" hint="方便在列表中区分多个 Key">
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`例如：${provider.name} 个人号`} maxLength={40} />
              </Field>
              {provider.methods.includes("local") && canDiscover && (
                <div className="inline-discover">
                  <MonitorSmartphone size={16} />
                  <span>不想手动粘贴？</span>
                  <button className="link-btn" onClick={() => void runDiscover()}>自动扫描本机凭证</button>
                </div>
              )}
              {provider.docsUrl && <p className="form-hint">遇到问题？<button className="link-btn" onClick={() => openExternal(provider.docsUrl!)}>查看 {provider.name} 接口说明 <ExternalLink size={12} /></button></p>}
            </div>
          )}
          {error && <div className="form-error" role="alert"><AlertCircle size={15} /> {error}</div>}
        </div>
      )}
    </Sheet>
  );
}

function ProviderFieldInput({ field, value, onChange }: { field: ProviderField; value: string; onChange: (v: string) => void }) {
  if (field.type === "select") {
    return (
      <Field label={field.label} required={field.required} hint={field.help}>
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {(field.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>
    );
  }
  return (
    <Field label={field.label} required={field.required} hint={field.help}>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} autoComplete="off" spellCheck={false} />
    </Field>
  );
}
