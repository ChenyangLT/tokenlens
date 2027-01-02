import React, { useState } from "react";
import { ArrowRight, Check, ChevronRight, Gauge, LineChart, LockKeyhole, MonitorSmartphone, Plus, RefreshCw, ScanSearch, ShieldCheck, Smartphone, Sparkles, Wallet, Zap } from "lucide-react";
import { useApp } from "../store";
import { ProviderMark } from "./ui";

const FEATURES = [
  { icon: <Wallet size={19} />, title: "API 余额汇总", body: "汇总 DeepSeek、Kimi、OpenRouter、xAI 等 20+ 家 API 余额，并按汇率折算人民币。" },
  { icon: <Gauge size={19} />, title: "套餐额度监控", body: "跟踪 Kimi Code、GLM Coding Plan、Claude Code、Codex、Copilot 的 5 小时与每周窗口。" },
  { icon: <LineChart size={19} />, title: "花费趋势与预算", body: "同步时记录每日花费，显示日花费、月支出、订阅账单与预算使用进度。" },
  { icon: <LockKeyhole size={19} />, title: "密钥只在本机", body: "无账号体系，数据不上传；桌面端可读取本机已有的 Claude Code 与 Codex 登录。" },
];

export default function Onboarding() {
  const { data, saveSettings, importDemo, demoBusy, openAdd, setAddOpen } = useApp();
  const [leaving, setLeaving] = useState(false);
  if (!data || data.settings.onboarded) return null;

  const finish = async (fn?: () => void) => {
    setLeaving(true);
    try {
      await saveSettings({ onboarded: true });
      fn?.();
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div className={`onboarding ${leaving ? "leaving" : ""}`}>
      <div className="ob-top">
        <div className="ob-brand">
          <span className="brand-mark"><span /></span>
          <div><strong>余量</strong><small>TokenLens</small></div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => void finish()} disabled={leaving}>跳过，直接进入 <ChevronRight size={14} /></button>
      </div>
      <div className="ob-hero">
        <div className="ob-deco ob-deco-a" /><div className="ob-deco ob-deco-b" />
        <div className="ob-hero-text">
          <span className="ob-eyebrow"><Sparkles size={14} /> 本地 AI 余额与额度面板</span>
          <h1>AI 余额与套餐额度，<br /><em>集中显示。</em></h1>
          <p>汇总 API 余额、Coding Plan 额度、Token Plan 与订阅账单，数据保存在本机。</p>
          <div className="ob-cta">
            <button className="btn btn-primary btn-lg" onClick={() => void finish(() => openAdd())} disabled={leaving}>
              <Plus size={18} /> 连接第一个账户
            </button>
            <button className="btn btn-ink-ghost btn-lg" onClick={() => void finish(() => void importDemo())} disabled={leaving || demoBusy}>
              {demoBusy ? <RefreshCw size={17} className="spin" /> : <Sparkles size={17} />} 先看演示数据
            </button>
          </div>
          <p className="ob-trust"><ShieldCheck size={14} /> 密钥只保存在这台设备上 · 无需注册账号 · 不经过任何服务器</p>
        </div>
        <div className="ob-visual" aria-hidden="true">
          <div className="ob-card ob-card-main">
            <div className="obc-label"><span className="live-dot" /> 全部 AI 余额合计</div>
            <div className="obc-amount">¥ 1,286.40</div>
            <div className="obc-sub">≈ $178.67 · 9 个账户在线</div>
            <div className="obc-bars">
              <span style={{ width: "38%", background: "#4D6BFE" }} /><span style={{ width: "26%", background: "#6C5CE7" }} /><span style={{ width: "18%", background: "#6366F1" }} /><span style={{ width: "12%", background: "#10A37F" }} /><span style={{ width: "6%", background: "#FF6B3D" }} />
            </div>
            <div className="obc-metrics">
              <div><small>本月支出</small><strong>¥ 412.60</strong></div>
              <div><small>订阅月费</small><strong>¥ 298.00</strong></div>
              <div><small>健康分</small><strong>86</strong></div>
            </div>
          </div>
          <div className="ob-card ob-card-quota">
            <div className="obq-head"><ProviderMark providerId="kimi-code" size={30} rounded={9} /><strong>Kimi Code</strong><span>5 小时窗口</span></div>
            <div className="obq-bar"><span style={{ width: "38%" }} /></div>
            <div className="obq-foot"><em>剩余 62%</em><span>2 小时 14 分后重置</span></div>
          </div>
          <div className="ob-card ob-card-chip">
            <div className="oc-inner"><ProviderMark providerId="deepseek" size={24} rounded={7} /><span>DeepSeek</span><strong>¥ 128.40</strong><Check size={14} /></div>
            <div className="oc-inner"><ProviderMark providerId="openrouter" size={24} rounded={7} /><span>OpenRouter</span><strong>$ 21.06</strong><Check size={14} /></div>
          </div>
        </div>
      </div>

      <div className="ob-features">
        {FEATURES.map((f, i) => (
          <div key={i} className="ob-feature" style={{ animationDelay: `${120 + i * 70}ms` }}>
            <div className="obf-icon">{f.icon}</div>
            <strong>{f.title}</strong>
            <p>{f.body}</p>
          </div>
        ))}
      </div>

      <div className="ob-platforms">
        <span>支持自动读取余额与额度</span>
        <div className="ob-platform-marks">
          {["deepseek", "moonshot", "kimi-code", "siliconflow", "openrouter", "zhipu", "openai-api", "anthropic-api", "xai", "copilot", "codex", "claude-code"].map((id) => (
            <ProviderMark key={id} providerId={id} size={34} rounded={10} />
          ))}
          <span className="ob-more">+ 更多</span>
        </div>
        <div className="ob-platform-extra">
          <span><MonitorSmartphone size={14} /> 桌面浮窗常驻</span>
          <span><Smartphone size={14} /> 手机 App 随身查</span>
          <span><Zap size={14} /> 后台自动同步</span>
        </div>
      </div>
    </div>
  );
}
