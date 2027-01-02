# 余量 · TokenLens

把各大 AI 公司的 **API 余额、Token 套餐额度、订阅花费** 装进一个安静好看的小面板。
一套代码，三种形态：

- **手机应用（PWA / Android）** — 可添加到主屏离线使用，也可用 Capacitor 打成 APK；支持圆角自适应图标。
- **桌面小组件（Electron）** — 常驻托盘、透明置顶浮窗、全局快捷键；可只读扫描本机环境变量、CLI 登录态与配置并一键导入真实凭证。
- **网页版** — 浏览器打开即用，数据存在本机。

> v0.2 新增：34 家 AI 平台与「热门 / 国内 / 海外 / 编程套餐 / 按量 API / 订阅」筛选；通义千问、阿里云、百度千帆、小米 MiMo、MiniMax、TokenRhythm、Ollama、Factory、Cline、CommandCode、OpenKodo 等真实后台读数；5 小时 / 5 天 / 每周 / 每月 / 加量包细分窗口与秒级重置倒计时；高峰 / 谷时时段与切换提醒；Tibo 重置雷达；按账户单独设置余额 / 额度告警阈值与静音。
>
> v0.2.1 新增：**应用内浏览器登录自动获取**——桌面端点「打开登录窗口」在独立会话中登录后自动保存 Cookie 并拉取余额 / 套餐（千问、百度千帆、小米 MiMo、TokenRhythm），Android 端使用原生 WebView 登录；千问 Token Plan 详情页完整展示套餐状态、生效 / 到期时间、剩余天数、自动续费、额度剩余与重置、5 小时 / 月额度配置、加油包、近 7 天 Token 用量（输入 / 输出 / 图片 / 缓存）与支持模型；额度进度统一为带渐变的条形进度条；下拉菜单改用 Portal 避免被卡片遮挡。
>
> v0.3 新增：**桌面浮窗升级**——开机自启动只打开浮窗（若已开启）、记忆主屏 / 副屏位置并支持一键还原、新增「悬浮窗 / 任务栏右侧展开框」两种显示方式、浮窗主题 / 强调色 / 圆角 / 字号 / 内容模块可调；**主界面重构**——余额与 Token Plan 并排置顶（侧栏同步），花费节奏接入 DeepSeek / 千问官网按天用量，额度哨兵自适应布局；**AI 平台状态集合栏**与异常提醒、GitHub 更新检测；DeepSeek 卡片展示峰谷时段，账户卡片默认展示 Token Plan 全部字段；**卡片背景自定义**（纯色 / 普通渐变 / 动态渐变 / 流沙渐变 / 图片，可全局或按服务商覆盖）；**插件系统**（卡片背景、状态源、自定义服务商）与[插件开发文档](docs/PLUGINS.md)；Android 主屏幕小组件；Windows 通知统一显示「余量 TokenLens」。
>
> v0.4 新增：**全站视觉整理**——统一标题、正文与辅助文字层级，弱化货币符号与次要标签，收紧卡片间距与留白，减少彩色噪点并用单色线性图标替代表情符号，界面文案改为陈述式；**花费节奏重写**——全部平台按消费金额 / Tokens 用量排行，单平台可按消费金额、Tokens、请求次数切换趋势图，缺少对应明细时回退到额度窗口进度，不再出现空白图表，本机累积的官网每日用量会随同步保留；**手机端手势**——页面左右滑动带 Y 轴翻转切换，底部弹层可下拉关闭且后景页面随下拽缩放压暗，屏幕边缘右滑返回上一页并带 0.3 倍速视差；修复 Android 返回键按历史逐级回退。

> 暖米白 + 墨黑 + 荧光绿，支持浅色 / 深色 / 跟随系统。

![icon](apps/app/public/icon-512.png)

官网：<https://chenyanglt.github.io/tokenlens/> · 插件开发文档（网页版）：<https://chenyanglt.github.io/tokenlens/plugins/>

---

## 快速开始

环境：Node.js ≥ 20，pnpm ≥ 9（本项目使用 pnpm 11）。

```bash
pnpm install
pnpm build:core        # 构建 @tokenlens/core
pnpm dev               # 网页版：http://127.0.0.1:5173
# 手机同局域网访问：pnpm --filter @tokenlens/app dev -- --host 0.0.0.0
pnpm dev:desktop       # 桌面端：自动启动 Vite + Electron 主进程 + 浮窗
```

桌面端生产运行 / 打包：

```bash
pnpm build             # core → app(web) → desktop(dist)
pnpm desktop:start     # 直接运行打包后的桌面端
pnpm desktop:pack      # 生成 Windows 安装包与便携版，输出在 apps/desktop/release
# → TokenLens-Setup-0.4.0-x64.exe（安装版） / TokenLens-Portable-0.4.0-x64.exe（便携版）
```

