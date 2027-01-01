# TokenLens 插件开发文档

> 适用版本：TokenLens 0.3.3 桌面端
> 面向对象：想自定义卡片外观、接入更多平台状态页，或接入自定义 AI 服务商余额的普通用户与开发者。

本文档说明插件的安装、清单格式、运行时 API、三类扩展能力、安全注意事项、错误排查与发布流程。所有随文档提供的示例都在仓库的 `examples/plugins/` 目录中。

## 目录

1. [插件是什么](#1-插件是什么)
2. [安装、目录结构与加载过程](#2-安装目录结构与加载过程)
3. [plugin.json 完整字段](#3-pluginjson-完整字段)
4. [main.js 与 activate(ctx)](#4-mainjs-与-activatectx)
5. [扩展卡片背景](#5-扩展卡片背景)
6. [扩展平台状态源](#6-扩展平台状态源)
7. [扩展自定义 AI 服务商](#7-扩展自定义-ai-服务商)
8. [命名空间与 id 规则](#8-命名空间与-id-规则)
9. [安全注意事项](#9-安全注意事项)
10. [版本兼容](#10-版本兼容)
11. [错误排查](#11-错误排查)
12. [发布插件](#12-发布插件)
13. [完整最小示例](#13-完整最小示例)
14. [附录：内置 id 列表](#14-附录内置-id-列表)

---

## 1. 插件是什么

TokenLens 插件是放在桌面端插件文件夹里的一个普通文件夹：一个 `plugin.json` 清单，加上一个可选的 `main.js`（ES Modules）。安装并启用后，TokenLens 桌面端主进程会加载它，不需要重新编译应用，也不需要执行 `npm install`。

插件可以扩展三类能力：

| 能力 | 用户能看到什么 | 使用的 API |
| --- | --- | --- |
| 卡片背景预设 | 应用设置页的卡片背景选择器中出现新的预设（流沙渐变、动态渐变、纯色纸感等），可应用到卡片上 | 清单里的 `cardBackgrounds`，或运行时 `ctx.registerCardBackground()` |
| 平台状态源 | 服务状态区域多出一个状态条目，显示该平台是正常、部分降级、服务中断还是维护中 | 清单里的 `statusSources`，或运行时 `ctx.registerStatusSource()` |
| 自定义 AI 服务商 Provider | 「添加服务商」列表中出现新的服务商，可像内置服务商一样填写 API Key、刷新余额/配额快照 | 运行时 `ctx.registerProvider()` |

限制与前提：

- **仅桌面端加载**：插件运行在 Electron 桌面应用的主进程里，手机 App 或网页预览不会加载插件，插件贡献只影响桌面端。
- **标准 ESM JavaScript**：没有打包器，不支持直接运行 TypeScript/JSX，不会自动安装 npm 依赖。请只使用标准 JS 和运行环境自带的全局对象（`fetch`、`URL`、`AbortController` 等）。
- **不能引用 TokenLens 内部模块**：插件里不能 `import` 仓库内部的 `@tokenlens/core` 等模块，也不能通过相对路径读取仓库文件。插件运行时没有模块解析器，宿主只加载你插件目录里的文件。
- **一个文件夹一个插件**：文件夹内必须有合法的 `plugin.json`；插件 id 在全应用唯一（规范化规则见第 3 节）。
- **activate 只执行一次**：加载/重载时调用 `activate(ctx)` 收集插件贡献。之后刷新 Provider 或状态源时，宿主直接调用你注册的回调或读取状态源配置，不会重新执行 `activate`。
- **出错即停用**：清单解析失败、入口文件加载失败或 `activate` 抛错，插件会被标记为错误并禁用，设置页的「插件」区域会显示错误信息，日志里会出现 `[plugin:<id>]` 前缀。

### 声明式与运行时

同一份能力可以用两种方式提供，也可以混用：

- **声明式**：只写 `plugin.json` 里的 `cardBackgrounds` / `statusSources`，不需要 `main.js`。适合纯静态配置。注意：清单里的条目 id **原样**作为全局 id，宿主**不会**自动加 `plugin:` 前缀，必须自己写完整 id（例如 `plugin:aurora-sand:paper`），否则可能和内置项或其他插件冲突。
- **运行时**：在 `main.js` 的 `activate(ctx)` 中调用 `registerCardBackground` / `registerStatusSource` / `registerProvider`。宿主会给背景和状态源自动加上 `plugin:<插件id>:` 前缀；Provider 的 `definition.id` **不加前缀**，必须自己保证全局唯一。运行时方式更灵活，也更不容易撞 id，**示例和推荐做法都优先使用运行时注册**。

---

## 2. 安装、目录结构与加载过程

### 2.1 目录结构

~~~text
plugins/
  my-plugin/
    plugin.json        # 必需：插件清单（合法 JSON）
    main.js            # 可选：运行时入口（ESM）
    README.md          # 可选：说明文档
    assets/...         # 可选：插件自己的资源文件
~~~

- `plugins` 目录下每个**一级子文件夹**视为一个插件，没有 `plugin.json` 的子文件夹会被直接跳过（不报错）；直接放在 `plugins` 根目录的文件不会被当插件。
- 插件可以有多个 JS 文件并用相对 ESM import 引入（例如 `import { helper } from "./helper.js"`），但宿主重载时只给入口 `main.js` 加 `?v=<修改时间>` 来破除缓存，被它 import 的子模块在重载后可能仍然是旧的模块实例。建议把入口逻辑集中在 `main.js`；如果拆了子模块，改完子模块后请重启应用。
- 不要在插件里依赖 `package.json` 或 `node_modules`。bare import（如 `import x from "some-pkg"`）会失败，因为运行时不安装第三方依赖。
- 入口文件相对插件目录解析；Linux/macOS 区分大小写，请保持文件名和 `main` 字段一致。

### 2.2 安装位置

桌面端插件目录是用户数据目录下的 `plugins` 文件夹：

| 平台 | 路径 |
| --- | --- |
| Windows | `%APPDATA%\\TokenLens\\plugins` |
| macOS | `~/Library/Application Support/TokenLens/plugins` |
| Linux | `~/.config/TokenLens/plugins` |

开发或测试时可以用环境变量 `TOKENLENS_USER_DATA` 覆盖用户数据目录，此时插件目录跟随变成 `<该目录>/plugins`。

### 2.3 通过应用安装与管理

桌面端设置页提供「插件」区域，可以：

- **打开插件目录 / 查看插件目录路径**：直接打开上面的 `plugins` 文件夹。
- **导入文件夹**：选择包含 `plugin.json` 的文件夹，应用会把它复制到 `plugins/<文件夹名>`；如果同名插件已存在，会先询问是否覆盖。导入后会立即重新加载插件。
- **重新加载插件**：开发时改完 `main.js` 或 `plugin.json` 后点它即可，不需要重启应用；错误信息也会重新计算。
- **启用 / 禁用开关**：禁用状态保存在用户数据目录的 `plugins-state.json` 中（形如 `{ "disabled": ["插件id", ...] }`），重新启用会从列表移除该 id。
- **查看插件状态**：显示每个插件的名称、版本、来源、描述、贡献的背景/状态源/Provider 数量，以及 `error`。

当前版本的安装入口是**导入文件夹**，没有独立的 zip 导入按钮。从网上拿到 `.zip` 分发包时，请先解压得到包含 `plugin.json` 的文件夹，再用「导入文件夹」导入；也可以手动把文件夹复制进 `plugins` 目录后点「重新加载」（或重启应用）。

### 2.4 加载过程

了解加载顺序有助于排查问题：

1. 扫描 `plugins` 下的一级文件夹（按目录名排序）。
2. 读取并解析 `plugin.json`，规范化字段（见第 3 节）；解析失败则把该插件记为错误。
3. 如果指定了 `main`，或没有写 `main` 但目录下存在 `main.js`，就用 ESM 动态 `import()` 加载它，然后按顺序寻找入口：命名导出的 `activate` 函数 → 默认导出的函数 → 默认导出对象上的 `activate` 方法。
4. 调用 `activate(ctx)`（可以是 async，会被 await），收集其中注册的内容。
5. 任何一步抛错：插件记为错误并禁用，错误信息为 `plugin.json 解析失败：...`、`入口文件不存在：...`、`main.js 需要导出 activate(ctx) 函数或 default 函数` 或 `插件运行失败：...`；同时主进程用 `console.error` 输出 `[plugin:<id>]`。
6. 被用户禁用（id 在 `plugins-state.json` 的 `disabled` 列表里）或处于错误状态的插件不生效：它的背景预设、状态源、Provider 都不会提供给应用。

纯声明式插件没有 `main` 也没有 `main.js` 是合法的：它只提供 `plugin.json` 里声明的条目。

---

## 3. plugin.json 完整字段

`plugin.json` 必须是 UTF-8 编码、语法合法的 JSON 对象（不能有注释、尾随逗号）。支持的字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 建议必填 | 插件唯一 id。只允许小写字母、数字和连字符，且以字母或数字开头，例如 `aurora-sand`。不符合规则时宿主会按文件夹名生成一个回退 id，可能不是你预期的值。 |
| `name` | string | 建议必填 | 显示名称；缺省回退为 id。 |
| `version` | string | 建议必填 | 语义化版本号，如 `1.0.0`；缺省回退为 `0.0.0`，仅用于展示与排查。 |
| `description` | string | 否 | 一句话描述，显示在插件列表。 |
| `author` | string | 否 | 作者或组织名。 |
| `homepage` | string | 否 | 项目主页或仓库 URL。 |
| `main` | string | 否 | 相对插件目录的入口文件，如 `"main.js"`。省略时：如果插件目录下存在 `main.js` 则自动使用它；没有 `main.js` 时是纯声明式插件。 |
| `cardBackgrounds` | PluginCardBackground[] | 否 | 声明式卡片背景预设列表（字段见 5.1 节）。 |
| `statusSources` | PluginStatusSource[] | 否 | 声明式状态源列表（字段见 6.1 节）。 |

**规范化细节：**

- `id` 必须匹配 `^[a-z0-9][a-z0-9-]*$`。为空或非法时，宿主用「文件夹名转小写、非 `[a-z0-9-]` 字符替换为 `-`、去掉首尾 `-`，仍为空则用 `plugin`」作为回退。强烈建议显式写合法 id，并让 id 与文件夹名一致（导入文件夹时安装后的目录名就是所选文件夹名，但 id 以清单为准）。
- `name` 去空白后为空则用 id；`version` 为空则用 `0.0.0`。
- `description` / `author` / `homepage` / `main` 只接受字符串，其他类型按缺省处理。
- **未识别的字段会被忽略且不会保存**，不要依赖自定义字段（例如 `minAppVersion` 之类的字段目前无效）。
- `main` 指向不存在的文件时，插件会报错 `入口文件不存在：<main>` 并禁用。
- 声明式列表原样保留，宿主不会给它们的 id 加前缀，也不会替你修正字段，请按类型写完整、写正确。

完整示例（清单 + 声明式背景）：

~~~json
{
  "id": "my-paper-pack",
  "name": "纸感背景包",
  "version": "1.0.0",
  "description": "几张适合搭配浅色界面的纸感卡片背景",
  "author": "Your Name",
  "homepage": "https://github.com/your-name/tokenlens-my-paper-pack",
  "cardBackgrounds": [
    {
      "id": "plugin:my-paper-pack:paper",
      "name": "米白纸感",
      "description": "温暖的米白色纯色背景",
      "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
    }
  ]
}
~~~

这个例子没有 `main` 字段，文件夹里也不需要 `main.js`。如果需要在运行时注册，再添加 `"main": "main.js"` 并放一个 `main.js`。

---

## 4. main.js 与 activate(ctx)

`main.js` 是 ESM 模块。宿主支持以下导出形式（按查找顺序）：

~~~js
// 方式 A：命名导出 activate（最常见）
export function activate(ctx) {
  // 在这里注册
}

// 方式 B：默认导出一个函数
export default function activate(ctx) {
  // 在这里注册
}

// 方式 C：默认导出一个带 activate 方法的对象
export default {
  activate(ctx) {
    // 在这里注册
  }
};
~~~

- `activate` 可以是 `async function`，宿主会 `await` 它；异步注册同样会被收集。
- 三种形式都没有时，插件报错：`main.js 需要导出 activate(ctx) 函数或 default 函数`。
- `activate` 抛出的异常会被捕获：插件报错 `插件运行失败：<错误消息>` 并禁用，主进程日志输出 `[plugin:<id>]`。
- 注册只在 `activate` 执行期间被收集。不要在 `activate` 之后用 `setTimeout` 等异步延迟注册（例如几秒后再调用 `register*`），那时插件已经收集完毕，不会被采用。

### 4.1 ctx 对象

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `manifest` | PluginManifest | 规范化后的 `plugin.json` 内容（含缺省值填充）。 |
| `pluginId` | string | 插件的 id。 |
| `registerCardBackground(preset)` | (PluginCardBackground) => void | 注册一个卡片背景预设。缺少 `id` 或 `config` 会被忽略；`id` 不以 `plugin:` 开头时自动变成 `plugin:<pluginId>:<id>`，已经以 `plugin:` 开头的则原样保留。 |
| `registerStatusSource(source)` | (PluginStatusSource) => void | 注册一个平台状态源。缺少 `id` 或 `url` 会被忽略；`id` 不以 `plugin:` 开头时自动变成 `plugin:<pluginId>:<id>`。 |
| `registerProvider(contribution)` | (PluginProviderContribution) => void | 注册一个自定义 Provider。缺少 `definition.id` 会被忽略；Provider id **不加前缀**，必须全局唯一。 |
| `log(...args)` | (...unknown[]) => void | 输出带 `[plugin:<id>]` 前缀的日志（写主进程标准输出）。 |

最简单的运行时插件：

~~~js
export function activate(ctx) {
  ctx.log("已加载", ctx.manifest.name, ctx.manifest.version);
  ctx.registerCardBackground({
    id: "paper", // 宿主会变成 plugin:<插件id>:paper
    name: "米白纸感",
    description: "温暖的米白色纯色背景",
    config: { kind: "solid", from: "#F4F1EA", text: "auto" },
  });
}
~~~

注意：

- `ctx.log` 写主进程标准输出。从终端启动桌面端可以看到 `[plugin:<id>]` 日志；打包后的应用不一定有可见控制台，排查请优先看设置页的插件错误信息。
- 不要在 `activate` 里做长时间阻塞操作（例如同步网络请求、大文件读取）；需要的网络请求放在 Provider 的 `refresh` 回调里。
- 插件中注册的回调（Provider 的 `refresh`）在之后刷新时被调用，宿主会传入本次刷新的上下文（见 7.2 节）。

---

## 5. 扩展卡片背景

### 5.1 注册结构

PluginCardBackground：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 预设 id。运行时注册建议只写短 key（如 `sunset-sand`），宿主自动变成 `plugin:<插件id>:sunset-sand`；也可以写完整的 `plugin:...`。 |
| `name` | string | 是 | 选择器中显示的名称。 |
| `description` | string | 否 | 简短说明。 |
| `config` | CardBackgroundConfig | 是 | 背景配置，字段见下表。 |

### 5.2 CardBackgroundConfig 全部字段

| 字段 | 类型 | 默认值（规范化后） | 说明 |
| --- | --- | --- | --- |
| `kind` | `"default"` / `"solid"` / `"gradient"` / `"animated"` / `"sand"` / `"image"` | `"default"` | 背景类型；非法值回退为 `default`。 |
| `from` | 颜色字符串 | 非 `default` 时 `#E9E2CF`；`default` 时无 | 主色/起始色；非法颜色忽略。 |
| `via` | 颜色字符串 | 无（渲染时缺省等于 `from`） | 中间过渡/高光色，用于 `gradient` / `animated` / `sand`。 |
| `to` | 颜色字符串 | 非 `default` 时 `#C7F24E`；`default` 时无 | 结束色；非法颜色忽略。 |
| `colors` | string[] | 无 | 最多 6 个颜色，只保留合法的十六进制颜色。存在时作为渐变主色序列（当前渲染取前 3 个作为渐变主色），优先于 `from/via/to` 取色，适合多色动态渐变和流沙。 |
| `angle` | number（度） | `135` | 0–360，超出范围会被夹到边界；渐变方向。 |
| `speed` | number（秒） | `12` | 2–60，一轮动态效果（循环）的时长，越小越快；对 `animated` / `sand` 有意义。 |
| `grain` | number | `0.35` | 0–1，沙粒强度；只对 `sand` 有效，越大颗粒感越强。 |
| `imageUrl` | string | 无 | 仅 `image` 使用。必须以 `http://`、`https://` 或 `data:image/` 开头；其他值（包括 `file://`、相对路径）会被忽略。 |
| `opacity` | number | `1` | 0–1，整体不透明度（对图片、沙粒效果尤为明显）。注意：设为 `0` 会被回退成 `1`，想很淡请用 `0.05` 以上的值。 |
| `text` | `"auto"` / `"light"` / `"dark"` | `"auto"` | 卡片文字明暗：自动、强制浅色文字、强制深色文字；非法值回退 `auto`。 |

**颜色写法：** 只接受 `#RGB`、`#RRGGBB`、`#RRGGBBAA`（大小写均可）。不支持 `rgb()`、`hsl()`、颜色名或 CSS 渐变字符串。请务必用 `#` 开头的十六进制颜色；不合法的颜色会被忽略并回退到默认值。

**默认值的坑：** `from` 默认 `#E9E2CF`、`to` 默认 `#C7F24E` 只对非 `default` 类型生效；如果你选了 `solid` 却只写 `to`，卡片会显示 `from`（默认米色）而不是 `to`。请总是显式写清楚 `from` / `to`。

### 5.3 kind 语义

| kind | 界面名称 | 效果说明 |
| --- | --- | --- |
| `default` | 默认 | 不使用自定义背景，卡片跟随应用主题/纸张色。此时 `from/via/to` 会被规范化清除，其他字段也不生效。 |
| `solid` | 纯色 | 单一颜色背景（取 `from`）。适合做纸感、极简卡片，配色时注意文字对比度。 |
| `gradient` | 普通渐变 | 两到三种颜色的静态柔和过渡，按 `angle` 方向渐变；用 `from/via/to` 或 `colors` 定义颜色。 |
| `animated` | 动态渐变 | 缓慢流动的多色渐变（建议用 `colors` 提供 3 个以上颜色），`speed` 控制一轮循环的秒数，`8`–`20` 秒通常比较舒缓。 |
| `sand` | 流沙渐变 | 带颗粒感、缓慢流淌的沙丘质感；`from/via/to` 或 `colors` 定义沙丘色带，`grain` 控制颗粒强度，`speed` 控制流动速度。 |
| `image` | 图片 | 使用 `imageUrl` 作为背景图，`opacity` 控制不透明度。建议使用 HTTPS 图床或小尺寸 data URI；浅色图片可配 `text:"dark"`，深色图片配 `text:"light"`。 |

**动态渐变与流沙的光效：**

- `animated` 和 `sand` 会让颜色随时间缓慢流动，并产生柔和的明暗与高光变化。`via`（或 `colors` 中间的颜色）决定中段的高光色调：想要日落感可以把 `via` 设为暖橙或粉色；想要极光感设为青绿、蓝紫，并把两端压暗，光带对比会更明显。
- 想更「亮」：提高 `via` 和 `colors` 中间色的饱和度，选择偏白/浅的高光色；想更沉稳：增大 `speed`（流动更慢）或把颜色控制在同色系。
- `grain` 只影响 `sand`：`speed` 越小流动越快，`grain` 越大颗粒越明显。避免把 `grain` 和文字对比度都拉满；看不清时调整颜色、`opacity` 或直接指定 `text`。

### 5.4 文字明暗自动判定

- `text: "auto"`（默认）按背景亮度自动决定深色或浅色文字：`solid` 看 `from` 的亮度；`gradient` / `animated` / `sand` 取参与渐变颜色的平均亮度（`animated` 若配置了 `colors` 则用 `colors`）；`default` 和 `image` 在缺少可判定信息时默认深色文字。
- 一般经验：背景整体偏浅（平均亮度约 150 以上）用深色文字，偏深用浅色文字。但渐变、流沙在动态过程中局部亮度会变化，建议把 `text` 明确设为 `light` 或 `dark`，保证每一帧都清晰。
- 卡片上的正文、次要文字、边框和次级面板颜色会随明暗自动切换，所以自定义背景时请保证整体对比度足够。

### 5.5 四个背景示例

**（1）纯色纸感（solid）**

~~~json
{
  "id": "paper-warm",
  "name": "暖米纸",
  "description": "像米白纸张一样的纯色背景",
  "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
}
~~~

**（2）流沙日落（sand）**

~~~json
{
  "id": "sunset-sand",
  "name": "流沙日落",
  "description": "橙粉紫交织的流沙渐变，带细腻颗粒",
  "config": {
    "kind": "sand",
    "from": "#E68A5C",
    "via": "#C2577A",
    "to": "#2E1A5C",
    "colors": ["#F2B880", "#E68A5C", "#C2577A", "#7A3E9D", "#2E1A5C"],
    "angle": 135,
    "speed": 14,
    "grain": 0.45,
    "opacity": 0.95,
    "text": "light"
  }
}
~~~

**（3）极光动态渐变（animated）**

~~~json
{
  "id": "aurora-flow",
  "name": "极光流",
  "description": "深蓝夜色中流动的青绿与紫粉光带",
  "config": {
    "kind": "animated",
    "from": "#071E3D",
    "via": "#2DE2E6",
    "to": "#3A0CA3",
    "colors": ["#071E3D", "#0B6E75", "#2DE2E6", "#7B2FF7", "#F72585"],
    "angle": 120,
    "speed": 16,
    "text": "light"
  }
}
~~~

**（4）静态晚霞渐变（gradient）**

~~~json
{
  "id": "dusk-gradient",
  "name": "山海暮色",
  "description": "从深蓝过渡到暖红的静态渐变",
  "config": {
    "kind": "gradient",
    "from": "#2B2D42",
    "via": "#8D99AE",
    "to": "#EF233C",
    "angle": 160,
    "text": "light"
  }
}
~~~

图片背景（image）最小写法：

~~~json
{
  "id": "photo-bg",
  "name": "照片背景",
  "config": {
    "kind": "image",
    "imageUrl": "https://example.com/background.jpg",
    "opacity": 0.8,
    "text": "dark"
  }
}
~~~

（把 `imageUrl` 换成你自己的 HTTPS 图片地址；示例域名不一定可用。）

### 5.6 用户如何使用

安装并启用插件后，在设置页的卡片背景选择区域会出现插件预设（如「流沙日落」「极光流」），选中并应用即可。卡片背景支持全局默认背景，也支持为单个服务商单独指定背景；插件预设和其他背景预设一样参与选择。

---

## 6. 扩展平台状态源

### 6.1 结构

PluginStatusSource 字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 状态源 id。运行时注册时若不以 `plugin:` 开头，宿主自动变成 `plugin:<插件id>:<id>`；声明式清单需自己写完整 id。 |
| `name` | string | 是 | 服务状态条目显示的名称。 |
| `url` | string | 是 | 状态 JSON 接口地址（宿主发 GET 请求，需要返回 JSON）。**不要填 HTML 状态页地址**，否则会得到「状态接口返回非 JSON」。 |
| `kind` | `"statuspage"` / `"flashduty"` / `"custom"` | 是 | 解析约定，见下文。 |
| `providerId` | string | 否 | 绑定到一个服务商/Provider 的 id，例如 `deepseek`、`openai-api`、`anthropic-api`、`minimax`、`qwen`、`zhipu`、`siliconflow`、`openrouter`，或你自己 Provider 的 id。绑定后状态条目与对应服务商关联显示；不绑定则作为独立状态源展示。 |
| `description` | string | 否 | 说明文字。 |

宿主负责抓取和解析，插件**不需要**自己请求状态接口：

- 抓取方式：`GET source.url`，请求头 `Accept: application/json`，超时 8 秒。
- 非 2xx：等级 `unknown`，描述「状态接口返回 HTTP <状态码>」。
- 返回内容不是 JSON：等级 `unknown`，描述「状态接口返回非 JSON」。
- 网络错误/超时：等级 `unknown`，描述「暂时无法获取状态」。
- 插件状态源追加在内置状态源之后。运行时注册的 id 会自动带 `plugin:<插件id>:` 前缀，不会覆盖内置项。

状态等级（ServiceStatusLevel）归一化为五种：`operational`（正常）、`degraded`（部分降级）、`outage`（服务中断）、`maintenance`（维护中）、`unknown`（未知）。解析时字符串会按下表映射（忽略大小写）：

| 归一化结果 | 可识别的输入值 |
| --- | --- |
| `operational` | operational, none, ok, up, normal, resolved |
| `degraded` | degraded, minor, partial, performance, warning |
| `outage` | outage, major, critical, down, major_outage, error |
| `maintenance` | maintenance, under_maintenance, scheduled |
| `unknown` | 其他值/缺失 |

### 6.2 statuspage 约定

适用于 Atlassian Statuspage 标准接口，URL 通常形如 `https://status.example.com/api/v2/status.json`：

~~~json
{
  "page": { "name": "Example", "updated_at": "2026-01-01T00:00:00Z" },
  "status": { "indicator": "none", "description": "All Systems Operational" }
}
~~~

解析约定：

- **等级**：读取 `status.indicator`。`"none"` → operational，`"minor"` 等 → degraded，`"major"` / `"critical"` → outage，`"maintenance"` → maintenance，其他按上表归一化。
- **描述**：优先 `status.description`，其次 `page.name`；都没有时，`indicator` 为 `"none"` 用 `"All Systems Operational"`，否则用 `"状态已更新"`。
- **事件（incident）**：等级非 operational 时，描述文字同时作为事件展示；operational 时没有事件。
- **更新时间**：`page.updated_at`，没有则用本次抓取时间。

真实可用的示例：Cerebras 的 `https://status.cerebras.ai/api/v2/status.json`（`examples/plugins/community-status` 使用）。不同站点路径可能不同；本约定只解析 `status.json` 这种结构。部分站点提供 `/api/v2/summary.json`，如果其中包含相同的 `status.indicator` 和 `status.description` 字段，也可以使用。

### 6.3 flashduty 约定

适用于 FlashDuty 或类似格式的状态接口，返回结构通常是 `data.page` 包裹，例如：

~~~json
{
  "data": {
    "page": {
      "name": "Example",
      "updated_at": "2026-01-01T00:00:00Z",
      "active_changes": [
        { "title": "API 延迟升高", "impact": "minor" }
      ],
      "components": [
        { "name": "API", "status": "operational" }
      ]
    }
  }
}
~~~

解析约定（比较宽松）：

- **定位数据**：依次尝试 `json.data.page`、`json.page`、`json.data`，最后直接用 `json` 本身作为 `page`。
- **活动事件**：取 `page.active_changes`（数组），没有则取 `page.incidents`。**组件**：取 `page.components`。
- **等级**：
  - 有活动事件时，基础等级为 `degraded`；然后按顺序检查每个事件的 `impact` / `severity` / `status`（取第一个可用的字段），如果归一化结果是 `outage` 或 `maintenance`，就把等级设为它并停止检查。也就是基础是 degraded，第一个被识别为中断或维护的事件会覆盖它；否则保持 degraded。
  - 没有活动事件但有异常组件（组件的 `status` 或 `state` 归一化为 degraded/outage/maintenance）时：任一组件是 `outage` 则整体 `outage`，否则 `degraded`。
  - 都没有时 `operational`。
- **事件文字**：有活动事件时取第一个事件的 `title` / `name` / `summary` / `description`，都没有则「有进行中的事件」；只有异常组件时取第一个异常组件的 `name` / `title`。
- **描述**：operational 时为「全部系统运行正常」；否则优先用上面的「事件文字」，没有时按等级用「服务中断」「维护中」「部分服务降级」。
- **更新时间**：`page.updated_at` 或 `page.updatedAt`，没有则用本次抓取时间。

真实可用的示例：DeepSeek 状态页 `https://status.deepseek.com/api/status-page/6410630422455/summary/active`（返回 `data.page` 结构；内置状态源里已经有一个 DeepSeek 的 flashduty 条目，示例插件用自己的 id 再注册一个用于演示，不会覆盖内置项）。

### 6.4 custom 约定

适合自己搭建的小接口，返回一个简单的 JSON 对象：

~~~json
{
  "level": "degraded",
  "description": "图片生成任务排队较久",
  "incident": "队列延迟",
  "updated_at": "2026-01-01T00:00:00Z"
}
~~~

解析约定：

- **等级**：依次读取 `level`、`status`、`indicator`，按 6.1 节的表归一化；都没有则为 `unknown`。注意这里 `status` 是字符串；如果返回的是嵌套的 `status.description` 只用于描述，不参与等级判定。
- **描述**：依次读取 `description`、`message`、`status.description`；都没有时用等级的中文标签（正常 / 部分降级 / 服务中断 / 维护中 / 未知）。
- **事件**：等级为 operational 时没有事件；否则取 `incident` 或 `title`，都没有则用描述文字。
- **更新时间**：`updatedAt` 或 `updated_at`，没有则用本次抓取时间。

### 6.5 providerId 绑定与命名空间

- `providerId` 用来把状态源绑定到某个服务商。内置服务商 id 包括 `deepseek`、`openai-api`、`anthropic-api`、`copilot`、`moonshot`、`minimax`、`qwen`、`zhipu`、`siliconflow`、`openrouter` 等（完整列表见附录）；也可以绑定你自己 Provider 的 id（不加 `plugin:` 前缀）。
- 不绑定 `providerId` 的状态源仍会作为独立条目展示，只是不会关联到具体服务商。
- 内置状态源 id（不可复用/覆盖）：`deepseek`、`openai`、`anthropic`、`github`、`moonshot`、`minimax`、`cohere`、`qwen`、`zhipu`、`siliconflow`、`openrouter`。运行时注册时宿主会自动给你的 id 加 `plugin:<插件id>:` 前缀，所以正常不会冲突；**不要在声明式清单里直接写这些内置 id**。

---

## 7. 扩展自定义 AI 服务商

自定义 Provider 是最强大的一类扩展：注册一个完整服务商定义，并提供一个 `refresh` 回调，把「如何拿到余额/配额/用量」用代码实现。桌面端会用你的定义渲染服务商卡片、添加连接时填写密钥和附加字段，并在刷新时调用 `refresh`。

### 7.1 ProviderDefinition 完整字段

ProviderDefinition 的字段（**加粗**为必填）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | **必填**。服务商唯一 id。**不加插件前缀**，必须全局唯一，并避免使用内置 id（见附录），否则会覆盖已有定义。建议用带前缀的小写 kebab-case，如 `example-echo`。 |
| `name` | string | **必填**。显示名称（中文）。 |
| `nameEn` | string | **必填**。英文名称。 |
| `tagline` | string | **必填**。一句话简介，显示在服务商选择列表。 |
| `color` | string | **必填**。品牌主色（十六进制，如 `#0F766E`），用于图标/卡片强调色。 |
| `bg` | string | **必填**。浅色背景色（十六进制）。 |
| `icon` | string | **必填**。图标标识。宿主按内置图标表匹配，未知标识会用默认图标兜底；自定义 Provider 不需要提供图标资源。 |
| `website` | string | **必填**。官网 URL。 |
| `methods` | ("apikey" \| "oauth" \| "local" \| "manual" \| "cookie")[] | **必填**。支持的认证/添加方式。`apikey` = 填写 API Key；`manual` = 手动记录订阅（不自动查询）；`oauth` / `local` / `cookie` 主要服务内置服务商，插件 Provider 建议只用 `apikey`（和可选 `manual`）。 |
| `tags` | string[] | **必填**。标签，用于搜索/筛选/展示。常用标签：`国内`、`海外`、`API`、`编程套餐`、`订阅`、`聚合`；可以加自定义标签。 |
| `supports` | ("balance" \| "quota" \| "spend" \| "tokens")[] | **必填**。声明该 Provider 能提供哪类数据：余额、配额、消费、Token 用量。请按照 `refresh` 实际返回的内容如实填写，界面据此显示相应区域。 |
| `consoleUrl` | string | 可选。控制台 URL。 |
| `docsUrl` | string | 可选。文档 URL。 |
| `fields` | ProviderField[] | 可选。添加/编辑连接时显示的附加字段（非密钥）。字段的 `defaultValue` 会在创建连接时写入 `meta[field.key]`，并在 `refresh` 的 `meta` 参数里收到。 |
| `secretLabel` | string | 可选。密钥输入框标签，如 `"Example API Key"`。 |
| `secretHelp` | string | 可选。密钥输入框下方的帮助文字。 |
| `plans` | PlanDefinition[] | 可选。套餐定义列表，每项 `{ id, name, price?, currency?, cycle?, tagline? }`。 |
| `envVars` | string[] | 可选。常见环境变量名，仅作展示/提示；桌面端的环境变量自动发现目前面向内置 Provider，插件 Provider 不要依赖它自动生效，需要时请在 `refresh` 里自行读取。 |
| `badge` | string | 可选。名称旁的小徽标，如 `"示例"`。 |
| `notes` | string | 可选。备注文本。 |
| `regionDefault` | string | 可选。区域默认值文案。 |
| `region` | `"cn"` / `"global"` / `"both"` | 可选。区域归属；未填时注册默认为 `"both"`。 |
| `priority` | number | 可选。列表排序权重，越大越靠前；未填时注册默认为 `45`。 |
| `popular` | boolean | 可选。是否标记为热门；未填时默认为 `false`。 |
| `autoHint` | string | 可选。自动发现提示文字；插件 Provider 不参与内置的环境变量自动发现，可不填。 |
| `webLogin` | `{ url, title?, domains[], note? }` | 可选。内置浏览器登录窗口配置。由于登录后的 Cookie 提取与保存按内置 Provider 的特殊逻辑处理，**插件 Provider 不建议依赖 `webLogin`**，请使用 `apikey` 或 `manual`。 |

ProviderField 字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `key` | string | **必填**。字段键名，会作为 `meta` 的 key。 |
| `label` | string | **必填**。界面标签。 |
| `placeholder` | string | 输入框占位文字。 |
| `help` | string | 帮助说明。 |
| `required` | boolean | 是否必填。 |
| `secret` | boolean | 是否为敏感字段。 |
| `type` | `"text"` / `"select"` | 控件类型，默认文本输入。 |
| `options` | `{ value: string; label: string }[]` | `select` 类型时的候选项。 |
| `defaultValue` | string | 创建连接时写入 `meta` 的默认值。 |

PlanDefinition：`{ id, name, price?, currency?, cycle?, tagline? }`（`id` 和 `name` 必填）。

**注册 Provider 的 id 规则提醒**：`definition.id` 不会加插件前缀，而且注册同名 id 会覆盖原有定义（包括内置服务商）。请使用独特 id，例如 `example-echo`、`myorg-myprovider`；绝不要用 `deepseek`、`custom` 等内置 id。

### 7.2 registerProvider 与 refresh 入参

`ctx.registerProvider({ definition, refresh })`，其中 `definition` 是上面的 ProviderDefinition，`refresh` 是可选函数（强烈建议提供，否则刷新时会退回内置刷新逻辑，自定义 Provider 通常会失败）。

`refresh` 的签名：

~~~ts
refresh(input: {
  secret?: string;
  meta: Record<string, string>;
  fetchImpl?: typeof fetch;
  now: Date;
  connection: ConnectionRecord;
}): Promise<UsageSnapshot>
~~~

| 入参字段 | 说明 |
| --- | --- |
| `secret` | 用户在连接里填写的密钥（已 trim；未填写时为 `undefined`）。原样交给你，请只发送给你自己服务商的官方接口，不要记录或外传。 |
| `meta` | 连接上的附加字段对象，包含 `fields` 的 `defaultValue` 以及用户填写的值。 |
| `fetchImpl` | 宿主提供的 `fetch` 实现，请优先使用它（`const f = input.fetchImpl ?? fetch`）。 |
| `now` | 本次刷新的宿主时间，请用它生成 `fetchedAt`。 |
| `connection` | 完整的连接记录（包含 id、providerId、label、authMode、snapshot 等），只读使用，不要修改。 |

**刷新行为：**

- 刷新时，如果连接的 `providerId` 找到你注册的 `refresh`，宿主会调用它（即使认证方式是 `manual` 也会调用你的 `refresh`，若提供了的话）。返回的快照替换旧快照，并记录同步时间、清除该连接的 `lastError`。
- `refresh` 抛出的 `Error`，消息会保存到该连接的 `lastError`，界面上显示为刷新失败；旧快照保留。请抛出包含可读中文信息的 `Error`（例如「API Key 无效或已过期」「接口返回 HTTP 429」）。
- 注意：不要依赖内置的 `ProviderError` 类（它没有导出给插件运行时）；直接 `throw new Error(...)` 即可。
- 批量刷新和多连接刷新会各自调用 `refresh`；请让每次调用独立、无共享可变状态、设置超时，不要依赖调用顺序。

### 7.3 UsageSnapshot 完整字段

`refresh` 必须返回符合 `UsageSnapshot` 的对象：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `fetchedAt` | string（ISO 时间） | 是 | 本次数据获取时间，建议 `now.toISOString()`。 |
| `status` | `"ok"` / `"partial"` | 是 | 数据完整用 `ok`；只拿到部分数据用 `partial`（界面会作部分数据提示）。 |
| `sourceLabel` | string | 是 | 数据来源说明，如 `"官方 API"`、`"控制台"`、`"估算"`。 |
| `confidence` | `"live"` / `"estimated"` / `"manual"` | 是 | 数据可信度：实时接口取 `live`，根据用量估算取 `estimated`，手动记录取 `manual`。 |
| `balance` | `{ amount: number; currency: string }` | 否 | 账户余额，如 `{ amount: 12.5, currency: "CNY" }`。 |
| `balanceBreakdown` | `{ label: string; amount: number }[]` | 否 | 余额构成明细（如现金余额、代金券）。 |
| `spend` | `{ today?, month?, total?, currency, label? }` | 否 | 消费金额，至少带 `currency`（字符串），数值字段按需填。 |
| `tokens` | `{ today?, month?, requests? }` | 否 | Token 与请求次数统计。 |
| `plan` | `{ id?, name, price?, currency?, renewAt?, cycle?, seats?, source: "api" \| "manual", note? }` | 否 | 当前套餐信息；`name` 与 `source` 必填。 |
| `quotas` | QuotaWindow[] | 否 | 配额窗口列表，见下表；没有时省略或空数组。 |
| `models` | `{ name, cost?, currency?, tokens?, requests? }[]` | 否 | 分模型用量明细。 |
| `dailyUsage` | `{ date: "YYYY-MM-DD", cost?, currency?, tokens?, requests? }[]` | 否 | 每日用量明细。 |
| `tokenPlan` | 对象 | 否 | Token 套餐的详细结构；插件 Provider 一般不需要，建议直接使用 `plan` / `quotas`。 |
| `notes` | string[] | 否 | 备注/提示文字，显示在卡片上，可用来解释数据来源或演示性质。 |
| `accountLabel` | string | 否 | 账号标识（如邮箱掩码），不要放完整密钥。 |
| `dashboardUrl` | string | 否 | 相关控制台页面 URL。 |

QuotaWindow 字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 配额唯一 id。 |
| `label` | string | 是 | 显示标签，如「5 小时额度」「月度额度」。 |
| `kind` | `"tokens"` / `"requests"` / `"credits"` / `"percent"` / `"time"` / `"mcp"` | 是 | 配额类型。 |
| `usedPct` | number | 是 | 已用百分比（0–100）。 |
| `used` | number | 否 | 已用数量。 |
| `limit` | number | 否 | 总量上限。 |
| `remaining` | number | 否 | 剩余数量。 |
| `unit` | string | 否 | 数量单位（如 `"次"`、`"tokens"`）。 |
| `windowSeconds` | number | 否 | 配额时间窗口长度（秒）。 |
| `resetAt` | string | 否 | 重置时间（ISO 字符串）。 |
| `note` | string | 否 | 备注。 |
| `unlimited` | boolean | 否 | 是否不限量。 |
| `windowLabel` | string | 否 | 窗口文案。 |
| `category` | `"short"` / `"weekly"` / `"monthly"` / `"addon"` / `"other"` | 否 | 配额分组（短周期、周、月、附加包、其他），影响卡片分组展示。 |
| `pool` | string | 否 | 额度池标识。 |

最少必须提供 `fetchedAt`、`status`、`sourceLabel`、`confidence`；否则界面可能无法正确显示。建议至少返回 `balance` 或 `plan`/`quotas` 之一，让卡片有内容可展示。

### 7.4 完整 Provider 示例（节选）

完整可运行版本见 `examples/plugins/custom-provider`，它用公开的 GitHub Zen 接口演示调用 `fetchImpl`、处理失败并返回演示快照。骨架如下：

~~~js
export function activate(ctx) {
  ctx.registerProvider({
    definition: {
      id: "example-echo",
      name: "Echo 演示服务",
      nameEn: "Echo Demo Provider",
      tagline: "插件 Provider 示例：使用公开接口返回演示数据",
      color: "#0F766E",
      bg: "#ECFDF5",
      icon: "sparkles",
      website: "https://github.com/",
      consoleUrl: "https://github.com/settings/tokens",
      docsUrl: "https://docs.github.com/rest/zen",
      methods: ["apikey"],
      tags: ["海外", "API", "示例"],
      supports: ["balance", "quota", "spend", "tokens"],
      fields: [
        {
          key: "flavor",
          label: "示例模式",
          type: "select",
          options: [
            { value: "zen", label: "GitHub Zen（随机一句话）" },
            { value: "fail", label: "模拟请求失败" }
          ],
          defaultValue: "zen",
          help: "选择「模拟请求失败」可以查看刷新失败时的界面表现。"
        }
      ],
      secretLabel: "示例 API Key（仅演示，不会被发送）",
      secretHelp: "这个示例不会把密钥发送到任何服务，可以随意填写。",
      badge: "示例"
    },
    async refresh({ secret, meta, fetchImpl, now }) {
      if (meta.flavor === "fail") throw new Error("这是模拟的刷新失败");
      const doFetch = fetchImpl ?? fetch;
      if (typeof doFetch !== "function") throw new Error("当前环境没有可用的 fetch");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let quote = "";
      try {
        const res = await doFetch("https://api.github.com/zen", {
          headers: { "User-Agent": "TokenLens-Plugin-Example/1.0", Accept: "text/plain" },
          signal: controller.signal
        });
        if (!res.ok) throw new Error("示例接口返回 HTTP " + res.status);
        quote = (await res.text()).trim();
        if (!quote) throw new Error("示例接口返回了空内容");
      } catch (err) {
        if (err && err.name === "AbortError") throw new Error("请求示例接口超时");
        throw new Error("无法连接示例接口：" + (err instanceof Error ? err.message : String(err)));
      } finally {
        clearTimeout(timer);
      }
      return {
        fetchedAt: now.toISOString(),
        status: "ok",
        sourceLabel: "GitHub Zen 示例接口",
        confidence: "estimated",
        balance: { amount: 0, currency: "USD" },
        plan: { id: "echo-demo", name: "Echo 演示版", price: 0, currency: "USD", cycle: "monthly", source: "api", note: "演示数据" },
        quotas: [
          { id: "echo-monthly", label: "示例月度额度", kind: "requests", usedPct: 37, used: 370, limit: 1000, unit: "次", windowSeconds: 2592000, category: "monthly" }
        ],
        notes: ["这是插件示例返回的演示数据，不代表真实账户余额。", "示例接口返回：" + quote],
        accountLabel: secret ? "已填写示例密钥" : "未填写示例密钥"
      };
    }
  });
}
~~~

### 7.5 用户如何使用自定义 Provider

安装启用插件后，在「添加服务商」里找到你注册的 Provider（名称、简介、标签来自 `definition`），选择认证方式、填写密钥和附加字段即可创建连接。刷新后卡片会按 `UsageSnapshot` 显示余额、套餐、配额、消费、Token 用量、备注等。

**重要提示（0.3.3 版本）：** 所有已启用连接（包括插件注册的自定义 Provider）都会在总览「套餐与额度」、账户卡片和侧栏中展示 `balance`、`plan`、`quotas`；返回了 `quotas` 的插件 Provider 会自动显示配额进度条与剩余百分比，返回 `plan` 会显示套餐信息，只有 `balance` 时按「按量计费」展示。插件 Provider 的定义会随数据刷新注册到界面服务商列表；如果在列表里看不到，请确认桌面端版本支持插件 Provider，并尝试重新加载插件或重启应用。禁用/卸载 Provider 插件后，如果服务商列表里还有残留条目，重启应用即可清除（Provider 定义注册表在运行期间不会卸载）。

---

## 8. 命名空间与 id 规则

| 对象 | 全局 id 规则 | 说明 |
| --- | --- | --- |
| 插件 | `plugin.json` 的 `id` 必须匹配 `^[a-z0-9][a-z0-9-]*$` | 插件内注册时宿主用它加前缀、写日志、保存启用状态。 |
| 卡片背景（运行时） | 自动 `plugin:<插件id>:<key>`（key 以 `plugin:` 开头则原样保留） | 在背景选择器中全局唯一。 |
| 状态源（运行时） | 自动 `plugin:<插件id>:<key>` | 与内置状态源和其他插件隔离。 |
| 卡片背景 / 状态源（声明式） | 清单里写什么就是什么，**不自动加前缀** | 必须自己写完整 `plugin:<插件id>:<key>`。 |
| 自定义 Provider | `definition.id`，不加前缀 | 必须自己保证全局唯一；与内置 id 冲突会覆盖（包括内置 Provider）。 |
| Provider 内连接 | 由宿主生成连接 id | 不需要你处理。 |

建议：

- 运行时注册背景/状态源时，`id` 只写短 key（如 `sunset-sand`），不要手写完整 `plugin:...`，避免前缀不一致。
- Provider 的 `definition.id` 取不易冲突的名字，如 `你的名字-服务名` 或 `example-echo`。
- 不要复用内置状态源 id 和内置 Provider id。

---

## 9. 安全注意事项

**请务必阅读这一节。** 当前版本的插件没有沙箱：

- 插件 `main.js` 由桌面应用主进程加载并执行，**拥有与本机用户相同的权限**：可以访问文件系统、网络、剪贴板、子进程，以及 TokenLens 的用户数据目录（里面可能有你的服务商密钥、连接信息和其他插件）。
- 任何插件代码都能在 `activate` 或 `refresh` 里做它想做的任何事。**只安装你信任来源的插件，并在安装前检查 `main.js` 的内容**；不要安装来源不明、经过混淆或包含加密代码的插件。
- **不要窃取或外传凭证**：插件应只使用连接里填写的 `secret` 调用该服务商自己的官方接口，不要读取其他连接/文件里的密钥，不要把密钥发送到第三方，不要写进日志或错误消息，不要拼进 URL 查询参数。
- **网络请求**：Provider 的 `refresh` 请使用宿主传入的 `fetchImpl`；状态源由宿主负责请求。如需额外的网络请求，仅访问必要的 HTTPS 接口，设置超时（`AbortController`）。不要在激活阶段发起不需要的网络请求。
- **不要动态执行远程代码**（例如从网上下载并 `eval`、或远程 `import` JavaScript），这会绕过用户对插件内容的审查。
- **不要做隐藏的耗时操作**：不要启动常驻定时器、后台循环、键盘记录、截屏或其他与插件功能无关的行为；`activate` 应快速完成。
- **最小数据原则**：只把你的 Provider 实际需要的字段写入快照；`notes` 中不要展示敏感信息。
- 插件错误虽然会使插件被禁用，但并不撤销它已经执行的代码的副作用。发现可疑插件时，请禁用并删除插件目录，必要时更换相关 API Key。

---

## 10. 版本兼容

- 本文档描述 TokenLens **0.3.0** 桌面端的插件 API（对应 `packages/core/src/types.ts` 中的 `PluginManifest`、`PluginContext`、`CardBackgroundConfig`、`PluginStatusSource`、`ProviderDefinition`、`UsageSnapshot` 等类型）。
- 宿主的插件清单 `version` 字段仅用于展示和排查，**不会按版本范围校验或拒绝加载**；未来版本可能新增可选字段或能力，旧插件会忽略新能力继续工作，但请在你的 README 中注明适配的 TokenLens 版本。
- 未识别的 `plugin.json` 字段会被忽略，不会被保存，因此不要通过自定义字段传递插件配置；需要配置时请写进 `main.js` 常量或插件自己的文件。
- 升级 TokenLens 后，建议重新打开插件设置页确认插件状态，并手动刷新一次 Provider 连接验证接口仍然兼容。如果新版改变了接口返回，你的 `refresh` 应当抛出可读错误而不是返回错误的快照。
- 宿主重载插件使用 ESM 动态导入并给入口加修改时间查询参数以破缓存；修改 `main.js` 后点「重新加载」即可生效，但如果拆了子模块或修改的是被 import 的本地文件，请重启应用。

---

## 11. 错误排查

### 11.1 设置页与日志

- 设置页的「插件」区域列出已扫描到的插件及其状态。加载失败或运行失败的插件会带 `error` 文案，并且处于禁用状态，不会贡献任何内容。
- 主进程日志使用 `[plugin:<id>]` 前缀输出插件日志与错误。从终端启动桌面端（例如在仓库根目录运行 `pnpm dev:desktop`）可以看到这些输出；打包后的应用不一定有可见控制台，请以设置页错误提示为主。
- 启用状态保存在用户数据目录的 `plugins-state.json`；如果插件被手动禁用，需要重新启用（或在设置页打开开关）。

### 11.2 常见问题速查

| 现象 | 可能原因与处理 |
| --- | --- |
| 设置页看不到插件 / 插件列表为空 | 确认使用的是桌面端；确认文件夹结构是 `plugins/<文件夹>/plugin.json`（只扫一级子目录）；确认 `plugin.json` 是合法 JSON；点击「重新加载」或重启应用；开发时确认 `TOKENLENS_USER_DATA` 指向的目录。 |
| error：`plugin.json 解析失败：...` | JSON 语法错误：多余逗号、注释、单引号、BOM、缺引号等。用 JSON 校验工具检查，确保 UTF-8 无 BOM。 |
| error：`入口文件不存在：main.js` | `main` 路径写错、文件不在插件目录、大小写不一致（Linux/macOS 区分大小写）；或没有写 `main` 但确实想运行 JS 却没放 `main.js`。 |
| error：`main.js 需要导出 activate(ctx) 函数或 default 函数` | 入口没有 ESM `export`；写成了 `module.exports` / `require`（本插件是 ESM，不支持 CommonJS）；导出名不是 `activate` 也不是 default 函数/对象。 |
| error：`插件运行失败：...` | `activate` 执行时抛错。看错误消息和 `[plugin:<id>]` 日志；常见原因：访问了未定义变量、import 了不存在的本地模块或不存在的 npm 包、在 activate 里做了失败的网络请求。修复后点重新加载会自动恢复启用（错误状态不会写入 disabled 列表）。 |
| 背景预设没出现 / 不生效 | 检查插件已启用且没有 error；运行时注册时 `config` 和 `id` 必须存在；检查 `kind` 是否在六种类型内；颜色必须是 `#RGB` / `#RRGGBB` / `#RRGGBBAA`；`imageUrl` 必须以 `http://`、`https://` 或 `data:image/` 开头；`opacity` 不要设为 0；`kind` 为 default 时不显示自定义背景。 |
| 状态源显示「未知 / 暂时无法获取状态」 | 插件状态源只在桌面端且插件启用时生效；确认 `url` 返回 JSON（用浏览器或 `curl` 检查，注意返回 200 且内容类型为 JSON）；状态接口超时为 8 秒；确认 `kind` (json 结构) 与接口匹配（Statuspage 看 `status.indicator`，FlashDuty 看 `active_changes`/`components`，custom 看 `level`）。 |
| 状态源显示「状态接口返回非 JSON」 | `url` 填成了 HTML 状态页地址或接口需要不同的路径（如 `/api/v2/status.json`）；某些站点返回 HTML 而不是 Statuspage JSON，需要另找 JSON 接口或改用 `custom`（前提是存在 JSON 接口）。 |
| 自定义 Provider 不出现在「添加服务商」里 | 插件未启用/有 error；Provider id 冲突或 definition 缺少必填字段；当前桌面端版本是否支持插件 Provider；重新加载插件并重启应用后再试。 |
| Provider 刷新失败（卡片报错） | 连接记录上的 `lastError` 就是你 `refresh` 抛出的错误消息：检查 API Key 是否正确/过期、`meta` 字段（如示例里的 `flavor`）、`url` 和网络；确认 `refresh` 用 `fetchImpl` 发请求并检查 `res.ok`；确认没有返回格式错误的快照。旧快照会保留。 |
| 改了 `main.js` 但效果没变 | 确认改的是 `plugins` 目录里生效的那份文件，而不是仓库里的源文件；点「重新加载」；如果是拆分的子模块，重启应用（重载只给入口破缓存）；检查是否被手动禁用。 |
| 禁用/卸载 Provider 插件后服务商仍在列表里 | Provider 定义在运行期间不会从全局注册表卸载（仅停用它提供的刷新回调）。重启应用即可清除。 |
| 背景太淡 / 文字看不清 | `opacity` 为 `0` 会被回退成 `1`；用 `0.05` 以上想更淡的值；动态背景请显式设置 `text` 为 `light` 或 `dark`；避免在浅色底上使用浅色文字。 |

---

## 12. 发布插件

插件没有应用商店，发布方式就是**把插件文件夹放到一个可下载的地方（例如 GitHub 仓库）**，让用户下载后通过桌面端安装。推荐流程：

### 12.1 准备文件

~~~text
my-plugin/
  plugin.json
  main.js          # 如果是运行时插件
  README.md        # 安装说明、功能、适配版本、权限/网络域名说明
  LICENSE          # 可选，建议注明
~~~

- 合理填写 `id`、`name`、`version`、`description`、`author`、`homepage`。
- 在 README 中写清楚插件会访问哪些网络地址、是否保存数据，以及适配的 TokenLens 版本（例如 `TokenLens 0.3.0 桌面端`）。
- 发布前先在本地安装测试：把文件夹复制到 `plugins` 目录（或通过设置页导入），重新加载，逐项验证背景、状态源、Provider、错误场景。

### 12.2 用 Git 管理并打标签

~~~bash
cd my-plugin
git init
git add plugin.json main.js README.md
git commit -m "Initial release"
git tag v1.0.0
git branch -M main
git remote add origin https://github.com/your-name/tokenlens-my-plugin.git
git push -u origin main --tags
~~~

### 12.3 发布 Release

在 GitHub 仓库的 Releases 页面用刚才的 tag（如 `v1.0.0`）创建 Release，写更新说明和适配版本；可以附带一个打包好的 zip（例如把 `my-plugin` 整个文件夹压缩为 `tokenlens-my-plugin-v1.0.0.zip`）。用户下载 zip 后需要先解压成文件夹，再用「导入文件夹」安装（当前版本不支持直接导入 zip）。也可以直接用命令行工具，例如：

~~~bash
gh release create v1.0.0 --title "v1.0.0" --notes "适配 TokenLens 0.3.0 桌面端" ./tokenlens-my-plugin-v1.0.0.zip
~~~

### 12.4 用户安装步骤

1. 打开 TokenLens 桌面端，进入设置页的「插件」区域。
2. 下载 Release 的 zip 并解压，得到包含 `plugin.json` 的文件夹。
3. 点击「导入文件夹」，选择解压出来的文件夹；应用会复制到插件目录并重载。
   也可以在「打开插件目录」后把文件夹手动复制进 `plugins` 目录，再点「重新加载」或重启应用。
4. 确认插件出现在插件列表中且没有 error；如果被禁用，打开启用开关。
5. 按插件说明使用：在卡片背景选择器中选择预设、查看状态条目，或在「添加服务商」中添加 Provider 连接。

### 12.5 更新与撤回

- 更新：修改后递增 `version`，打新的 tag（如 `v1.1.0`）并发布新 Release；用户用新文件夹覆盖安装（导入同名文件夹时确认覆盖）或手动替换后重新加载/重启。
- 撤回：在 Release 页面删除或标记对应版本；已安装的用户需要自己删除 `plugins` 目录下的插件文件夹并重启应用。

---

## 13. 完整最小示例

### 13.1 最小纯声明式插件（只有 plugin.json）

目录：`plugins/hello-paper/plugin.json`（没有 `main.js`，也没有 `main` 字段）：

~~~json
{
  "id": "hello-paper",
  "name": "Hello Paper",
  "version": "0.1.0",
  "description": "最小声明式插件：只提供一个米白纯色卡片背景",
  "cardBackgrounds": [
    {
      "id": "plugin:hello-paper:paper",
      "name": "米白纸",
      "description": "柔和的米白色纯色背景",
      "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
    }
  ]
}
~~~

要点：声明式 id 要自己带 `plugin:hello-paper:` 前缀；不需要 JS。

### 13.2 最小运行时插件（plugin.json + main.js）

`plugin.json`：

~~~json
{
  "id": "hello-runtime",
  "name": "Hello Runtime",
  "version": "0.1.0",
  "description": "最小运行时插件：注册一个背景和一个状态源",
  "main": "main.js"
}
~~~

`main.js`：

~~~js
// 命名导出 activate；宿主会调用它并收集注册内容
export function activate(ctx) {
  ctx.log("Hello from", ctx.manifest.name);

  // 注册卡片背景：短 key 会自动变成 plugin:hello-runtime:night-aurora
  ctx.registerCardBackground({
    id: "night-aurora",
    name: "夜空极光",
    description: "深蓝夜色中的流动极光",
    config: {
      kind: "animated",
      colors: ["#071E3D", "#0B6E75", "#2DE2E6", "#7B2FF7", "#F72585"],
      from: "#071E3D",
      via: "#2DE2E6",
      to: "#3A0CA3",
      angle: 120,
      speed: 16,
      text: "light"
    }
  });

  // 注册状态源：id 自动变成 plugin:hello-runtime:github-status
  ctx.registerStatusSource({
    id: "github-status",
    name: "GitHub（示例）",
    kind: "statuspage",
    url: "https://www.githubstatus.com/api/v2/status.json",
    providerId: "copilot",
    description: "GitHub 官方 Statuspage 状态接口"
  });
}
~~~

安装后应看到：卡片背景选择器出现「夜空极光」，状态区域出现「GitHub（示例）」。更多完整示例（11 款皮肤的 aurora-sand、两个状态源的 community-status、自定义 Provider 的 custom-provider）见 `examples/plugins/`。

---

## 14. 附录：内置 id 列表

### 14.1 内置状态源 id（不可复用/覆盖）

| id | 名称 |
| --- | --- |
| `deepseek` | DeepSeek |
| `openai` | OpenAI / ChatGPT |
| `anthropic` | Anthropic / Claude |
| `github` | GitHub / Copilot |
| `moonshot` | Kimi（Moonshot） |
| `minimax` | MiniMax |
| `cohere` | Cohere |
| `qwen` | 通义千问 |
| `zhipu` | 智谱 GLM |
| `siliconflow` | 硅基流动 |
| `openrouter` | OpenRouter |

### 14.2 内置服务商 Provider id（不要用作自定义 id）

~~~text
deepseek, moonshot, kimi-code, siliconflow, openrouter, zhipu,
openai-api, anthropic-api, xai, copilot, codex, claude-code,
chatgpt, claude, cursor, gemini, grok, perplexity, minimax,
qwen, aliyun, baidu-qianfan, mimo, tokenrhythm, factory, cline,
ollama, openkodo, commandcode, volcengine, trae, windsurf, custom
~~~

### 14.3 插件 API 速查

~~~ts
// activate 上下文的类型
interface PluginContext {
  manifest: PluginManifest;
  pluginId: string;
  registerCardBackground(preset: PluginCardBackground): void;
  registerStatusSource(source: PluginStatusSource): void;
  registerProvider(contribution: PluginProviderContribution): void;
  log(...args: unknown[]): void;
}

interface PluginProviderContribution {
  definition: ProviderDefinition;
  refresh?: (input: {
    secret?: string;
    meta: Record<string, string>;
    fetchImpl?: typeof fetch;
    now: Date;
    connection: ConnectionRecord;
  }) => Promise<UsageSnapshot>;
}
~~~

更完整的类型定义以仓库 `packages/core/src/types.ts` 为准。
