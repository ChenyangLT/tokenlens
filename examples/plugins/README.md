# TokenLens 插件示例

这个目录包含三个可直接安装的示例插件，配合仓库的插件开发文档（`docs/PLUGINS.md`）使用：

| 目录 | 插件 id | 演示内容 | 安装后能看到什么 |
| --- | --- | --- | --- |
| `aurora-sand/` | `aurora-sand` | 声明式 `cardBackgrounds`（4 款纯色/渐变）+ 运行时 `ctx.registerCardBackground()`（7 款动态/流沙），覆盖全部背景 `kind` | 卡片背景选择器出现 11 款「Aurora 皮肤工坊」预设 |
| `community-status/` | `community-status` | 运行时 `ctx.registerStatusSource()`：一个真实 Statuspage 接口（Cerebras）+ 一个真实 FlashDuty 接口（DeepSeek 状态页） | 服务状态区域出现「Cerebras」和「DeepSeek（FlashDuty 示例）」两个状态条目 |
| `custom-provider/` | `custom-provider` | 运行时 `ctx.registerProvider()`：自定义 Provider `example-echo`，用公开的 GitHub Zen 接口演示 `fetchImpl` 调用、失败处理与合法 `UsageSnapshot` 返回 | 「添加服务商」出现「Echo 演示服务」，添加后显示演示余额/套餐/配额，并可触发模拟失败 |

## 共同前提

- 插件**只在 TokenLens 桌面端**加载（本文档对应 0.3.0 桌面端），手机/网页版不会加载。
- 不需要构建步骤：没有 `npm install`、没有打包器、不依赖任何第三方包或仓库内部模块，只用标准 ESM JavaScript 与全局 `fetch` / `AbortController`。
- 每个示例插件目录都包含 `plugin.json`（合法 JSON）和 `main.js`（ESM）；`aurora-sand` 额外带 `README.md`。

## 安装方法（任选其一）

**方法 A：通过设置页导入（推荐）**

1. 打开 TokenLens 桌面端，进入设置页的「插件」区域。
2. 点击「导入文件夹」，选择 `examples/plugins/` 下的某个插件文件夹，例如 `examples/plugins/aurora-sand`。
3. 应用会把文件夹复制到插件目录 `plugins/<文件夹名>`，并自动重新加载；同名插件已存在时会询问是否覆盖。
4. 确认插件列表里出现对应插件，且没有 error；如被禁用，请打开启用开关。

**方法 B：手动复制到插件目录**

1. 打开设置页「插件」区域的「打开插件目录」（或手动进入下面的目录），把整个示例文件夹（例如 `aurora-sand`）复制进去，最终路径应为 `plugins/aurora-sand/plugin.json`。
2. 回到设置页点击「重新加载」（或重启应用）。

插件目录：

- Windows：`%APPDATA%\\TokenLens\\plugins`
- macOS：`~/Library/Application Support/TokenLens/plugins`
- Linux：`~/.config/TokenLens/plugins`

> 注意：当前版本安装入口是「导入文件夹」，没有独立的 zip 导入按钮；如果拿到的是 zip 分发包，请先解压成文件夹再导入。

## 各示例的验证步骤

### 1. aurora-sand（卡片背景）

1. 按上面的方法导入 `examples/plugins/aurora-sand`。
2. 插件列表中应出现「Aurora 皮肤工坊」`2.0.0`，无 error。
3. 在设置页的卡片背景选择区域查看，预设行应出现 11 个带绿框的插件预设（纯色：暖米纸、墨夜哑光；渐变：桃色晨光、湖雾青；动态：极光流、熔金、霓虹夜行、深海波光；流沙：流沙日落、樱砂、松林晨雾）；点选即全局生效，账户卡片与桌面浮窗同步换肤。
4. 从终端启动桌面端时，日志中应出现 `[plugin:aurora-sand] 注册运行时皮肤：4 款动态流光 + 3 款流沙`。

更多细节（参数含义、修改方法）见 `examples/plugins/aurora-sand/README.md`。

### 2. community-status（平台状态源）

