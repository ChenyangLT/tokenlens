import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Gauge,
  Github,
  HeartPulse,
  Laptop,
  Layers,
  LineChart,
  Lock,
  Monitor,
  Palette,
  PanelTop,
  Pin,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  asset,
  DOCS_GITHUB_URL,
  docsHref,
  DOWNLOAD,
  EXAMPLES_URL,
  Footer,
  Header,
  RELEASE_URL,
  RELEASES_URL,
  REPO_URL,
  VERSION,
} from "./shared";

const providers = [
  { name: "DeepSeek", color: "#4D6BFE" },
  { name: "通义千问", color: "#615CED" },
  { name: "Kimi", color: "#17160F" },
  { name: "智谱 GLM", color: "#3859FF" },
  { name: "MiniMax", color: "#FF5A3C" },
  { name: "硅基流动", color: "#7C3AED" },
  { name: "OpenRouter", color: "#6B7280" },
  { name: "Claude Code", color: "#D97757" },
  { name: "Codex", color: "#10A37F" },
  { name: "GitHub Copilot", color: "#24292F" },
  { name: "Cursor", color: "#111111" },
  { name: "百度千帆", color: "#2B6BFF" },
  { name: "阿里云", color: "#FF6A00" },
  { name: "小米 MiMo", color: "#FF6900" },
  { name: "Ollama Cloud", color: "#3B3B3B" },
  { name: "Factory", color: "#F59E0B" },
  { name: "Cline", color: "#4F46E5" },
  { name: "CommandCode", color: "#0EA5E9" },
  { name: "TokenRhythm", color: "#14B8A6" },
  { name: "OpenKodo", color: "#EC4899" },
  { name: "自定义订阅", color: "#17160F" },
];

const spendBars = [18, 26, 22, 34, 29, 42, 36, 52, 44, 61, 48, 73, 58, 88];

const PLUGIN_CODE_HTML = [
  '<span class="c-com">// 注册一个流沙背景预设</span>',
  '<span class="c-key">export function</span> <span class="c-fn">activate</span>(ctx) {',
  '  ctx.<span class="c-fn">registerCardBackground</span>({',
  '    id: <span class="c-str">"sunset-sand"</span>,',
  '    name: <span class="c-str">"流沙日落"</span>,',
  '    description: <span class="c-str">"暖橙流沙，带细颗粒"</span>,',
  '    config: {',
  '      kind: <span class="c-str">"sand"</span>,',
  '      colors: [<span class="c-str">"#F4C7A1"</span>, <span class="c-str">"#E98A5B"</span>, <span class="c-str">"#8C4A3C"</span>],',
  '      speed: <span class="c-num">14</span>,',
  '      grain: <span class="c-num">0.45</span>,',
  '    },',
  '  });',
  '}',
].join("\n");

const MINI_CODE_HTML = [
  '<span class="c-key">export function</span> <span class="c-fn">activate</span>(ctx) {',
  '  ctx.<span class="c-fn">registerCardBackground</span>({',
  '    id: <span class="c-str">"sunset-sand"</span>,',
  '    name: <span class="c-str">"流沙日落"</span>,',
  '    config: {',
  '      kind: <span class="c-str">"sand"</span>,',
  '      speed: <span class="c-num">14</span>, grain: <span class="c-num">0.45</span>,',
  '    },',
  '  });',
  '}',
].join("\n");