构建后的网页在 `apps/app/dist`，桌面端在 `apps/desktop/dist`。

### 已构建好的安装包（v0.4.0）

统一放在仓库根目录 `release/`：

- `release/TokenLens-Setup-0.4.0-x64.exe` — Windows 安装版（NSIS，x64）
- `release/TokenLens-Portable-0.4.0-x64.exe` — Windows 便携版（x64）
- `release/TokenLens-0.4.0-android.apk` — Android 已签名 Release 安装包（minSdk 23 / Android 6.0+）

Windows 安装包未做代码签名，首次运行可能被 SmartScreen 提示「更多信息 → 仍要运行」。

---

## 支持的 AI 服务（34 家，含自定义订阅）

| 类型 | 服务 | 获取方式 |
| --- | --- | --- |
| 官方 API 余额 | DeepSeek | API Key |
| | 阿里云（账户可用余额） | AccessKey，本机 `~/.aliyun/config.json` 自动发现 |
| | Kimi 开放平台（Moonshot） | API Key，中国区 / 国际区 |
| | 硅基流动 SiliconFlow | API Key，国际区（中国区接口官方已下线） |
| | OpenRouter | API Key（余额 / 限额 / 花费） |
| | xAI Management API | Management Key + Team ID |
| | TokenRhythm | 控制台 Cookie（`tr_session`） |
| | 小米 MiMo（Balance / 现金与赠金） | 控制台 Cookie（`userId` + `serviceToken`） |
| 套餐额度 | Kimi Code | 专属 API Key，5 小时 / 每周 / 每月 |
| | 智谱 GLM Coding Plan / Z.ai | API Key，支持团队 Organization / Project |
| | MiniMax Token Plan / Coding Plan | 套餐专属 API Key 或手动记录，5 小时 / 7 天窗口 |
| | 通义千问 Qwen Token Plan / Coding Plan | 应用内登录自动获取控制台 Cookie（推荐）、阿里云 AccessKey、本机 `qianwen` / `bl` CLI 登录态，或手动记录；Token Plan 详情含 7 天用量与支持模型 |
| | 百度千帆 Token Plan 个人版 | 控制台 Cookie，或手动记录 |
| | Ollama Cloud | API Key，订阅包含额度 / 会话 / 每周限额 / 额外余额 |
| | Factory（Standard / Core 双额度池） | API Key，团队账号加 Organization ID |
| | Cline Pass | API Key，5 小时 / 每周 / 每月限额 |
| | CommandCode | API Key，5 小时 / 每周额度与每月 Credits |
| | OpenKodo | API Key，5 小时 / 7 天 / 周期额度与剩余额度 |
| | GitHub Copilot | GitHub Device Flow 扫码登录 |
| | Codex · ChatGPT | 自动读取本机 Codex CLI 登录（5 小时 / 每周） |
| | Claude Code | 自动读取本机 Claude Code 登录（订阅额度） |
| 用量与成本 | OpenAI API | 建议 Admin Key |
| | Anthropic API | 需 Admin Key |
| 订阅记账 | ChatGPT、Claude、Cursor、Gemini、Grok、Perplexity、火山方舟、Trae、Windsurf、自定义 | 选择套餐 / 自定义金额与续费日 |

**应用内登录（桌面端 / Android）**：添加账户时选择「打开登录窗口」，在应用内嵌浏览器登录对应平台，关闭窗口后自动保存登录 Cookie 并拉取真实套餐 / 余额数据；登录会话独立隔离，凭证只写入本机保险箱。网页版 PWA 仍可手动粘贴 Cookie / Key。

**自动发现（桌面端）**：会只读扫描各平台环境变量（`DEEPSEEK_API_KEY`、`OPENROUTER_API_KEY`、`MOONSHOT_API_KEY`、`ZAI_API_KEY`、`MINIMAX_API_KEY`、`OLLAMA_API_KEY`、`FACTORY_API_KEY`、`CLINE_API_KEY`、`COMMANDCODE_API_KEY`、`OPENKODO_API_KEY` 等）、`~/.codex/auth.json`、`~/.claude/.credentials.json`、`~/.aliyun/config.json` 的 AccessKey（同时生成阿里云余额与千问 Token Plan 两条连接）以及本机 `qianwen` / `bl` CLI 登录态，一键导入，不修改任何官方凭证。网页版 / 手机端可直接粘贴 Key、Cookie，或粘贴 Codex / Claude 的访问令牌。

部分接口细节与响应格式可能随官方调整而变化；连接失败时会在账户卡片与账户详情中显示原因，可在详情页编辑密钥或改为手动记录。

---

## 功能