1. 导入 `examples/plugins/community-status`。
2. 插件列表中应出现「社区状态源示例」`1.0.0`，无 error。
3. 在服务状态区域刷新/查看状态：应出现「Cerebras」和「DeepSeek（FlashDuty 示例）」两个条目。
   - 「Cerebras」使用 `https://status.cerebras.ai/api/v2/status.json`（Statuspage API v2），正常情况下显示「正常」。
   - 「DeepSeek（FlashDuty 示例）」使用 `https://status.deepseek.com/api/status-page/6410630422455/summary/active`（FlashDuty 的 `data.page` 结构）。内置状态源里已经有一个 DeepSeek 条目，这个插件条目用独立 id `plugin:community-status:deepseek-flashduty` 再注册一次，名称带「FlashDuty 示例」，仅用来演示 `flashduty` 解析，**不会覆盖内置 DeepSeek 条目**。
4. 如果某个条目显示「未知 / 状态接口返回非 JSON / 暂时无法获取状态」，先确认网络可访问对应地址、接口返回 JSON（可用浏览器打开 `url` 检查），以及是否为桌面端且已启用插件。Statuspage 接口超时为 8 秒。
5. 两个 id 在运行时分别变成 `plugin:community-status:cerebras` 和 `plugin:community-status:deepseek-flashduty`，不会占用或覆盖内置状态源 id（`deepseek`、`openai` 等）。

### 3. custom-provider（自定义服务商）

1. 导入 `examples/plugins/custom-provider`。
2. 插件列表中应出现「自定义服务商示例（Echo）」`1.0.0`，无 error。
3. 在「添加服务商」列表中找到「Echo 演示服务」（标签含 `海外`、`API`、`示例`，带「示例」徽标）。
4. 添加连接：认证方式为 `API Key`；「示例 API Key」可以填任意内容（例如 `demo-key`，不会被发送到任何地方）；附加字段「示例模式」保持默认 `GitHub Zen（随机一句话）`。
5. 保存后刷新可能会立即调用 `refresh`：它会用宿主传入的 `fetchImpl` 请求 `https://api.github.com/zen`（10 秒超时），然后显示一份**演示快照**：余额 0 美元、Echo 演示版套餐、示例月度请求额度 370/1000、示例消费/Token 数据，以及 `notes` 里的 GitHub Zen 返回句子。
   - 数据是演示数据，`confidence` 为 `estimated`；请勿当作真实账单。
   - 如果网络不通或 GitHub 接口限流，刷新会失败并显示错误信息（例如「无法连接…」或「GitHub Zen 示例接口返回 HTTP 403/429」），旧快照会保留；检查网络后重试即可。
6. 测试失败路径：编辑该连接的「示例模式」为 `模拟请求失败`（即 `meta.flavor = "fail"`）后刷新，应显示错误「这是模拟的刷新失败（示例模式选择了 fail）」。改回 `GitHub Zen` 再刷新即可恢复成功。
7. 验证自定义 Provider id 为 `example-echo`（不加插件前缀），不是任何内置 id，也不会覆盖内置服务商。

## 自检与开发提示

- **所有 `plugin.json` 都是合法 JSON**：可用任意 JSON 校验工具检查，或运行仓库的校验脚本（如有）。
- **ESM 语法**：`main.js` 使用 `export function activate(ctx)`；不要在插件里用 `require` / `module.exports`，也不要相对 import 仓库内部文件或依赖未安装的 npm 包。
- **修改后重载**：直接修改插件目录里的 `main.js` / `plugin.json` 后，在设置页点「重新加载」即可；如果修改的是被 `main.js` 再 import 的本地子模块，请重启应用（重载只给入口文件破缓存）。
- **日志**：从终端启动桌面端可见 `[plugin:<id>]` 前缀日志；打包版请以设置页插件错误信息为准。
- **检查是否生效**：设置页插件列表会显示每个插件贡献的 cardBackgrounds / statusSources / providers 数量以及 error。
- **安全**：插件 JS 在桌面主进程运行，拥有本机权限。请只安装信任来源的插件，并检查 `main.js` 内容；不要安装来源不明或经过混淆的插件。示例中的 custom-provider 不会把填写的示例密钥发送到任何网络地址。
- **禁用/卸载残留**：自定义 Provider 定义在应用运行期间不会从全局注册表卸载；如果禁用或删除插件后「添加服务商」里仍有残留，重启应用即可清除。
- **版本**：以上示例适配 TokenLens 0.3.0 桌面端。