function SectionHead({
  eyebrow,
  title,
  desc,
  center,
}: {
  eyebrow: string;
  title: string;
  desc?: string;
  center?: boolean;
}) {
  return (
    <div className={"section-head" + (center ? " is-center" : "")}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {desc ? <p>{desc}</p> : null}
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hv-grid" />
      <div className="hv-orb hv-orb-a" />
      <div className="hv-orb hv-orb-b" />
      <div className="hv-ring hv-ring-a" />
      <div className="hv-ring hv-ring-b" />

      <div className="float-chip fc-pos">
        <Pin size={13} /> 已置顶 · 主屏 · 坐标已记忆
      </div>
      <div className="float-chip fc-taskbar">
        <PanelTop size={13} /> 任务栏右侧展开
      </div>

      <div className="float-widget">
        <div className="fw-head">
          <div className="fw-brand">
            <img src={asset("favicon.svg")} alt="" width={26} height={26} />
            <strong>余量</strong>
            <span className="fw-ver">v{VERSION}</span>
          </div>
          <div className="fw-head-right">
            <span className="fw-live">
              <i /> LIVE
            </span>
            <span className="fw-icon-btn">
              <RefreshCw size={12} />
            </span>
            <span className="fw-icon-btn">
              <Pin size={12} />
            </span>
          </div>
        </div>

        <div className="fw-hero">
          <span className="fw-label">全部账户余额</span>
          <div className="fw-total">
            <small>¥</small>194.85
          </div>
          <div className="fw-meta">
            <span className="fw-chip fw-chip-lime">健康分 96</span>
            <span className="fw-meta-text">10 个账户在线 · 0 个异常</span>
          </div>
        </div>

        <div className="fw-plan">
          <div className="fw-plan-head">
            <span className="fw-plan-name">千问 Token Plan</span>
            <span className="fw-plan-tag">个人版 · Lite</span>
            <strong className="fw-plan-pct">94.5%</strong>
          </div>
          <div className="fw-plan-num">
            18,891.47 <small>/ 20,000 剩余</small>
          </div>
          <div className="fw-bar">
            <i style={{ width: "94.5%" }} />
          </div>
          <div className="fw-plan-foot">
            <span>状态 正常</span>
            <span>剩余 28 天</span>
            <span>2027-01-30 到期</span>
          </div>
        </div>

        <div className="fw-rows">
          <div className="fw-row">
            <span className="fw-provider-dot" style={{ background: "#4D6BFE" }} />
            <div className="fw-row-main">
              <b>DeepSeek</b>
              <small>余额 · 官网同步</small>
            </div>
            <span className="fw-peak-tag">谷时</span>
            <span className="fw-row-val">¥ 24.93</span>
          </div>
          <div className="fw-row">
            <span className="fw-provider-dot" style={{ background: "#17160F" }} />
            <div className="fw-row-main">
              <b>Kimi Code</b>
              <small>5 小时窗口</small>
            </div>
            <div className="fw-mini-track">
              <i style={{ width: "72%" }} />
            </div>
            <span className="fw-row-val">72%</span>
          </div>
        </div>

        <div className="fw-status">
          <span>
            <i className="ok" /> DeepSeek 正常
          </span>
          <span>
            <i className="ok" /> OpenAI 正常
          </span>
          <span>
            <i className="ok" /> GitHub 正常
          </span>
        </div>
      </div>

      <div className="hero-float-badge hfb-1">
        <span className="hfb-icon">
          <Palette size={15} />
        </span>
        <div>
          <b>流沙 · 暖阳</b>
          <small>卡片背景可自定义</small>
        </div>
      </div>
      <div className="hero-float-badge hfb-2">
        <span className="hfb-icon hfb-icon-dark">
          <Puzzle size={15} />
        </span>
        <div>
          <b>插件已启用</b>
          <small>3 个社区扩展</small>
        </div>
      </div>
    </div>
  );
}

