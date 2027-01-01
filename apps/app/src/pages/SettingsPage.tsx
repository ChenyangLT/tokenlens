import React, { useEffect, useRef, useState } from "react";
import { PROVIDERS, formatMoney, getProvider, relativeTime, type CardBackgroundConfig, type ConnectionView, type PluginSummary, type Settings } from "@tokenlens/core";
import {
  ArrowUpCircle, Bell, Check, ChevronRight, CircleDollarSign, Cloud, Download, ExternalLink, Eye, EyeOff, FileJson, Flame, FolderOpen, Globe2, HardDriveDownload, Image as ImageIcon, Info, Laptop,
  LayoutDashboard, Lock, MonitorSmartphone, Moon, PackageOpen, Palette, Pin, Play, Puzzle, Radar, RefreshCw, RotateCcw, Save, ScanSearch, Settings2, ShieldCheck, Smartphone, Sun, Trash2, Upload, Wallet, Wand2,
} from "lucide-react";
import { useApp } from "../store";
import { isDesktop, openExternal } from "../backend";
import { ConfirmDialog } from "../components/Dialogs";
import { Field, IconBtn, Kbd, PageHead, ProviderMark, SectionHead, Segmented, Spinner, Tag, Toggle, useCopy } from "../components/ui";
import { CARD_BG_KINDS, CardBackgroundPreview, resolveCardBackground, resolveInnerCardBackground } from "../components/CardBackground";
import { canUseMobileWidget, requestPinMobileWidget } from "../mobileWidget";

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
  const { data, backend, applyData, saveSettings, refreshFx, fxRefreshing, exportVault, importVault, importDemo, clearAll, confirm, toast, refresh, refreshing } = useApp();
  const s = data?.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [importText, setImportText] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [pluginBusy, setPluginBusy] = useState<string | null>(null);
  const [copy] = useCopy();
  const budget = useDraftNumber(s?.monthlyBudget ?? 0, (n) => void saveSettings({ monthlyBudget: n }));
  const lowBal = useDraftNumber(s?.lowBalanceCny ?? 10, (n) => void saveSettings({ lowBalanceCny: n }));
  const threshold = useDraftNumber(s?.alertThresholdPct ?? 80, (n) => void saveSettings({ alertThresholdPct: Math.min(99, Math.max(50, n)) }));
  const tpAlert = useDraftNumber(s?.tokenPlanAlertPct ?? 20, (n) => void saveSettings({ tokenPlanAlertPct: Math.min(100, Math.max(0, Math.round(n))) }));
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

  const checkUpdateNow = async () => {
    if (!backend.checkUpdate || updateBusy) return;
    setUpdateBusy(true);
    try {
      const info = await backend.checkUpdate(true);
      if (data) applyData({ ...data, update: info });
      if (info.error) toast("检查更新失败：" + info.error, "error");
      else if (info.hasUpdate) toast(`发现新版本 v${info.latestVersion}`, "success");
      else toast("当前已是最新版本", "success");
    } catch (e: any) { toast(e?.message ?? "检查更新失败", "error"); }
    finally { setUpdateBusy(false); }
  };

  const reloadPlugins = async () => {
    const bridge = window.tokenlensDesktop;
    if (!bridge || pluginBusy) return;
    setPluginBusy("reload");
    try {
      await bridge.invoke("reloadPlugins");
      applyData(await backend.load());
      toast("插件已重新加载", "success");
    } catch (e: any) { toast(e?.message ?? "重载插件失败", "error"); }
    finally { setPluginBusy(null); }
  };

  const togglePlugin = async (p: PluginSummary) => {
    const bridge = window.tokenlensDesktop;
    if (!bridge) return;
    setPluginBusy(p.id);
    try {
      await bridge.invoke("setPluginEnabled", p.id, !p.enabled);
      applyData(await backend.load());
      toast(p.enabled ? `已停用插件 ${p.name}` : `已启用插件 ${p.name}`, "success");
    } catch (e: any) { toast(e?.message ?? "操作插件失败", "error"); }
    finally { setPluginBusy(null); }
  };

  const installPlugin = async () => {
    const bridge = window.tokenlensDesktop;
    if (!bridge || pluginBusy) return;
    setPluginBusy("install");
    try {
      const res = await bridge.invoke("installPluginFolder");
      if (res && res.cancelled) return;
      applyData(await backend.load());
      if (res?.id) toast(`已安装插件 ${res.name ?? res.id}`, "success");
    } catch (e: any) { toast(e?.message ?? "安装插件失败", "error"); }
    finally { setPluginBusy(null); }
  };

  const pinMobileWidget = async () => {
    const ok = await requestPinMobileWidget();
    if (ok) toast("已请求添加主屏幕小组件，请按系统提示确认", "success");
    else toast("当前设备不支持直接添加，请长按桌面空白处从小组件列表添加「余量」", "info");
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
            <SectionHead title="预算与提醒" desc="充值余额与 Token Plan 分开检测、分开设置提醒阈值" />
            <div className="setting-inputs">
              <Field label="月度预算（人民币）" hint="包含 API 花费和订阅月费；填 0 表示不设预算">
                <div className="input-affix"><span>¥</span><input inputMode="decimal" value={budget.text} onChange={(e) => budget.setText(e.target.value)} onBlur={budget.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
              <Field label="充值余额提醒阈值（人民币）" hint="有充值余额的账户折算后低于此值会提醒，与 Token Plan 分开检测">
                <div className="input-affix"><span>¥</span><input inputMode="decimal" value={lowBal.text} onChange={(e) => lowBal.setText(e.target.value)} onBlur={lowBal.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
              <Field label="Token Plan 剩余提醒（%）" hint="Token Plan 剩余额度低于此百分比时提醒；填 0 表示关闭，与充值余额独立">
                <div className="input-affix"><span>%</span><input inputMode="numeric" value={tpAlert.text} onChange={(e) => tpAlert.setText(e.target.value)} onBlur={tpAlert.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
              <Field label="额度使用率提醒（%）" hint="任一额度窗口使用超过此比例时提醒你">
                <div className="input-affix"><span>%</span><input inputMode="numeric" value={threshold.text} onChange={(e) => threshold.setText(e.target.value)} onBlur={threshold.commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></div>
              </Field>
            </div>
            <div className="settings-subhead"><Bell size={15} /> 通知类型</div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Wallet size={18} /></div><div><strong>充值余额提醒</strong><span>账户充值余额低于阈值时通知</span></div></div>
              <Toggle checked={s.notifications.lowBalance} onChange={(v) => patch({ notifications: { ...s.notifications, lowBalance: v } })} label="充值余额提醒" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><CircleDollarSign size={18} /></div><div><strong>Token Plan 余额提醒</strong><span>Token Plan 剩余百分比低于阈值时通知；充值余额与 Token Plan 同时存在时分开检测</span></div></div>
              <Toggle checked={s.notifications.tokenPlan !== false} onChange={(v) => patch({ notifications: { ...s.notifications, tokenPlan: v } })} label="Token Plan 余额提醒" />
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
          <section className="card settings-card enter" id="set-updates">
            <SectionHead title="软件更新" desc="自动检测 GitHub 上的新版本发布" action={<button className="btn btn-ghost btn-sm" disabled={updateBusy || !backend.checkUpdate} onClick={() => void checkUpdateNow()}><RefreshCw size={14} className={updateBusy ? "spin" : ""} /> {updateBusy ? "检查中…" : "检查更新"}</button>} />
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><ArrowUpCircle size={18} /></div><div><strong>自动检查更新</strong><span>定期访问 GitHub Releases 检查是否有新版本</span></div></div>
              <Toggle checked={s.updateCheckEnabled !== false} onChange={(v) => patch({ updateCheckEnabled: v })} label="自动检查更新" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Bell size={18} /></div><div><strong>发现新版本时通知</strong><span>桌面端弹出系统通知，主界面顶部也会出现更新横幅</span></div></div>
              <Toggle checked={s.notifications.update !== false} onChange={(v) => patch({ notifications: { ...s.notifications, update: v } })} label="更新提醒" />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><RefreshCw size={18} /></div><div><strong>检查间隔</strong><span>多久自动检查一次新版本</span></div></div>
              <Select value={String(s.updateCheckIntervalHours ?? 12)} onChange={(v) => patch({ updateCheckIntervalHours: Number(v) })} options={[{ value: "1", label: "每 1 小时" }, { value: "6", label: "每 6 小时" }, { value: "12", label: "每 12 小时" }, { value: "24", label: "每天" }, { value: "72", label: "每 3 天" }, { value: "168", label: "每周" }]} />
            </div>
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Info size={18} /></div><div><strong>当前版本</strong><span>{data?.update?.error ? `上次检查失败：${data.update.error}` : data?.update?.checkedAt ? `上次检查 ${relativeTime(data.update.checkedAt, new Date())}${data.update.latestVersion ? ` · 最新 v${data.update.latestVersion}` : ""}` : "尚未检查"}</span></div></div>
              <div className="set-inline">
                <span className="set-pill">v{isDesktop() ? window.tokenlensDesktop?.versions?.app ?? "0.3.3" : "0.3.3-pwa"}</span>
                {data?.update?.hasUpdate && <button className="btn btn-primary btn-sm" onClick={() => openExternal(data.update?.releaseUrl || "https://github.com/ChenyangLT/tokenlens/releases")}>前往下载 <ExternalLink size={12} /></button>}
              </div>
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
          <section className="card settings-card enter" id="set-card-bg">
            <SectionHead title="软件背景" desc="自定义整个软件与浮窗的背景：纯色、渐变、动态渐变、流沙渐变或图片" />
            <BackgroundEditor settings={s} plugins={data?.plugins ?? []} onChange={(p) => patch(p)} />
          </section>

          <section className="card settings-card enter" id="set-inner-bg">
            <SectionHead title="内部卡片主题" desc="单独为首页主卡、套餐额度卡与账户卡换色，或只加一层毛玻璃模糊背景" />
            <BackgroundEditor settings={s} plugins={data?.plugins ?? []} onChange={(p) => patch(p)} mode="inner" providersInUse={providersInUse} />
          </section>

          <section className="card settings-card enter" id="set-showoff">
            <SectionHead
              title="装B模式"
              desc="所有余额、Token Plan 与额度都可以改成自定义数值，仅用于本机展示"
              action={<Toggle checked={!!s.showOffMode} onChange={(v) => patch({ showOffMode: v })} label="装B模式" />}
            />
            {s.showOffMode ? (
              <ShowOffEditor settings={s} connections={data?.connections ?? []} />
            ) : (
              <p className="showoff-hint">开启后，可以逐个账户自定义显示的余额、套餐名称、Token Plan 剩余百分比 / Credits 与额度剩余百分比；桌面浮窗和手机小组件也会同步显示。</p>
            )}
          </section>

          {isDesktop() ? (
            <section className="card settings-card enter">
              <SectionHead title="桌面浮窗" desc="透明置顶小窗，常驻桌面随时看余额" action={<button className="btn btn-ghost btn-sm" onClick={() => window.tokenlensDesktop?.windowControls.openWidget()}><LayoutDashboard size={14} /> 打开浮窗</button>} />
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><MonitorSmartphone size={18} /></div><div><strong>启用桌面浮窗</strong><span>关闭后开机启动只保留托盘，主界面侧栏按钮可随时重新显示</span></div></div>
                <Toggle checked={s.widgetEnabled !== false} onChange={(v) => { patch({ widgetEnabled: v }); window.tokenlensDesktop?.windowControls.setWidgetEnabled?.(v); }} label="启用桌面浮窗" />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Pin size={18} /></div><div><strong>显示方式</strong><span>独立浮窗可自由摆放并记忆位置；任务栏模式紧贴右侧系统托盘区域展开</span></div></div>
                <Select value={s.widgetDisplayMode ?? "floating"} onChange={(v) => patch({ widgetDisplayMode: v as Settings["widgetDisplayMode"] })} options={[{ value: "floating", label: "桌面浮窗（可拖动）" }, { value: "taskbar", label: "任务栏紧贴右侧展开框" }]} />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><RotateCcw size={18} /></div><div><strong>还原浮窗位置</strong><span>当前已记忆显示器与坐标；一键回到当前屏幕右上角</span></div></div>
                <button className="btn btn-ghost btn-sm" onClick={() => window.tokenlensDesktop?.windowControls.resetWidgetPosition?.()}><RotateCcw size={14} /> 一键还原位置</button>
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Palette size={18} /></div><div><strong>浮窗主题</strong><span>决定浮窗的底色与文字对比度</span></div></div>
                <Select value={s.widgetTheme ?? "light"} onChange={(v) => patch({ widgetTheme: v as Settings["widgetTheme"] })} options={[{ value: "light", label: "暖纸张" }, { value: "dark", label: "墨黑" }, { value: "glass", label: "毛玻璃" }, { value: "brand", label: "荧光绿品牌" }]} />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Palette size={18} /></div><div><strong>强调色</strong><span>浮窗中的进度条、数字与高亮色</span></div></div>
                <Select value={s.widgetAccent ?? "lime"} onChange={(v) => patch({ widgetAccent: v as Settings["widgetAccent"] })} options={[{ value: "lime", label: "荧光绿" }, { value: "orange", label: "活力橙" }, { value: "blue", label: "海湾蓝" }, { value: "violet", label: "星光紫" }, { value: "ink", label: "墨黑" }]} />
              </div>
              <div className="setting-row column">
                <div className="sr-label"><div className="sr-icon"><LayoutDashboard size={18} /></div><div><strong>圆角大小</strong><span>当前 {s.widgetRadius ?? 18}px</span></div></div>
                <input type="range" min={4} max={32} step={1} value={s.widgetRadius ?? 18} onChange={(e) => patch({ widgetRadius: Number(e.target.value) })} className="range" aria-label="浮窗圆角" />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Settings2 size={18} /></div><div><strong>字号缩放</strong><span>按屏幕习惯调整浮窗整体文字大小</span></div></div>
                <Segmented value={s.widgetFontScale ?? "md"} onChange={(v) => patch({ widgetFontScale: v as Settings["widgetFontScale"] })} options={[{ value: "sm", label: "小" }, { value: "md", label: "标准" }, { value: "lg", label: "大" }]} />
              </div>
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Check size={18} /></div><div><strong>显示内容</strong><span>按需决定浮窗里出现哪些模块</span></div></div>
                <div className="pick-inline">
                  <label className="mini-check"><input type="checkbox" checked={s.widgetShowHero !== false} onChange={(e) => patch({ widgetShowHero: e.target.checked })} /> 总余额</label>
                  <label className="mini-check"><input type="checkbox" checked={s.widgetShowTokenPlan !== false} onChange={(e) => patch({ widgetShowTokenPlan: e.target.checked })} /> Token Plan</label>
                  <label className="mini-check"><input type="checkbox" checked={s.widgetShowStatus !== false} onChange={(e) => patch({ widgetShowStatus: e.target.checked })} /> 平台状态</label>
                </div>
              </div>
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

          <section className="card settings-card enter" id="set-mobile">
            <SectionHead title="手机端与小组件" desc="手机 APP 专享的主屏幕小组件与卡片显示" />
            {canUseMobileWidget() && (
              <div className="setting-row">
                <div className="sr-label"><div className="sr-icon"><Smartphone size={18} /></div><div><strong>添加主屏幕小组件</strong><span>在桌面直接看到总余额、健康分与最多 4 个账户 / Token Plan</span></div></div>
                <button className="btn btn-primary btn-sm" onClick={() => void pinMobileWidget()}><Pin size={14} /> 添加到桌面</button>
              </div>
            )}
            <div className="setting-row">
              <div className="sr-label"><div className="sr-icon"><Smartphone size={18} /></div><div><strong>卡片式小组件</strong><span>手机端把账户卡片改成更紧凑的桌面小组件样式，一屏看到更多余额</span></div></div>
              <Toggle checked={s.mobileWidgetCards !== false} onChange={(v) => patch({ mobileWidgetCards: v })} label="手机卡片式小组件" />
            </div>
            {!canUseMobileWidget() && (
              <p className="data-note"><Info size={13} /> 当前环境未检测到 Android 主屏幕小组件。安装余量 Android 版后，可在这里一键添加到桌面，或在桌面长按选择「小组件 → 余量」。</p>
            )}
            {canUseMobileWidget() && (
              <p className="data-note"><Info size={13} /> 小组件会在每次刷新余额后自动更新；如果桌面没有立即变化，下拉刷新或重新打开应用一次即可。</p>
            )}
          </section>

          <section className="card settings-card enter" id="set-plugins">
            <SectionHead title="插件" desc="由社区编写的卡片背景、平台状态源与自定义服务商" action={<div className="set-inline"><button className="btn btn-ghost btn-sm" onClick={() => openExternal("https://github.com/ChenyangLT/tokenlens/blob/main/docs/PLUGINS.md")}><ExternalLink size={13} /> 开发文档</button>{isDesktop() && <button className="btn btn-ghost btn-sm" disabled={pluginBusy === "reload"} onClick={() => void reloadPlugins()}><RefreshCw size={13} className={pluginBusy === "reload" ? "spin" : ""} /> 重新加载</button>}</div>} />
            {isDesktop() ? (
              <>
                <div className="install-bar">
                  <button className="btn btn-primary btn-sm" disabled={pluginBusy === "install"} onClick={() => void installPlugin()}><FolderOpen size={14} /> {pluginBusy === "install" ? "安装中…" : "从文件夹安装插件"}</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => void window.tokenlensDesktop?.invoke("openPluginsFolder")}><PackageOpen size={14} /> 打开插件目录</button>
                </div>
                {(data?.plugins ?? []).length === 0 ? (
                  <div className="plugin-empty"><Puzzle size={22} /><div><strong>还没有安装插件</strong><span>下载插件文件夹后点击「从文件夹安装」，或把文件夹放到插件目录再点「重新加载」。</span></div></div>
                ) : (
                  <div className="plugin-list">
                    {(data?.plugins ?? []).map((p) => (
                      <div key={p.id} className={`plugin-item ${p.enabled ? "is-on" : "is-off"} ${p.error ? "has-error" : ""}`}>
                        <div className="pi-main">
                          <div className="pi-title"><strong>{p.name}</strong><span className="pi-ver">v{p.version}</span>{p.error ? <Tag tone="orange">加载失败</Tag> : p.enabled ? <Tag tone="green">已启用</Tag> : <Tag tone="neutral">已停用</Tag>}</div>
                          <p>{p.description || "未提供描述"}</p>
                          <div className="pi-meta">
                            {p.author && <span>作者 {p.author}</span>}
                            <span>{p.cardBackgrounds.length} 个背景</span>
                            <span>{p.statusSources.length} 个状态源</span>
                            <span>{p.providers.length} 个服务商</span>
                          </div>
                          {p.error && <div className="pi-error">{p.error}</div>}
                        </div>
                        <Toggle checked={p.enabled && !p.error} disabled={Boolean(p.error)} onChange={() => void togglePlugin(p)} label={`启用插件 ${p.name}`} />
                      </div>
                    ))}
                  </div>
                )}
                <p className="data-note"><Info size={13} /> 插件在本机运行，可以读取你传入的数据与网络；请只安装你信任的插件。开发文档与示例见仓库 <code>docs/PLUGINS.md</code>。</p>
              </>
            ) : (
              <div className="plugin-empty"><Puzzle size={22} /><div><strong>桌面端支持插件</strong><span>插件由 JavaScript 编写，需要在桌面端加载。你可以在 GitHub 查看开发文档，为社区贡献卡片背景、状态源或新的 AI 服务商。</span></div></div>
            )}
          </section>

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
            <span>版本 {isDesktop() ? window.tokenlensDesktop?.versions?.app ?? "0.3.3" : "0.3.3-pwa"} · 支持 {PROVIDERS.length} 家服务商</span>
              </div>
              <Tag tone="green">桌面 + 手机</Tag>
            </div>
            <ul className="about-links">
              <li><button onClick={() => openExternal("https://github.com/ChenyangLT/tokenlens")}><Info size={15} /> 使用说明与常见问题 <ExternalLink size={13} /></button></li>
              <li><button onClick={() => openExternal("https://github.com/ChenyangLT/tokenlens/blob/main/docs/PLUGINS.md")}><Puzzle size={15} /> 插件开发文档 <ExternalLink size={13} /></button></li>
              <li><button onClick={() => openExternal("https://github.com/ChenyangLT/tokenlens/releases")}><ArrowUpCircle size={15} /> 检查 GitHub 发布页 <ExternalLink size={13} /></button></li>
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

const CARD_BG_PRESETS: { id: string; name: string; config: CardBackgroundConfig }[] = [
  { id: "paper", name: "暖纸张", config: { kind: "gradient", from: "#F7F4EC", via: "#EFEAD9", to: "#E3DDC8", angle: 135 } },
  { id: "sand-sun", name: "流沙 · 暖阳", config: { kind: "sand", from: "#FBF0D6", via: "#F3D08A", to: "#E5A24B", colors: ["#FFF3D0", "#F6C667", "#E9973F"], angle: 120, speed: 18, grain: 0.7, text: "dark" } },
  { id: "sand-dusk", name: "流沙 · 暮色", config: { kind: "sand", from: "#2A1B12", via: "#6B3A21", to: "#C77A3A", colors: ["#F4C27A", "#B85E2A", "#2D1A12"], angle: 160, speed: 24, grain: 0.65, text: "light" } },
  { id: "aurora", name: "极光", config: { kind: "animated", colors: ["#C7F24E", "#5AD1C8", "#7A6CF0", "#F2B24E"], angle: 110, speed: 16, text: "dark" } },
  { id: "deepsea", name: "深海", config: { kind: "animated", colors: ["#0B2545", "#134074", "#1E6091", "#5FA8D3"], angle: 145, speed: 22, text: "light" } },
  { id: "midnight", name: "午夜", config: { kind: "gradient", from: "#14161C", via: "#1F2330", to: "#3A2E4F", angle: 150, text: "light" } },
  { id: "ink", name: "墨黑", config: { kind: "solid", from: "#17160F", text: "light" } },
  { id: "lime", name: "荧光绿", config: { kind: "solid", from: "#C7F24E", text: "dark" } },
];

const INNER_BG_PRESETS: { id: string; name: string; config: CardBackgroundConfig }[] = [
  { id: "glass-white", name: "毛玻璃 · 白", config: { kind: "blur", from: "#FFFFFF", opacity: 0.32, text: "auto" } },
  { id: "glass-ink", name: "毛玻璃 · 墨", config: { kind: "blur", from: "#0E1116", opacity: 0.55, text: "light" } },
  { id: "glass-lime", name: "毛玻璃 · 青柠", config: { kind: "blur", from: "#C7F24E", opacity: 0.24, text: "auto" } },
];

function BackgroundEditor({ settings, plugins, onChange, mode = "app", providersInUse = [] }: {
  settings: Settings;
  plugins: PluginSummary[];
  onChange: (patch: Partial<Settings>) => void;
  mode?: "app" | "inner";
  providersInUse?: string[];
}) {
  const isInner = mode === "inner";
  const [scope, setScope] = useState<string>("global");
  const activeScope = isInner && scope !== "global" && providersInUse.includes(scope) ? scope : "global";
  const override = isInner && activeScope !== "global" ? settings.innerCardBackgrounds?.[activeScope] : undefined;
  const cfg = isInner
    ? (activeScope === "global" ? resolveInnerCardBackground(settings) : (override ?? resolveInnerCardBackground(settings)))
    : resolveCardBackground(settings);
  const [urlText, setUrlText] = useState(cfg.imageUrl ?? "");
  useEffect(() => { setUrlText(cfg.imageUrl ?? ""); }, [cfg.imageUrl]);
  const writeCfg = (next: CardBackgroundConfig) => {
    if (!isInner) { onChange({ cardBackground: next }); return; }
    if (activeScope === "global") { onChange({ innerCardBackground: next }); return; }
    onChange({ innerCardBackgrounds: { ...(settings.innerCardBackgrounds ?? {}), [activeScope]: next } });
  };
  const change = (next: Partial<CardBackgroundConfig>) => {
    const merged: CardBackgroundConfig = { ...cfg, ...next };
    // 从「跟随全局」开始自定义时，保留继承到的完整配置
    writeCfg(merged);
  };
  const reset = () => {
    if (!isInner) { onChange({ cardBackground: { kind: "default" } }); return; }
    if (activeScope === "global") { onChange({ innerCardBackground: { kind: "default" } }); return; }
    const next = { ...(settings.innerCardBackgrounds ?? {}) };
    delete next[activeScope];
    onChange({ innerCardBackgrounds: next });
  };
  const pluginPresets = plugins.filter((p) => p.enabled && !p.error).flatMap((p) => p.cardBackgrounds.map((b) => ({ ...b, pluginName: p.name })));
  const applyPreset = (preset: CardBackgroundConfig) => {
    const next: CardBackgroundConfig = { ...preset, colors: preset.colors ? [...preset.colors] : undefined };
    writeCfg(next);
  };
  const isDefault = cfg.kind === "default";
  const isInherited = isInner && activeScope !== "global" && !override;
  const kinds = CARD_BG_KINDS.filter((k) => isInner || k.value !== "blur");
  const presets = isInner ? [...INNER_BG_PRESETS, ...CARD_BG_PRESETS] : CARD_BG_PRESETS;
  const setColor = (index: number, value: string) => {
    const colors = [...(cfg.colors ?? [])];
    while (colors.length < 4) colors.push(["#F4F1EA", "#C7F24E", "#FF6B3D", "#17160F"][colors.length]);
    colors[index] = value;
    change({ colors });
  };
  return (
    <div className="bg-editor">
      {isInner && providersInUse.length > 0 && (
        <div className="bg-scope-row">
          <span className="bg-preset-label">作用范围</span>
          <Select
            value={activeScope}
            onChange={(v) => setScope(v)}
            options={[{ value: "global", label: "全局默认（全部内部卡片）" }, ...providersInUse.map((id) => ({ value: id, label: `仅 ${getProvider(id).name}` }))]}
          />
          {activeScope !== "global" && <span className="bg-scope-hint">{isInherited ? "当前跟随全局主题，任意修改后会保存为该服务商专属主题" : "已为该服务商设置专属主题"}</span>}
        </div>
      )}
      <div className="bg-preview-row">
        <CardBackgroundPreview config={cfg} />
        <div className="bg-preview-side">
          <p className="bg-preview-hint">{isInner ? "作用于首页总余额主卡、套餐额度卡片与账户页卡片；可选择颜色主题，或只加一层毛玻璃模糊背景，文字会自动适配明暗。" : "背景铺满整个软件底层，颜色会自动柔化变淡；各账户卡片保持干净的纸张底色，不再单独涂色，保证文字清晰。"}</p>
          <div className="bg-kind-pills">
            {kinds.map((k) => (
              <button key={k.value} type="button" className={`bg-kind-pill ${cfg.kind === k.value ? "is-active" : ""}`} onClick={() => change({ kind: k.value })}>{k.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-presets">
        <span className="bg-preset-label">预设</span>
        <div className="bg-preset-chips">
          {presets.map((p) => (
            <button key={p.id} type="button" className="bg-preset-chip" title={p.name} onClick={() => applyPreset(p.config)}>
              <span className="bg-preset-swatch" style={p.config.kind === "solid" ? { background: p.config.from } : p.config.kind === "blur" ? { background: `color-mix(in srgb, ${p.config.from ?? "#fff"} ${Math.round((p.config.opacity ?? 0.5) * 100)}%, transparent)` } : { background: `linear-gradient(135deg, ${(p.config.colors ?? [p.config.from, p.config.via, p.config.to]).filter(Boolean).join(", ")})` }} />
              {p.name}
            </button>
          ))}
          {pluginPresets.map((p) => (
            <button key={`${p.pluginName}:${p.id}`} type="button" className="bg-preset-chip is-plugin" title={`来自插件 ${p.pluginName}`} onClick={() => applyPreset(p.config)}>
              <span className="bg-preset-swatch" style={{ background: `linear-gradient(135deg, ${(p.config.colors ?? [p.config.from, p.config.via, p.config.to]).filter(Boolean).join(", ")})` }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {!isDefault && (
        <div className="bg-controls">
          {cfg.kind === "solid" && (
            <label className="bg-color-line"><span>纯色</span><input type="color" value={cfg.from ?? "#F4F1EA"} onChange={(e) => change({ from: e.target.value })} /></label>
          )}
          {cfg.kind === "blur" && (
            <>
              <label className="bg-color-line"><span>模糊底色</span><input type="color" value={cfg.from ?? "#FFFFFF"} onChange={(e) => change({ from: e.target.value })} /></label>
              <label className="bg-range-line"><span>底色浓度 <em>{Math.round((cfg.opacity ?? 0.5) * 100)}%</em></span><input type="range" min={0.05} max={0.9} step={0.05} value={cfg.opacity ?? 0.5} onChange={(e) => change({ opacity: Number(e.target.value) })} className="range" /></label>
            </>
          )}
          {(cfg.kind === "gradient" || cfg.kind === "animated" || cfg.kind === "sand") && (
            <>
              {cfg.kind === "sand" ? (
                <div className="bg-color-line">
                  <span>流沙配色</span>
                  <div className="bg-colors">
                    {[0, 1, 2, 3].map((i) => (
                      <input key={i} type="color" value={(cfg.colors ?? [cfg.from ?? "#FBF0D6", cfg.via ?? "#F3D08A", cfg.to ?? "#E5A24B", "#FFF3D0"])[i] ?? "#F4F1EA"} onChange={(e) => setColor(i, e.target.value)} aria-label={`颜色 ${i + 1}`} />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-color-line">
                  <span>{cfg.kind === "animated" ? "渐变色组" : "起止颜色"}</span>
                  <div className="bg-colors">
                    {cfg.kind === "animated" ? [0, 1, 2, 3].map((i) => (
                      <input key={i} type="color" value={(cfg.colors ?? [cfg.from ?? "#F4F1EA", cfg.via ?? "#C7F24E", cfg.to ?? "#FF6B3D", "#7A6CF0"])[i] ?? "#F4F1EA"} onChange={(e) => setColor(i, e.target.value)} aria-label={`颜色 ${i + 1}`} />
                    )) : (
                      <>
                        <input type="color" value={cfg.from ?? "#F4F1EA"} onChange={(e) => change({ from: e.target.value })} aria-label="开始颜色" />
                        <input type="color" value={cfg.via ?? "#EFEAD9"} onChange={(e) => change({ via: e.target.value })} aria-label="中间颜色" />
                        <input type="color" value={cfg.to ?? "#E3DDC8"} onChange={(e) => change({ to: e.target.value })} aria-label="结束颜色" />
                      </>
                    )}
                  </div>
                </div>
              )}
              <label className="bg-range-line"><span>渐变角度 <em>{cfg.angle ?? 135}°</em></span><input type="range" min={0} max={360} step={1} value={cfg.angle ?? 135} onChange={(e) => change({ angle: Number(e.target.value) })} className="range" /></label>
              {cfg.kind !== "gradient" && (
                <label className="bg-range-line"><span>流动速度 <em>{(cfg.speed ?? 18) >= 60 ? "静止" : `${cfg.speed ?? 18}s`}</em></span><input type="range" min={2} max={60} step={1} value={cfg.speed ?? 18} onChange={(e) => change({ speed: Number(e.target.value) })} className="range" /></label>
              )}
              {cfg.kind === "sand" && (
                <label className="bg-range-line"><span>流沙颗粒 <em>{Math.round((cfg.grain ?? 0.7) * 100)}%</em></span><input type="range" min={0} max={1} step={0.05} value={cfg.grain ?? 0.7} onChange={(e) => change({ grain: Number(e.target.value) })} className="range" /></label>
              )}
            </>
          )}
          {cfg.kind === "image" && (
            <>
              <Field label="图片地址"><input className="input" placeholder="https://… 或本机图片 URL" value={urlText} onChange={(e) => setUrlText(e.target.value)} onBlur={() => change({ imageUrl: urlText.trim() || undefined })} /></Field>
              <label className="bg-range-line"><span>图片透明度 <em>{Math.round((cfg.opacity ?? 0.8) * 100)}%</em></span><input type="range" min={0} max={1} step={0.05} value={cfg.opacity ?? 0.8} onChange={(e) => change({ opacity: Number(e.target.value) })} className="range" /></label>
            </>
          )}
        </div>
      )}
      <div className="bg-editor-foot">
        <span>{isInner
          ? (activeScope === "global"
            ? (isDefault ? "当前使用默认卡片样式" : "已应用到全部内部卡片")
            : (isInherited ? "当前服务商跟随全局主题" : "当前服务商使用独立卡片主题"))
          : (isDefault ? "当前使用默认纸张背景" : "已应用到整个软件背景，卡片不单独着色")}</span>
        <button type="button" className="btn btn-ghost btn-sm" disabled={isInner && activeScope !== "global" ? !override : isDefault} onClick={reset}><RotateCcw size={13} /> {isInner && activeScope !== "global" ? "跟随全局默认" : "恢复默认"}</button>
      </div>
    </div>
  );
}

type ShowOffDraft = {
  balanceAmount: string; planName: string; tokenPlanPct: string;
  tokenPlanRemainingCredits: string; tokenPlanTotalCredits: string; quotaRemainingPct: string;
};

function draftFromSettings(settings: Settings): Record<string, ShowOffDraft> {
  const out: Record<string, ShowOffDraft> = {};
  for (const [id, o] of Object.entries(settings.showOff?.accounts ?? {})) {
    out[id] = {
      balanceAmount: o.balanceAmount !== undefined ? String(o.balanceAmount) : "",
      planName: o.planName ?? "",
      tokenPlanPct: o.tokenPlanPct !== undefined ? String(o.tokenPlanPct) : "",
      tokenPlanRemainingCredits: o.tokenPlanRemainingCredits !== undefined ? String(o.tokenPlanRemainingCredits) : "",
      tokenPlanTotalCredits: o.tokenPlanTotalCredits !== undefined ? String(o.tokenPlanTotalCredits) : "",
      quotaRemainingPct: o.quotaRemainingPct !== undefined ? String(o.quotaRemainingPct) : "",
    };
  }
  return out;
}

const EMPTY_DRAFT: ShowOffDraft = { balanceAmount: "", planName: "", tokenPlanPct: "", tokenPlanRemainingCredits: "", tokenPlanTotalCredits: "", quotaRemainingPct: "" };

function ShowOffEditor({ settings, connections }: { settings: Settings; connections: ConnectionView[] }) {
  const { saveSettings, toast } = useApp();
  const [draft, setDraft] = useState<Record<string, ShowOffDraft>>(() => draftFromSettings(settings));
  useEffect(() => { setDraft(draftFromSettings(settings)); }, [settings.showOff]);
  const get = (id: string) => draft[id] ?? EMPTY_DRAFT;
  const setField = (id: string, key: keyof ShowOffDraft, value: string) => {
    setDraft((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_DRAFT), [key]: value } }));
  };
  const num = (v: string): number | undefined => {
    const t = v.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) ? n : undefined;
  };
  const save = async () => {
    const accounts: NonNullable<Settings["showOff"]>["accounts"] = {};
    for (const [id, d] of Object.entries(draft)) {
      const item: (typeof accounts)[string] = {};
      const bal = num(d.balanceAmount);
      if (bal !== undefined) item.balanceAmount = bal;
      if (d.planName.trim()) item.planName = d.planName.trim();
      const tpPct = num(d.tokenPlanPct);
      if (tpPct !== undefined) item.tokenPlanPct = Math.min(100, Math.max(0, tpPct));
      const rem = num(d.tokenPlanRemainingCredits);
      if (rem !== undefined) item.tokenPlanRemainingCredits = Math.max(0, rem);
      const total = num(d.tokenPlanTotalCredits);
      if (total !== undefined) item.tokenPlanTotalCredits = Math.max(0, total);
      const qPct = num(d.quotaRemainingPct);
      if (qPct !== undefined) item.quotaRemainingPct = Math.min(100, Math.max(0, qPct));
      if (Object.keys(item).length) accounts[id] = item;
    }
    await saveSettings({ showOff: { accounts } });
    toast("装B模式自定义数值已保存", "success");
  };
  const clearAll = async () => {
    setDraft({});
    await saveSettings({ showOff: { accounts: {} } });
    toast("已清空全部自定义数值", "success");
  };
  if (connections.length === 0) return <p className="showoff-empty">还没有连接账户。先添加一个账户，再回来设置它的展示数值。</p>;
  return (
    <div className="showoff-editor">
      <p className="showoff-hint">只改变本机界面、桌面浮窗与手机小组件里显示的数值，不会改动真实账户、同步结果与历史记录；留空表示使用真实数值。填写 Token Plan 剩余百分比后，该账户会显示为 Token Plan 卡片。</p>
      <div className="showoff-list">
        {connections.map((c) => {
          const d = get(c.id);
          const p = getProvider(c.providerId);
          return (
            <div key={c.id} className="showoff-row">
              <div className="showoff-row-head">
                <ProviderMark providerId={c.providerId} size={26} rounded={8} />
                <strong>{c.label}</strong>
                <span>{p.name}</span>
                <button type="button" className="link-btn" onClick={() => setDraft((prev) => ({ ...prev, [c.id]: { ...EMPTY_DRAFT } }))}>清除该账户</button>
              </div>
              <div className="showoff-grid">
                <Field label="显示余额"><input className="input" inputMode="decimal" placeholder="真实余额" value={d.balanceAmount} onChange={(e) => setField(c.id, "balanceAmount", e.target.value)} /></Field>
                <Field label="套餐 / Token Plan 名称"><input className="input" placeholder="例如 个人版 · Lite" value={d.planName} onChange={(e) => setField(c.id, "planName", e.target.value)} /></Field>
                <Field label="Token Plan 剩余 %"><input className="input" inputMode="decimal" placeholder="0 - 100" value={d.tokenPlanPct} onChange={(e) => setField(c.id, "tokenPlanPct", e.target.value)} /></Field>
                <Field label="Token Plan 剩余 Credits"><input className="input" inputMode="decimal" placeholder="例如 18891" value={d.tokenPlanRemainingCredits} onChange={(e) => setField(c.id, "tokenPlanRemainingCredits", e.target.value)} /></Field>
                <Field label="Token Plan 总 Credits"><input className="input" inputMode="decimal" placeholder="例如 20000" value={d.tokenPlanTotalCredits} onChange={(e) => setField(c.id, "tokenPlanTotalCredits", e.target.value)} /></Field>
                <Field label="额度窗口剩余 %"><input className="input" inputMode="decimal" placeholder="0 - 100" value={d.quotaRemainingPct} onChange={(e) => setField(c.id, "quotaRemainingPct", e.target.value)} /></Field>
              </div>
            </div>
          );
        })}
      </div>
      <div className="showoff-foot">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void clearAll()}><RotateCcw size={13} /> 清空全部自定义</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()}><Save size={13} /> 保存自定义数值</button>
      </div>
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