- **总览**：总余额、API 余额、本月支出（含订阅）、今日消耗、健康分、预算进度、额度风险、可用月数、洞察建议。
- **重置雷达**：自动抓取 Tibo（@thsottiaux）Codex 重置预测与事件流，展示 24h / 48h 重置概率、赠送 Credits 强信号、历史与即将到来的重置事件，并可在桌面端推送强信号通知。
- **高峰时段**：内置 DeepSeek 夜间谷时与 Ollama Cloud 谷时规则，实时显示高峰 / 谷时、当前时段进度与距下次切换倒计时，可在切换前 0–30 分钟提醒。
- **账户**：按服务分组、搜索筛选，33 家平台支持「热门 / 国内 / 海外 / 编程套餐 / 按量 API / 订阅」筛选；同一平台可在 本机 CLI / 阿里云 AK / API Key / 手动记录 之间切换接入方式；详情页可为单个账户覆盖低余额阈值（CNY/USD）、额度告警阈值、重置前提醒或静音；支持单个或全部刷新；详情页展示余额构成、套餐、各额度窗口、近 7 天消耗小图、模型用量。
- **额度**：所有 5 小时 / 5 天 / 每周 / 每月 / 加量包窗口集中展示并标注来源池，带渐变的线性进度条、即将重置、告急排序，重置倒计时精确到秒。
- **趋势**：7 / 30 / 90 天余额与花费曲线、按服务筛选、每日花费柱状图、完整历史。
- **订阅**：月订阅清单、续费倒计时、按服务占比、年度预估。
- **设置**：浅色 / 深色 / 跟随系统，显示币种与汇率，自动刷新间隔，低余额阈值，预算，通知开关，隐藏金额，高峰时段显示 / 提前提醒分钟 / 显示时区，Tibo 雷达开关 / 刷新间隔 / 通知，启动时自动发现本机凭证，浮窗透明度 / 置顶 / 紧凑 / 服务排序，开机自启。
- **账户详情**：套餐窗口、Token Plan 详情（状态 / 剩余天数 / 开始与到期时间 / 自动续费 / 额度配置 / 加油包 / 近 7 天 Tokens 用量图与明细 / 支持模型清单）、模型用量、费用与续费倒计时。
- **数据**：导出备份（可选是否包含密钥）、导入覆盖、一键演示数据、清空全部。
- **浮窗**：实时同步主面板数据、按剩余额度 / 余额智能排序、自动贴合内容高度、紧凑模式、点击打开主面板、置顶与隐藏。

### 键盘与快捷键

| 操作 | 说明 |
| --- | --- |
| `Ctrl/⌘ + Shift + Space` | 显示 / 隐藏桌面浮窗（全局） |
| `Ctrl/⌘ + Shift + D` | 打开主面板（全局） |
| 托盘图标左键 | 打开主面板 |
| 托盘右键 | 打开主面板 / 浮窗 / 立即刷新 / 开机自启 / 数据文件夹 / 退出 |
| 关闭主面板窗口 | 隐藏到托盘，不退出 |

---

## 数据与安全

- **网页 / 手机端**：数据保存在浏览器 `localStorage`（键 `tokenlens.v1`），密钥不发送到任何第三方；刷新时只向对应 AI 官方接口发请求。
- **应用内登录**：Electron 使用独立持久会话分区 `persist:tokenlens-login` 完成网页登录，登录 Cookie 由主进程读取并写入本机保险箱；Android 端通过原生 WebView 与 CookieManager 读取后保存。凭证不会上传到任何自有服务器。
- **桌面端**：数据保存在 Electron `userData/vault.json`。系统密钥链可用时（Windows DPAPI / macOS Keychain），整个保险箱使用 `safeStorage` 加密后再落盘；文件权限 0600，写入采用临时文件 + 重命名。
- 所有界面数据只传给渲染进程的「视图」：密钥字段被剥离，只保留 `hasSecret` 与掩码提示。
- 渲染进程开启 `contextIsolation`，关闭 `nodeIntegration`，主进程只暴露白名单方法；外部链接经系统浏览器打开。
- 刷新令牌过期后，桌面端不会自动改写 Codex / Claude 官方登录文件，请先打开对应 CLI 刷新登录。
- 导出备份若勾选「包含密钥」会以明文保存，请妥善保管。

---

## 目录结构

```text
.
├─ packages/core            # 共享核心：类型、34 家服务定义、适配器、分析、演示数据、本地后端
│  └─ src/{types,format,http,analytics,defaults,demo,localBackend,aliyun,schedule,radar,discovery}.ts
│     └─ providers/{definitions,adapters}.ts
├─ apps/app                 # React 19 + Vite 6 前端（主面板 + 浮窗 + PWA + Capacitor 配置）
│  ├─ src/{App,store,backend,widget}.tsx  src/pages/*  src/components/*  src/styles.css
│  └─ public/{manifest.webmanifest,sw.js,icon-*.png,favicon.svg}
├─ apps/desktop             # Electron 主进程 / preload / 托盘 / 打包脚本
│  └─ src/{main,preload}.ts  scripts/{dev,copy-web}.mjs  resources/*
├─ docs                     # 功能设计文档
└─ release                  # 构建产物（不提交，发布时上传到 GitHub Releases）
```

