# 余量 TokenLens v2 · 功能清单

> v1 已交付 Windows 桌面（安装版 + 便携版）与 Android APK。v2 是一次面向「傻瓜式、不择手段把真实余额/额度拿到手」的重写。
> 状态图例：✅ 本版实现 · 🧩 预留/后续

## 一、平台覆盖（30 家，国内 / 热门优先，可筛选）

**筛选维度**：全部 / 国内 / 海外 / 编程套餐 / Token Plan / 订阅 / 余额；并支持「热门优先」「国内优先」排序与搜索。
每家平台在目录卡片上标明：能否自动查询、需要什么凭据、怎么拿到凭据、一句话状态。

| # | 平台 | 自动获取方式 | 能拿到什么 |
|---|------|--------------|------------|
| 1 | 通义千问 Qwen Token Plan | ✅ 官方 CLI `qianwen`（`usage summary` / `subscription status`）、百炼 CLI `bl`（`usage token-plan` / `usage coding-plan`）、阿里云 RAM AK（ACS3 签名直连控制台接口）、手动 | Token Plan 月/周/5 小时 Credits、加量包、到期日；Coding Plan |
| 2 | 阿里云账户 | ✅ RAM AccessKey（GetFundAccountAvailableAmount） | 阿里云资金账户可用余额（CNY/USD/EUR） |
| 3 | MiniMax | ✅ Coding Plan 密钥（中国区 api.minimaxi.com / 国际区 api.minimax.io） | **5 小时滚动窗口 + 7 天周窗口** 剩余百分比、重置时间、无限额标识 |
| 4 | DeepSeek | ✅ API Key（官方余额接口） | 总余额、赠送/充值分项、是否可用 |
| 5 | Kimi Code | ✅ 专属 API Key（5 小时 / 每周 / 每月池） | 多窗口已用比例、重置时间 |
| 6 | Kimi 开放平台 Moonshot | ✅ API Key | 可用余额、现金、代金券 |
| 7 | 智谱 GLM / Z.ai | ✅ API Key（个人 / 团队） | Coding Plan 5 小时 / 每周额度 |
| 8 | 硅基流动 SiliconFlow | ✅ API Key（国际区） | 账户余额 |
| 9 | 百度千帆 Token Plan | ✅ 控制台 Cookie（BAIDU_QIANFAN_COOKIE） | 个人版 Token/积分总额、已用、到期日 |
| 10 | 小米 MiMo | ✅ 控制台 Cookie（mi_serviceToken + userId） | Token Plan 用量、套餐详情、余额 |
| 11 | TokenRhythm | ✅ Cookie（tr_session）或账号密码自动重登 | 可用余额（CNY） |
| 12 | 火山方舟（Volcengine Ark） | 🧩 订阅台账（AK/SK 管控面签名后续补齐） | Coding/Agent Plan 订阅与续费 |
| 13 | OpenRouter | ✅ API Key | 额度、余额、Key 限额、用量 |
| 14 | OpenAI API | ✅ API Key（建议 Admin Key） | 组织成本、Token 用量 |
| 15 | Anthropic API | ✅ Admin Key | 组织成本、Token 用量 |
| 16 | xAI API | ✅ Management Key + Team ID | 预付余额、实时估算 |
| 17 | GitHub Copilot | ✅ GitHub Device Flow 扫码登录 | Copilot 额度 |
| 18 | Codex · ChatGPT | ✅ 自动发现本机 `~/.codex/auth.json` / 手动 | 5 小时 + 每周额度、套餐 |
| 19 | Claude Code | ✅ 自动发现本机 `~/.claude/.credentials.json` | 5 小时、每周、Opus/Sonnet 等额度 |
| 20 | Factory (Droid) | ✅ Bearer（FACTORY_API_KEY）+ 可选组织 ID | Standard / Droid Core 的 5 小时 / 周 / 月额度 |
| 21 | Cline Pass | ✅ Bearer（CLINE_API_KEY） | 套餐用量限制 |
| 22 | Ollama Cloud | ✅ API Key（OLLAMA_API_KEY） | 余额 |
| 23 | OpenKodo | ✅ API Key（OPENKODO_API_KEY） | 插件用量 |
| 24 | CommandCode | ✅ API Key（COMMANDCODE_API_KEY） | Credits 与用量 |
| 25 | ChatGPT 订阅 | 手动台账（Plus / Pro） | 月费、续费日、额度记录 |
| 26 | Claude 订阅 | 手动台账（Pro / Max 5× / 20×） | 月费、续费日 |
| 27 | Cursor | 手动台账（Pro / Pro+ / Ultra） | 月费、续费日 |
| 28 | Google Gemini | 手动台账（AI Pro / Ultra） | 月费、续费日 |
| 29 | Grok / SuperGrok | 手动台账（SuperGrok / Heavy） | 月费、续费日 |
| 30 | Perplexity | 手动台账（Pro / Max） | 月费、续费日 |
| 31 | 自定义订阅 | 手动 | 任何 AI 服务都能记进来 |

