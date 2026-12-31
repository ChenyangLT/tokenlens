import React, { useEffect, useRef, useState } from "react";
import { PROVIDERS, formatMoney, getProvider, type Settings } from "@tokenlens/core";
import {
  Bell, Check, ChevronRight, CircleDollarSign, Cloud, Download, ExternalLink, Eye, EyeOff, FileJson, Flame, Globe2, HardDriveDownload, Info, Laptop,
  LayoutDashboard, Lock, MonitorSmartphone, Moon, Palette, Radar, RefreshCw, RotateCcw, Save, ScanSearch, Settings2, ShieldCheck, Smartphone, Sun, Trash2, Upload, Wallet, Wand2,
} from "lucide-react";
import { useApp } from "../store";
import { isDesktop, openExternal } from "../backend";
import { ConfirmDialog } from "../components/Dialogs";
import { Field, IconBtn, Kbd, PageHead, ProviderMark, SectionHead, Segmented, Spinner, Tag, Toggle, useCopy } from "../components/ui";

function useDraftNumber(value: number, onCommit: (n: number) => void) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText(String(value)); }, [value]);
  const commit = () => {
    const n = Number(text);
    if (Number.isFinite(n) && n >= 0) onCommit(n);
    else setText(String(value));
  };
  return { text, setText, commit };
}