### 架构要点

- `Backend` 接口屏蔽运行环境：网页端用 `createLocalBackend()`，桌面端由 Electron 主进程实现同一套方法并通过 `window.tokenlensDesktop.invoke` 暴露。
- 桌面主进程直接复用 `@tokenlens/core` 的 `createLocalBackend`，只把存储替换为「加密文件存储」，再补上 `discover / importDiscovered`。
- 设置与数据变动通过 `onUpdate` 广播到主面板与浮窗，两个窗口实时同步。
- 浮窗透明无边框，内容通过 `ResizeObserver` 上报高度，主进程按工作区大小自动调整并保持右上角位置。

---

## 手机安装 / 打包 Android

**PWA（最快）**

1. `pnpm build` 后把 `apps/app/dist` 部署到任意 HTTPS 静态站点（本地可用 `pnpm --filter @tokenlens/app preview` 验证；手机安装 PWA 需要 HTTPS 或 localhost）。
2. 手机浏览器打开 → 菜单「添加到主屏幕」。Service Worker 会缓存应用壳，断网也能打开。

**Android APK（Capacitor 已配置）**

源码工程位于 `apps/app/android`（Capacitor 7，compileSdk / targetSdk 35，minSdk 23）。重新构建需要 JDK 21、Android SDK（platforms;android-35、build-tools;35.0.0）和 `ANDROID_HOME`。

```bash
pnpm --filter @tokenlens/app build
cd apps/app
pnpm exec cap sync android
cd android
# PowerShell：$env:JAVA_HOME='C:\\Program Files\\Java\\latest\\jdk-21'；$env:ANDROID_HOME 指向 Android SDK
gradlew.bat assembleRelease
# 产物：apps/app/android/app/build/outputs/apk/release/app-release.apk
```

也可以执行 `pnpm exec cap open android` 在 Android Studio 中运行调试。

**发布签名**：仓库不包含签名密钥。自行发布 APK 前请用 `keytool` 生成自己的 keystore，并在 `apps/app/android/keystore.properties` 中配置 `storeFile` / `storePassword` / `keyAlias` / `keyPassword`（这些文件已被 `.gitignore` 忽略）。请妥善备份密钥——丢失后无法覆盖升级已安装的应用。

Android 12+ 使用品牌深色启动屏（#17160F + 荧光绿环标）；启动图与图标已随源码放在 `apps/app/android/app/src/main/res`。原生 WebView 不注册 Service Worker，避免旧缓存；`capacitor.config.ts` 已启用 `androidScheme: https` 与原生 `CapacitorHttp`（用于绕过部分接口的 CORS 限制）。移动端没有本机凭证自动发现，请手动粘贴 Key，或使用演示数据 / 备份导入。

---

## 常见问题

- **某个账户显示同步失败？** 打开账户详情查看错误原因；常见是 Key 类型不对（如 OpenAI / Anthropic 需要 Admin Key）、区域选错、令牌过期或接口限流。
- **演示数据会请求网络吗？** 不会，演示数据固定生成，方便先体验界面；点击「退出演示」/「清空全部」可回到真实数据。
- **为什么桌面端某服务搜不到本机凭证？** 自动发现只覆盖环境变量与 Codex / Claude CLI 的标准登录文件；其他服务请在「添加账户」中粘贴 Key，或先启动一次对应 CLI / 在系统环境变量中配置。
- **开机自启在哪里设置？** 桌面端设置页「启动与浮窗」或托盘右键菜单；开发模式（`pnpm dev:desktop`）不写入开机启动项，打包安装后生效。
- **桌面构建提示找不到 apps/app/dist？** 先执行 `pnpm build` 或 `pnpm --filter @tokenlens/app build`。

---

## 说明

- 本工具只读取 AI 服务商公开 / 官方的用量、余额、额度接口，或你在本机填写的订阅信息；不代充值、不修改账户。
- 余额、套餐与配额以各服务商控制台为准，汇率来自公开接口（失败时回退到另一数据源，仍失败则保留上次值）。
- 已实际验证：Windows 安装版 / 便携版启动与双窗口、Android 14 模拟器（x86_64）安装运行与主页面渲染；v0.2.1 的应用内登录（真实千问账号登录后自动拉取 Token Plan）、Token Plan 详情全部字段、渐变进度条与菜单叠加层级已在桌面端实测通过，核心单测 14 项通过。

---

## 许可

本项目基于 [MIT License](LICENSE) 开源。