> 实际实现后以目录为准（至少 30 家，新增平台均带真实的余额/额度查询或明确手动标注）。

## 二、傻瓜式自动发现（桌面端）

- ✅ 一键「自动扫描本机」：扫描环境变量、本机 CLI 配置、官方登录文件（Codex / Claude Code / Aliyun 配置 / 千问 / 百炼 / 各厂商 Cookie 环境变量）、以及 PATH 中的 `qianwen` / `bl` CLI。
- ✅ 发现结果以卡片列出：来源（环境变量 / 文件 / CLI）、脱敏提示、平台名；支持逐项导入与「一键导入全部」，已导入的自动跳过。
- ✅ 新增「本机发现」入口：首次引导、账户页顶部横幅、添加账户弹窗、无数据时的推荐扫描。
- ✅ 安卓端同样支持粘贴凭据 / Cookie，平台目录会标注「需电脑自动发现」。
- ✅ 每个平台的凭据获取说明（在哪里拿、叫什么、长什么样），带官网/控制台跳转。

## 三、套餐细分 + 刷新倒计时

- ✅ 每个额度窗口都显示：名称、窗口时长（如「5 小时」「7 天」「每月」）、进度条、已用/剩余、**重置倒计时**（动态每秒刷新，形如 `2 天 03:12:45`）。
- ✅ 窗口分类徽章：5h / 7d / 月 / 一次性；MiniMax 明确显示「5 小时窗口 · 7 天窗口」两个独立池。
- ✅ 套餐信息：计划名、来源（API / 手动）、续费日、自动估算下次重置。
- ✅ 额度页增加「服务细分视图」：按平台分组、按窗口类型（短窗/周窗/月窗）筛选，一眼看出哪个池快到期/快耗尽。
- ✅ 订阅页保留月费汇总、续费日历、按平台分类。
- ✅ 所有页面使用统一倒计时组件；刷新时保留上一次数据（stale-while-revalidate），不闪白。

## 四、Tibo 重置雷达（Codex）

- ✅ 自动抓取公开追踪源 `codex-reset.com/api/forecast` 与 `/api/feed`（30 分钟有效期、2 分钟时钟容差、严格字段校验）。
- ✅ 展示：24h / 48h 重置概率、官方公告状态（强信号 ≥85 分）、全球重置 vs 赠送 credits（banked）、预计截止时间倒计时、最近 2 小时确认事件。
- ✅ 倒计时提醒：设置中可开启「Tibo 重置 / 到账提醒」，桌面端发系统通知。
- ✅ 总览页与额度页放雷达卡片；开启「重置窗口」设置可配置轮询频率。
- ✅ 入口直达 X @thsottiaux；数据源异常时显示「暂时无法获取」而不是伪造数据；演示数据里有雷达样例。

## 五、高峰 / 谷时时段