export default function SettingsPage() {
  const { data, saveSettings, refreshFx, fxRefreshing, exportVault, importVault, importDemo, clearAll, confirm, toast, refresh, refreshing } = useApp();
  const s = data?.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [importText, setImportText] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [copy] = useCopy();
  const budget = useDraftNumber(s?.monthlyBudget ?? 0, (n) => void saveSettings({ monthlyBudget: n }));
  const lowBal = useDraftNumber(s?.lowBalanceCny ?? 10, (n) => void saveSettings({ lowBalanceCny: n }));
  const threshold = useDraftNumber(s?.alertThresholdPct ?? 80, (n) => void saveSettings({ alertThresholdPct: Math.min(99, Math.max(50, n)) }));
  const peakLead = useDraftNumber(s?.peakAlertLeadMinutes ?? 2, (n) => void saveSettings({ peakAlertLeadMinutes: Math.min(30, Math.max(0, Math.round(n))) }));
  if (!s) return null;

  const patch = (p: Partial<Settings>) => void saveSettings(p);
  const providersInUse = [...new Set((data?.connections ?? []).map((c) => c.providerId))];

  const doExport = async (includeSecrets: boolean) => {
    setBusy("export");
    try {
      const json = await exportVault(includeSecrets);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const d = new Date();
      a.href = url;
      a.download = `tokenlens-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}${includeSecrets ? "-with-secrets" : ""}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast(includeSecrets ? "已导出含密钥的完整备份，请妥善保管" : "已导出不含密钥的备份", "success");
    } catch (e: any) {
      toast(e?.message ?? "导出失败", "error");
    } finally { setBusy(null); }
  };

  const pickImport = (file?: File) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast("备份文件超过 2MB，无法导入", "error"); return; }
    const r = new FileReader();
    r.onload = () => {
      const text = String(r.result ?? "");
      try {
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || !("connections" in parsed)) throw new Error("格式不正确");
        setImportText(text);
        setImportOpen(true);
      } catch { toast("这不是有效的余量备份文件", "error"); }
    };
    r.readAsText(file);
  };

  const doImport = async () => {
    if (!importText) return;
    setBusy("import");
    try {
      await importVault(importText);
      setImportOpen(false); setImportText(null);
    } catch (e: any) { toast(e?.message ?? "导入失败", "error"); }
    finally { setBusy(null); }
  };

  const askClear = () => {
    confirm({
      title: "清空全部本地数据？",
      body: "将删除所有账户连接、密钥、历史记录和设置，且无法恢复。如果你只是想移除某个账户，请到「账户」页单独删除。建议先导出备份。",
      confirmLabel: "全部清空",
      danger: true,
      onConfirm: async () => { await clearAll(); },
    });
  };

  const toggleProvider = (id: string) => {
    const cur = s.widgetProviderIds ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    patch({ widgetProviderIds: next });
  };

  return (
    <div className="page settings-page">
      <PageHead eyebrow="设置" title="偏好与数据" desc="外观、刷新频率、预算提醒和桌面浮窗都在这里调整，修改会自动保存" />

      <div className="settings-grid">
        <div className="settings-col">
          <section className="card settings-card enter">
            <SectionHead title="外观" desc="选择界面主题与金额显示方式" />
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Palette size={18} /></div><div><strong>主题</strong><span>跟随系统时会随系统深浅色自动切换</span></div></div>
              <Segmented value={s.theme} onChange={(v) => patch({ theme: v })} options={[{ value: "light", label: <><Sun size={14} /> 浅色</> }, { value: "dark", label: <><Moon size={14} /> 深色</> }, { value: "system", label: <><Laptop size={14} /> 跟随系统</> }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Globe2 size={18} /></div><div><strong>显示货币</strong><span>按设置汇率统一折算展示，不改变账户原始币种</span></div></div>
              <Segmented value={s.currency} onChange={(v) => patch({ currency: v })} options={[{ value: "CNY", label: "¥ 人民币" }, { value: "USD", label: "$ 美元" }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon">{s.hideAmounts ? <EyeOff size={18} /> : <Eye size={18} />}</div><div><strong>隐藏金额</strong><span>在公共场合展示时把余额和花费显示为圆点，详情里仍可查看</span></div></div>
              <Toggle checked={s.hideAmounts} onChange={(v) => patch({ hideAmounts: v })} label="隐藏金额" />
            </div>
            {isDesktop() && (
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><MonitorSmartphone size={18} /></div><div><strong>开机自动启动</strong><span>登录系统后在后台启动余量，随时看余额</span></div></div>
                <Toggle checked={s.autoLaunch} onChange={(v) => patch({ autoLaunch: v })} label="开机自动启动" />
              </div>
            )}
          </section>

          <section className="card settings-card enter" id="set-peak">
            <SectionHead title="高峰时段与重置雷达" desc="追踪官方高峰/谷时切换，并自动监测 Tibo 公布的额度重置消息" />
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Flame size={18} /></div><div><strong>显示高峰时段</strong><span>在总览和账户列表标注 DeepSeek 等平台的优惠时段与切换倒计时</span></div></div>
              <Toggle checked={s.showPeak} onChange={(v) => patch({ showPeak: v })} label="显示高峰时段" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Radar size={18} /></div><div><strong>Tibo 重置雷达</strong><span>自动监测 Tibo（@thsottiaux）公布的 Codex 重置，并显示 24h / 48h 预测</span></div></div>
              <Toggle checked={s.radarEnabled} onChange={(v) => patch({ radarEnabled: v })} label="Tibo 重置雷达" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Bell size={18} /></div><div><strong>重置发生时通知我</strong><span>雷达确认公布重置后弹出系统通知</span></div></div>
              <Toggle checked={s.radarAlerts} onChange={(v) => patch({ radarAlerts: v })} label="重置通知" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Radar size={18} /></div><div><strong>雷达检查间隔</strong><span>后台多久请求一次预测与信息流（5–240 分钟）</span></div></div>
              <Select value={String(s.radarIntervalMinutes)} onChange={(v) => patch({ radarIntervalMinutes: Number(v) })} options={[{ value: "5", label: "每 5 分钟" }, { value: "10", label: "每 10 分钟" }, { value: "15", label: "每 15 分钟" }, { value: "30", label: "每 30 分钟" }, { value: "60", label: "每 1 小时" }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Flame size={18} /></div><div><strong>高峰切换提前提醒</strong><span>离高峰/谷时切换还有多少分钟时提醒，填 0 表示不提前提醒</span></div></div>
              <div className="input-affix input-affix-sm"><input inputMode="numeric" value={peakLead.text} onChange={(e) => peakLead.setText(e.target.value)} onBlur={peakLead.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} aria-label="提前提醒分钟" /><span>分钟</span></div>
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Globe2 size={18} /></div><div><strong>高峰显示时区</strong><span>决定高峰时间段与倒计时按哪个时区展示</span></div></div>
              <Select value={s.peakTimeZone} onChange={(v) => patch({ peakTimeZone: v })} options={[{ value: "local", label: "本机时区" }, { value: "Asia/Shanghai", label: "北京时间 (UTC+8)" }, { value: "UTC", label: "UTC" }, { value: "America/Los_Angeles", label: "太平洋时间" }, { value: "Europe/London", label: "伦敦时间" }, { value: "Asia/Tokyo", label: "东京时间" }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><ScanSearch size={18} /></div><div><strong>启动时自动扫描本机凭证</strong><span>桌面端启动后自动查找环境变量 Key、本机 CLI 配置与已登录的浏览器凭证</span></div></div>
              <Toggle checked={s.autoScan} onChange={(v) => patch({ autoScan: v })} label="自动扫描本机凭证" />
            </div>
          </section>

          <section className="card settings-card enter" id="set-budget">
            <SectionHead title="预算与提醒" desc="设置月度预算与低余额阈值，自动生成提醒" />
            <div className="setting-inputs">
              <Field label="月度预算（人民币）" hint="包含 API 花费和订阅月费；填 0 表示不设预算">
                <div className="input-affix"><span>¥</span><input inputMode="decimal" value={budget.text} onChange={(e) => budget.setText(e.target.value)} onBlur={budget.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
              <Field label="低余额提醒阈值（人民币）" hint="按量账户折算后低于此值会提醒">
                <div className="input-affix"><span>¥</span><input inputMode="decimal" value={lowBal.text} onChange={(e) => lowBal.setText(e.target.value)} onBlur={lowBal.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
              <Field label="额度使用率提醒（%）" hint="任一额度窗口使用超过此比例时提醒你">
                <div className="input-affix"><span>%</span><input inputMode="numeric" value={threshold.text} onChange={(e) => threshold.setText(e.target.value)} onBlur={threshold.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
            </div>
            <div className="settings-subhead"><Bell size={15} /> 通知类型</div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Wallet size={18} /></div><div><strong>低余额提醒</strong><span>账户余额低于阈值时通知</span></div></div>
              <Toggle checked={s.notifications.lowBalance} onChange={(v) => patch({ notifications: { ...s.notifications, lowBalance: v } })} label="低余额提醒" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><ShieldCheck size={18} /></div><div><strong>额度告急提醒</strong><span>套餐窗口使用率超过设定比例时通知</span></div></div>
              <Toggle checked={s.notifications.quota80} onChange={(v) => patch({ notifications: { ...s.notifications, quota80: v } })} label="额度告急提醒" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><RefreshCw size={18} /></div><div><strong>额度重置提醒</strong><span>套餐额度窗口重置时通知</span></div></div>
              <Toggle checked={s.notifications.reset} onChange={(v) => patch({ notifications: { ...s.notifications, reset: v } })} label="额度重置提醒" />
            </div>
          </section>

          <section className="card settings-card enter">
            <SectionHead title="刷新与汇率" desc="控制自动同步节奏和美元汇率" />
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><RefreshCw size={18} /></div><div><strong>自动刷新间隔</strong><span>应用在前台时按此间隔自动同步余额与额度</span></div></div>
              <Select value={String(s.refreshMinutes)} onChange={(v) => patch({ refreshMinutes: Number(v) })} options={[{ value: "5", label: "每 5 分钟" }, { value: "10", label: "每 10 分钟" }, { value: "15", label: "每 15 分钟" }, { value: "30", label: "每 30 分钟" }, { value: "60", label: "每 1 小时" }, { value: "0", label: "手动刷新" }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><CircleDollarSign size={18} /></div><div><strong>美元兑人民币汇率</strong><span>1 USD = {s.fxUSDCNY.toFixed(4)} CNY{s.fxUpdatedAt ? ` · 更新于 ${new Date(s.fxUpdatedAt).toLocaleDateString("zh-CN")}` : " · 使用默认值"}</span></div></div>
              <button className="btn btn-ghost btn-sm" disabled={fxRefreshing} onClick={() => void refreshFx()}><RefreshCw size={14} className={fxRefreshing ? "spin" : ""} /> {fxRefreshing ? "获取中…" : "更新汇率"}</button>
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Save size={18} /></div><div><strong>立即同步全部账户</strong><span>不等待自动刷新，马上拉取一次最新数据</span></div></div>
              <button className="btn btn-ghost btn-sm" disabled={refreshing} onClick={() => void refresh()}><RefreshCw size={14} className={refreshing ? "spin" : ""} /> {refreshing ? "同步中…" : "立即同步"}</button>
            </div>
          </section>
        </div>

        <div className="settings-col">
          {isDesktop() ? (
            <section className="card settings-card enter">
              <SectionHead title="桌面浮窗" desc="透明置顶小窗，常驻桌面随时看余额" action={<button className="btn btn-ghost btn-sm" onClick={() => window.tokenlensDesktop?.windowControls.openWidget()}><LayoutDashboard size={14} /> 打开浮窗</button>} />
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><MonitorSmartphone size={18} /></div><div><strong>始终置顶</strong><span>浮窗始终显示在其他窗口上方</span></div></div>
                <Toggle checked={s.widgetAlwaysOnTop} onChange={(v) => { patch({ widgetAlwaysOnTop: v }); window.tokenlensDesktop?.windowControls.togglePin(v); }} label="始终置顶" />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><LayoutDashboard size={18} /></div><div><strong>紧凑模式</strong><span>只显示服务商图标和余额，减小高度</span></div></div>
                <Toggle checked={s.widgetCompact} onChange={(v) => { patch({ widgetCompact: v }); window.tokenlensDesktop?.windowControls.setWidgetCompact?.(v); }} label="紧凑模式" />
              </div>
              <div className="setting-row column">
                <div className="sr-label"><div className="sr-icon"><Eye size={18} /></div><div><strong>浮窗透明度</strong><span>当前 {Math.round(s.widgetOpacity * 100)}% · 越低越透出桌面</span></div></div>
                <input type="range" min={0.4} max={1} step={0.02} value={s.widgetOpacity} onChange={(e) => patch({ widgetOpacity: Number(e.target.value) })} className="range" aria-label="浮窗透明度" />
              </div>
              <div className="setting-row column">
                <div className="sr-label"><div className="sr-icon"><Check size={18} /></div><div><strong>浮窗显示的服务商</strong><span>{s.widgetProviderIds?.length ? `已选 ${s.widgetProviderIds.length} 家` : "未选择时自动展示余额最高 / 额度最紧的几家"}</span></div></div>
                <div className="provider-pick">
                  {(providersInUse.length ? providersInUse : PROVIDERS.slice(0, 12).map((p) => p.id)).map((id) => {
                    const p = getProvider(id);
                    const on = (s.widgetProviderIds ?? []).includes(id);
                    return (
                      <button key={id} className={`pick-chip ${on ? "on" : ""}`} onClick={() => toggleProvider(id)}>
                        <ProviderMark providerId={id} size={20} rounded={6} /> {p.name} {on && <Check size={12} />}
                      </button>
                    );
                  })}
                </div>
                {(s.widgetProviderIds ?? []).length > 0 && <button className="link-btn" onClick={() => patch({ widgetProviderIds: [] })}>恢复自动选择</button>}
              </div>
            </section>
          ) : (
            <section className="card settings-card enter">
              <SectionHead title="桌面浮窗预览" desc="在电脑上安装余量桌面端后，可以把余额固定到桌面角落" />
              <div className="widget-promo">
                <div className="wp-mock">
                  <div className="wp-mock-top"><span className="live-dot" /> 余量</div>
                  <div className="wp-mock-row"><ProviderMark providerId="deepseek" size={26} rounded={8} /><span>DeepSeek</span><strong>¥ 128.40</strong></div>
                  <div className="wp-mock-row"><ProviderMark providerId="kimi-code" size={26} rounded={8} /><span>Kimi Code</span><strong className="text-orange">剩余 38%</strong></div>
                  <div className="wp-mock-row"><ProviderMark providerId="openrouter" size={26} rounded={8} /><span>OpenRouter</span><strong>$ 21.06</strong></div>
                </div>
                <div className="wp-text">
                  <strong>小插件，常驻桌面</strong>
                  <p>透明浮窗 + 系统托盘 + 全局快捷键，登录后自动读取本机已有的 Claude Code、Codex 凭证，无需复制粘贴。</p>
                  <p className="wp-download">桌面端源码在仓库 <code>apps/desktop</code>，按 README 执行 <code>pnpm dev:desktop</code> 即可运行。</p>
                </div>
              </div>
            </section>
          )}

          <section className="card settings-card enter">
            <SectionHead title="数据与备份" desc="所有数据默认只保存在本机；你随时可以导出带走" />
            <div className="backup-row">
              <button className="backup-btn" disabled={busy === "export"} onClick={() => void doExport(false)}>
                <div className="bb-icon"><Download size={18} /></div>
                <div><strong>导出备份（不含密钥）</strong><span>JSON 文件，可在其它设备继续导入</span></div>
                <ChevronRight size={16} />
              </button>
              <button className="backup-btn" disabled={busy === "export"} onClick={() => void doExport(true)}>
                <div className="bb-icon bb-warn"><Lock size={18} /></div>
                <div><strong>导出完整备份（含密钥）</strong><span>明文包含 API Key，请确认保存位置安全</span></div>
                <ChevronRight size={16} />
              </button>
              <button className="backup-btn" onClick={() => fileRef.current?.click()}>
                <div className="bb-icon bb-blue"><Upload size={18} /></div>
                <div><strong>导入备份</strong><span>支持余量导出的 JSON 备份文件</span></div>
                <ChevronRight size={16} />
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { pickImport(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            <div className="data-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => void importDemo()}><Wand2 size={14} /> 加载演示数据</button>
              <button className="btn btn-ghost btn-sm btn-danger-ghost" onClick={askClear}><Trash2 size={14} /> 清空全部数据</button>
            </div>
            <p className="data-note"><ShieldCheck size={13} /> 本机数据{data?.encryption === "os" ? "使用系统钥匙串加密" : "以明文保存在本机存储中"}。手机端使用 Capacitor 打包时同样仅保存在应用沙盒内，不会上传到任何服务器。</p>
          </section>

          <section className="card settings-card enter">
            <SectionHead title="关于余量" desc="TokenLens · 你的 AI 额度仪表盘" />
            <div className="about-box">
              <div className="about-logo"><span className="live-dot" /></div>
              <div>
                <strong>余量 TokenLens</strong>
            <span>版本 {isDesktop() ? window.tokenlensDesktop?.versions?.app ?? "0.2.1" : "0.2.1-pwa"} · 支持 {PROVIDERS.length} 家服务商</span>
              </div>
              <Tag tone="green">桌面 + 手机</Tag>
            </div>
            <ul className="about-links">
              <li><button onClick={() => openExternal("https://github.com")}><Info size={15} /> 使用说明与常见问题 <ExternalLink size={13} /></button></li>
              <li><button onClick={() => openExternal("https://platform.deepseek.com")}><Globe2 size={15} /> DeepSeek 开放平台 <ExternalLink size={13} /></button></li>
              <li><button onClick={() => { void copy("tokenlens"); toast("已复制，可粘贴到反馈里", "success"); }}><FileJson size={15} /> 复制诊断标识 <Kbd>tokenlens</Kbd></button></li>
            </ul>
            <p className="about-disclaimer">余额与额度来自各服务商公开或界面使用的接口，可能因官方调整而暂时失效；所有数据仅供参考，请以官方控制台为准。余量不会上传、出售或分享你的密钥。</p>
          </section>
        </div>
      </div>

      {importOpen && (
        <ConfirmDialog
          title="导入这份备份？"
          body={`备份中包含 ${(() => { try { return (JSON.parse(importText ?? "{}").connections ?? []).length; } catch { return "?"; } })()} 个账户连接。导入会覆盖本机现有的连接、历史与设置，建议先导出当前数据。`}
          confirmLabel={busy === "import" ? "导入中…" : "覆盖并导入"}
          onConfirm={doImport}
          onClose={() => { if (busy !== "import") { setImportOpen(false); setImportText(null); } }}
        />
      )}
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="select-wrap">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronRight size={14} style={{ transform: "rotate(90deg)" }} />
    </div>
  );
}