function Home() {
  return (
    <div className="site">
      <Header active="home" />
      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <a className="hero-pill" href={RELEASE_URL} target="_blank" rel="noreferrer">
                <span className="pill-dot" /> v{VERSION} 现已发布
                <ArrowUpRight size={13} />
              </a>
              <h1>
                把每一个 AI 余额，
                <br />
                放进<span className="hl">同一块屏幕</span>。
              </h1>
              <p className="hero-desc">
                DeepSeek、千问、Kimi、智谱、Claude Code、Codex……
                <strong>21+ 家 AI 平台</strong>的余额、Token Plan、订阅与官网花费节奏，
                收进一块安静好看的小面板。不用注册，不上传云端。
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href="#download">
                  <Download size={17} /> 下载 Windows 版
                </a>
                <a className="btn btn-ghost" href="#download">
                  <Smartphone size={17} /> Android APK
                </a>
                <a className="btn btn-text" href={docsHref()}>
                  <BookOpen size={16} /> 插件文档 <ArrowRight size={15} />
                </a>
              </div>
              <div className="hero-facts">
                <span>
                  <Check size={14} /> Windows 10 / 11 x64
                </span>
                <span>
                  <Check size={14} /> Android 6.0+
                </span>
                <span>
                  <Check size={14} /> 本地存储
                </span>
                <span>
                  <Check size={14} /> MIT 开源
                </span>
              </div>
            </div>

            <HeroVisual />
          </div>
        </section>

        <section className="providers" aria-label="支持的服务商">
          <div className="container providers-head">
            <span>已接入并持续适配</span>
            <strong>21+ 家主流 AI 平台</strong>
            <em>API 余额 · Token 套餐 · 订阅 · 官网用量</em>
          </div>
          <div className="marquee">
            <div className="marquee-track">
              {[0, 1].map((copy) => (
                <div className="marquee-group" key={copy} aria-hidden={copy === 1 ? "true" : undefined}>
                  {providers.map((p) => (
                    <span className="provider-chip" key={p.name + copy}>
                      <i style={{ background: p.color }} />
                      {p.name}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section features" id="features">
          <div className="container">
            <SectionHead
              eyebrow="FEATURES"
              title="不是又一个账单表格，是一块会呼吸的仪表盘。"
              desc="从余额到套餐，从花费节奏到平台状态，所有需要瞥一眼的信息都在正确的位置。"
            />

            <div className="bento">
              <article className="bento-card bento-wide bento-widget">
                <div className="bento-copy">
                  <span className="bento-tag">
                    <Pin size={13} /> 桌面浮窗
                  </span>
                  <h3>
                    想放哪就放哪，
                    <br />
                    想什么时候看就什么时候看。
                  </h3>
                  <p>
                    开机自启动只打开浮窗；记住主屏 / 副屏与坐标，一键还原。可以悬浮置顶，也可以紧贴任务栏右侧展开。
                  </p>
                  <ul className="check-list">
                    <li>
                      <CheckCircle2 size={15} /> 悬浮 / 任务栏展开两种显示方式
                    </li>
                    <li>
                      <CheckCircle2 size={15} /> 4 套主题、5 种强调色、圆角与字号可调
                    </li>
                  </ul>
                </div>
                <div className="widget-mock-area">
                  <div className="mode-card is-active">
                    <div className="mode-top">
                      <Monitor size={15} />
                      <span>悬浮模式</span>
                      <i className="radio-dot" />
                    </div>
                    <div className="mode-mini">
                      <small>全部账户余额</small>
                      <b>¥ 194.85</b>
                      <div className="mode-bar">
                        <i />
                      </div>
                    </div>
                  </div>
                  <div className="mode-card">
                    <div className="mode-top">
                      <PanelTop size={15} />
                      <span>任务栏右侧</span>
                      <i className="radio-dot" />
                    </div>
                    <div className="taskbar-mock">
                      <span />
                      <span />
                      <span />
                      <div className="tb-chip">
                        <img src={asset("favicon.svg")} alt="" />
                        <em>¥194.85</em>
                      </div>
                    </div>
                  </div>
                  <div className="theme-mock-row">
                    <span>主题</span>
                    <i className="swatch sw-paper" />
                    <i className="swatch sw-ink" />
                    <i className="swatch sw-glass" />
                    <i className="swatch sw-brand" />
                    <span className="accent-swatch ac-lime" />
                    <span className="accent-swatch ac-orange" />
                    <span className="accent-swatch ac-blue" />
                  </div>
                </div>
              </article>

              <article className="bento-card bento-tokenplan">
                <span className="bento-tag">
                  <Wallet size={13} /> Token Plan
                </span>
                <h3>套餐余量，不必再翻三层后台。</h3>
                <p>千问、Kimi Code、GLM、MiniMax…… 额度、重置时间与到期日直接躺在默认卡片上。</p>
                <div className="mock-plan-card">
                  <div className="mock-plan-head">
                    <span>千问 Token Plan · Lite</span>
                    <b>94.5%</b>
                  </div>
                  <div className="mock-plan-bar">
                    <i />
                  </div>
                  <div className="mock-plan-num">
                    <strong>18,891.47</strong>
                    <span>/ 20,000 剩余</span>
                  </div>
                  <div className="mock-plan-meta">
                    <span>状态 正常</span>
                    <span>剩余 28 天</span>
                  </div>
                </div>
              </article>

              <article className="bento-card bento-spend">
                <span className="bento-tag">
                  <LineChart size={13} /> 花费节奏
                </span>
                <h3>官网级用量，一天一天看得见。</h3>
                <p>接入 DeepSeek 开放平台官网数据，今日、本月与近 30 天逐日花费真实呈现。</p>
                <div className="mock-spend">
                  <div className="mock-spend-head">
                    <div>
                      <small>近 14 天花费</small>
                      <b>¥ 42.68</b>
                    </div>
                    <span>7天 / 14天 / 30天</span>
                  </div>
                  <div className="spend-bars">
                    {spendBars.map((h, i) => (
                      <i key={i} style={{ height: h + "%" }} className={i === spendBars.length - 1 ? "is-last" : ""} />
                    ))}
                  </div>
                </div>
              </article>

              <article className="bento-card bento-status">
                <span className="bento-tag">
                  <HeartPulse size={13} /> 平台状态
                </span>
                <h3>哪家在维护，哪家在宕机。</h3>
                <p>主流 AI 平台与开发工具状态聚合在顶部，出问题第一时间通知你。</p>
                <div className="mock-status-list">
                  <div>
                    <span className="ms-name">
                      <i className="ms-dot ok" /> DeepSeek
                    </span>
                    <em>运行正常</em>
                  </div>
                  <div>
                    <span className="ms-name">
                      <i className="ms-dot ok" /> OpenAI
                    </span>
                    <em>运行正常</em>
                  </div>
                  <div>
                    <span className="ms-name">
                      <i className="ms-dot warn" /> Anthropic
                    </span>
                    <em className="warn-text">部分降级</em>
                  </div>
                  <div>
                    <span className="ms-name">
                      <i className="ms-dot ok" /> GitHub
                    </span>
                    <em>运行正常</em>
                  </div>
                </div>
              </article>

              <article className="bento-card bento-bg">
                <span className="bento-tag">
                  <Palette size={13} /> 卡片背景
                </span>
                <h3>你的面板，长得像你。</h3>
                <p>纯色、普通渐变、动态渐变、流沙渐变、图片背景，还能按服务商单独覆盖。</p>
                <div className="bg-swatches">
                  <div className="bg-swatch bs-sand">
                    <span>流沙 · 暖阳</span>
                  </div>
                  <div className="bg-swatch bs-aurora">
                    <span>极光流</span>
                  </div>
                  <div className="bg-swatch bs-sunset">
                    <span>日落橙</span>
                  </div>
                  <div className="bg-swatch bs-paper">
                    <span>暖纸张</span>
                  </div>
                </div>
              </article>

              <article className="bento-card bento-wide bento-plugin">
                <div className="bento-copy">
                  <span className="bento-tag">
                    <Puzzle size={13} /> 插件系统
                  </span>
                  <h3>不会的功能，自己写一个插件。</h3>
                  <p>
                    标准 ESM JavaScript，改完重载即刻生效。三类扩展点：卡片背景、平台状态源、自定义 AI 服务商。
                  </p>
                  <div className="plugin-chips">
                    <span>
                      <Palette size={13} /> 卡片背景
                    </span>
                    <span>
                      <Activity size={13} /> 状态源
                    </span>
                    <span>
                      <Layers size={13} /> 服务商
                    </span>
                  </div>
                  <a className="btn btn-dark btn-sm" href={docsHref()}>
                    阅读插件开发文档 <ArrowRight size={15} />
                  </a>
                </div>
                <div className="mini-code" aria-hidden="true">
                  <div className="mini-code-head">
                    <span className="pc-dots">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>sunset-sand/main.js</span>
                  </div>
                  <pre>
                    <code dangerouslySetInnerHTML={{ __html: MINI_CODE_HTML }} />
                  </pre>
                </div>
              </article>

              <article className="bento-card bento-privacy">
                <span className="bento-tag">
                  <ShieldCheck size={13} /> 本地优先
                </span>
                <h3>密钥只留在你的设备里。</h3>
                <p>桌面端使用系统安全存储加密凭据，手机与电脑各自保存数据，互不串台。</p>
                <div className="privacy-badges">
                  <span>
                    <Lock size={14} /> 本地加密
                  </span>
                  <span>
                    <ShieldCheck size={14} /> 无需账号
                  </span>
                  <span>
                    <Github size={14} /> MIT 开源
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section platforms" id="platforms">
          <div className="container">
            <SectionHead
              eyebrow="DESKTOP & MOBILE"
              title="双端原生，各有分寸。"
              desc="桌面端负责常驻与效率，手机端负责随时查看；同一套设计语言，不同的交互取舍。"
            />

            <div className="platform-grid">
              <article className="platform-card platform-desktop">
                <div className="platform-copy">
                  <span className="bento-tag">
                    <Monitor size={13} /> Windows 桌面端
                  </span>
                  <h3>安静地待在桌面一角。</h3>
                  <p>托盘常驻、全局快捷键、开机只启动浮窗。主窗口按需打开，关闭后回到托盘继续刷新。</p>
                  <ul className="platform-list">
                    <li>
                      <Pin size={15} />
                      <div>
                        <b>位置记忆与一键还原</b>
                        <span>多显示器下也能回到上次的位置。</span>
                      </div>
                    </li>
                    <li>
                      <PanelTop size={15} />
                      <div>
                        <b>任务栏右侧展开</b>
                        <span>紧贴托盘区域的轻量视图，不遮挡工作区。</span>
                      </div>
                    </li>
                    <li>
                      <Bell size={15} />
                      <div>
                        <b>统一品牌通知</b>
                        <span>低余额、额度重置与平台异常及时提醒。</span>
                      </div>
                    </li>
                    <li>
                      <RefreshCw size={15} />
                      <div>
                        <b>自动更新检测</b>
                        <span>按间隔检查 GitHub Releases，新版本顶部提示。</span>
                      </div>
                    </li>
                  </ul>
                </div>
                <div className="desktop-visual" aria-hidden="true">
                  <div className="window-mock">
                    <div className="win-bar">
                      <span className="win-dots">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span>余量 TokenLens</span>
                      <span className="win-pill">v{VERSION}</span>
                    </div>
                    <div className="win-body">
                      <div className="win-side">
                        <div className="ws-brand">
                          <img src={asset("favicon.svg")} alt="" /> 余量
                        </div>
                        <div className="ws-item is-on">总览</div>
                        <div className="ws-item">账户</div>
                        <div className="ws-item">额度</div>
                        <div className="ws-item">订阅</div>
                        <div className="ws-balance">
                          <small>全部账户余额</small>
                          <b>¥ 194.85</b>
                          <span>隐藏桌面浮窗</span>
                        </div>
                      </div>
                      <div className="win-main">
                        <div className="wm-status">
                          <i className="ms-dot ok" /> DeepSeek 正常
                          <i className="ms-dot ok" /> OpenAI 正常
                          <i className="ms-dot ok" /> GitHub 正常
                        </div>
                        <div className="wm-hero">
                          <small>全部账户余额</small>
                          <b>¥ 194.85</b>
                          <span>健康分 96 · 10 个账户在线</span>
                        </div>
                        <div className="wm-cards">
                          <div className="wm-card wm-plan">
                            <small>千问 Token Plan · Lite</small>
                            <b>94.5%</b>
                            <div className="mode-bar">
                              <i />
                            </div>
                          </div>
                          <div className="wm-card">
                            <small>DeepSeek 余额</small>
                            <b>¥ 24.93</b>
                            <span className="tag-soft">谷时</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="tray-chip">
                    <img src={asset("favicon.svg")} alt="" /> 浮窗已置顶
                  </div>
                </div>
              </article>

              <article className="platform-card platform-mobile">
                <div className="platform-copy">
                  <span className="bento-tag">
                    <Smartphone size={13} /> Android & PWA
                  </span>
                  <h3>主屏幕上，抬眼就能看见。</h3>
                  <p>Android 原生主屏幕小组件，亮屏即知余额与健康分；网页版可安装为 PWA，离线同样可用。</p>
                  <ul className="platform-list">
                    <li>
                      <Layers size={15} />
                      <div>
                        <b>主屏幕小组件</b>
                        <span>三种主题，展示总余额、健康分与账户额度。</span>
                      </div>
                    </li>
                    <li>
                      <Gauge size={15} />
                      <div>
                        <b>紧凑移动卡片</b>
                        <span>手机上默认使用小组件式信息密度。</span>
                      </div>
                    </li>
                    <li>
                      <ShieldCheck size={15} />
                      <div>
                        <b>数据独立</b>
                        <span>手机与电脑分别存储，互不同步也不串台。</span>
                      </div>
                    </li>
                  </ul>
                </div>
                <div className="phone-area" aria-hidden="true">
                  <div className="phone-mock">
                    <div className="phone-notch" />
                    <div className="phone-screen">
                      <div className="phone-status">
                        <span>9:41</span>
                        <span className="phone-sig">
                          <i />
                          <i />
                          <i />
                        </span>
                      </div>
                      <div className="phone-date">周三 · 1 月 1 日</div>
                      <div className="phone-widget">
                        <div className="pw-head">
                          <span>
                            <img src={asset("favicon.svg")} alt="" /> 余量
                          </span>
                          <em>健康 96</em>
                        </div>
                        <small>全部账户余额</small>
                        <b>¥ 194.85</b>
                        <div className="pw-row">
                          <span>
                            <i style={{ background: "#4D6BFE" }} /> DeepSeek
                          </span>
                          <strong>¥ 24.93</strong>
                        </div>
                        <div className="pw-row">
                          <span>
                            <i style={{ background: "#615CED" }} /> 千问
                          </span>
                          <strong>94.5%</strong>
                        </div>
                      </div>
                      <div className="phone-app-row">
                        <span>
                          <img src={asset("icon-192.png")} alt="" />
                          <em>余量</em>
                        </span>
                        <span className="phone-other">
                          <i />
                          <em>相机</em>
                        </span>
                        <span className="phone-other">
                          <i />
                          <em>相册</em>
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="phone-chip">
                    <CheckCircle2 size={14} /> 小组件已添加
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="plugins-section" id="plugins">
          <div className="container">
            <div className="plugin-cta">
              <div className="plugin-copy">
                <span className="eyebrow eyebrow-light">PLUGIN ECOSYSTEM</span>
                <h2>把一个面板，变成一套生态。</h2>
                <p>
                  插件就是桌面端插件目录里的一个普通文件夹：<code>plugin.json</code> + 可选的 <code>main.js</code>。
                  不需要重新编译应用，也不需要安装 npm 依赖。
                </p>
                <div className="plugin-perks">
                  <div>
                    <span className="perk-icon">
                      <Palette size={17} />
                    </span>
                    <div>
                      <b>卡片背景预设</b>
                      <small>流沙、动态渐变、纸感…… 一键分享给所有人。</small>
                    </div>
                  </div>
                  <div>
                    <span className="perk-icon">
                      <Activity size={17} />
                    </span>
                    <div>
                      <b>平台状态源</b>
                      <small>接入 Statuspage、FlashDuty 或自定义状态接口。</small>
                    </div>
                  </div>
                  <div>
                    <span className="perk-icon">
                      <Layers size={17} />
                    </span>
                    <div>
                      <b>自定义 AI 服务商</b>
                      <small>接入任何有余额 / 配额接口的平台。</small>
                    </div>
                  </div>
                </div>
                <div className="plugin-actions">
                  <a className="btn btn-lime" href={docsHref()}>
                    <BookOpen size={17} /> 阅读插件开发文档 <ArrowRight size={15} />
                  </a>
                  <a className="btn btn-outline-light" href={EXAMPLES_URL} target="_blank" rel="noreferrer">
                    查看示例插件 <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>

              <div className="plugin-code-card" aria-hidden="true">
                <div className="pc-head">
                  <span className="pc-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>main.js</span>
                  <span className="pc-badge">ESM · 14 lines</span>
                </div>
                <pre>
                  <code dangerouslySetInnerHTML={{ __html: PLUGIN_CODE_HTML }} />
                </pre>
                <div className="pc-foot">
                  <span>
                    <CheckCircle2 size={13} /> 保存后点击「重新加载插件」即可生效
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section download" id="download">
          <div className="container">
            <SectionHead
              eyebrow="DOWNLOAD"
              title={"下载 v" + VERSION + "，现在就开始。"}
              desc="完全免费，开源可审计。选择适合你的安装方式。"
              center
            />
            <div className="download-grid">
              <a className="download-card is-featured" href={DOWNLOAD.setup}>
                <div className="dc-top">
                  <span className="dc-icon">
                    <Monitor size={22} />
                  </span>
                  <span className="dc-badge">推荐</span>
                </div>
                <h3>Windows 安装版</h3>
                <p>适合长期使用，自动创建开始菜单与桌面快捷方式，支持开机自启浮窗。</p>
                <div className="dc-file">TokenLens-Setup-{VERSION}-x64.exe</div>
                <div className="dc-meta">
                  <span>Windows 10 / 11 · x64</span>
                  <span>约 78 MB</span>
                </div>
                <span className="dc-btn">
                  <Download size={16} /> 下载安装版
                </span>
              </a>

              <a className="download-card" href={DOWNLOAD.portable}>
                <div className="dc-top">
                  <span className="dc-icon">
                    <Laptop size={22} />
                  </span>
                </div>
                <h3>Windows 便携版</h3>
                <p>免安装，解压即用。适合放在 U 盘或临时电脑，不写注册表。</p>
                <div className="dc-file">TokenLens-Portable-{VERSION}-x64.exe</div>
                <div className="dc-meta">
                  <span>Windows 10 / 11 · x64</span>
                  <span>约 78 MB</span>
                </div>
                <span className="dc-btn">
                  <Download size={16} /> 下载便携版
                </span>
              </a>

              <a className="download-card" href={DOWNLOAD.android}>
                <div className="dc-top">
                  <span className="dc-icon">
                    <Smartphone size={22} />
                  </span>
                </div>
                <h3>Android APK</h3>
                <p>原生主屏幕小组件与紧凑移动布局，与桌面端数据互不干扰。</p>
                <div className="dc-file">TokenLens-{VERSION}-android.apk</div>
                <div className="dc-meta">
                  <span>Android 6.0+</span>
                  <span>约 3.7 MB</span>
                </div>
                <span className="dc-btn">
                  <Download size={16} /> 下载 APK
                </span>
              </a>
            </div>
            <div className="download-note">
              <ShieldCheck size={15} />
              <span>
                Windows 安装包暂未做代码签名，首次运行 SmartScreen 提示请选择「更多信息 → 仍要运行」。历史版本与校验信息见{" "}
                <a href={RELEASES_URL} target="_blank" rel="noreferrer">
                  GitHub Releases <ArrowUpRight size={12} />
                </a>
                。
              </span>
            </div>
            <div className="download-links">
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                <Github size={15} /> 查看源码
              </a>
              <a href={DOCS_GITHUB_URL} target="_blank" rel="noreferrer">
                <BookOpen size={15} /> Markdown 插件文档
              </a>
              <a href={RELEASE_URL} target="_blank" rel="noreferrer">
                <Sparkles size={15} /> v{VERSION} 更新说明
              </a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export { Home };