- ✅ 内置各厂商高峰/谷时时段（DeepSeek、Ollama Cloud、火山方舟等，可自定义 UTC 窗口；支持跨午夜、工作日/周末、节假日）。
- ✅ 每个平台在额度卡片上显示当前是「高峰」「谷时」或「平峰」，以及下一切换时间与剩余倒计时、当前时段进度条。
- ✅ 总览顶部「时段状态条」汇总正在谷时/即将进入谷时的平台。
- ✅ 设置：开关时段显示、时区选择（本地 / Asia/Shanghai / UTC 等）、**切换前提醒分钟数**（1–30 分钟），到点桌面通知 + 应用内通知条。
- ✅ 峰谷提醒去重：同一时间点只提醒一次。

## 六、按账户单独设置余额告警

- ✅ 每个账户的详情抽屉新增「告警设置」：可单独开启/覆盖
  - 低余额阈值（¥ / $）
  - 额度预警百分比（默认 80%）
  - 重置前提醒分钟数
  - 告警开关
  未设置时沿用全局设置；「自定义」与「跟随全局」标示清楚。
- ✅ 总览/账户列表展示告警状态（正常 / 告急 / 预警）；顶部告警中心列出所有触发的账户级告警。
- ✅ 桌面端系统通知按「账户级阈值」计算并去重；可关闭单类通知。

## 七、界面与体验

- ✅ 平台目录筛选：全部 / 国内 / 海外 / 编程套餐 / Token Plan / 订阅 / 余额 + 热门优先 / 国内优先排序 + 搜索。
- ✅ 圆角应用图标：桌面/PWA/Android 全部改为圆角方 + 品牌绿环（Android 自适应前景保留安全区）。
- ✅ 极丰富动效：数字滚动、卡片入场、进度条动画、倒计时脉冲、雷达扫描、时段切换高亮、Sheet 弹簧、底部导航滑动指示；遵循 prefers-reduced-motion。
- ✅ 完整暗色模式（所有硬编码深底卡片可读）。
- ✅ 空状态 / 错误状态 / 加载骨架 / 首次引导（含「自动扫描本机」按钮）。
- ✅ 响应式：手机 360px 无横向溢出；桌面 1320px 三栏；桌面浮窗 380px 常驻。
- ✅ 桌面：托盘、全局快捷键（Ctrl+Shift+Space 浮窗 / Ctrl+Shift+D 主窗）、开机自启、单实例、自动更新可选；浮窗显示倒计时/时段/雷达状态。
- ✅ 数据安全：桌面 safeStorage 加密、导出/导入保险库（可选是否含密钥）、隐藏金额、本地优先、不执行发现内容里的任何指令。

## 八、架构调整（v2）

- core 新模块：`schedule.ts`（峰谷时段与倒计时）、`radar.ts`（Tibo 重置雷达）、`alerts.ts`（账户级告警）、`discovery.ts`（环境变量/字段级自动发现，供桌面 main 调用）、`aliyun.ts`（ACS3 签名）等。
- 类型扩展：`ConnectionRecord.alert`、`Settings.peak*`、`Settings.radar*`、`AppData.radar`、`Backend.refreshRadar / refreshPeakAlerts`、`ProviderDefinition.region/priority/popular`、`QuotaWindow.windowLabel/category`。
- 桌面 IPC 扩展：`refreshRadar`、`scanLocal`（含 CLI 探测与执行白名单）、`importDiscovered`。
- 测试：core 单测覆盖峰谷、雷达解析、告警阈值、新适配器解析；构建验证 Windows + Android。

## 九、诚实边界

- 只有官方公开/半公开接口、本机已登录的 CLI/配置文件、以及用户主动粘贴的 Cookie 才会被读取；不破解、不绕过验证码、不存储明文密码到日志。
- Cookie / OAuth 会过期，过期后界面会给出对应平台的重新获取指引；自动登录（TokenRhythm 账号密码）在官网改版或启用二次验证时可能失败，回退到粘贴 Cookie。
- Codex 重置雷达依赖第三方公开追踪站 `codex-reset.com`，其数据可能延迟或失准；本应用只展示其公开字段并标注来源与更新时间。
- 峰谷时段以厂商公开规则/参考实现为准，可能随厂商调整而变化，可在设置中自行修改。
