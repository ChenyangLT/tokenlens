# aurora-sand —— Aurora 皮肤工坊（卡片皮肤插件 v2）

官方示例皮肤包：共 **11 款卡片背景**，覆盖纯色 / 普通渐变 / 动态渐变 / 流沙渐变全部静态渲染类型，演示「声明式清单 + 运行时注册」混合写法。所有颜色内置，无需联网。

| 预设 | 最终 id | kind | 注册方式 |
| --- | --- | --- | --- |
| 暖米纸 | `plugin:aurora-sand:paper-warm` | `solid` | `plugin.json` 声明式 |
| 墨夜哑光 | `plugin:aurora-sand:ink-night` | `solid` | `plugin.json` 声明式 |
| 桃色晨光 | `plugin:aurora-sand:peach-dawn` | `gradient` | `plugin.json` 声明式 |
| 湖雾青 | `plugin:aurora-sand:mist-lake` | `gradient` | `plugin.json` 声明式 |
| 极光流 | `plugin:aurora-sand:aurora-flow` | `animated` | `main.js` 运行时 |
| 熔金 | `plugin:aurora-sand:molten-gold` | `animated` | `main.js` 运行时 |
| 霓虹夜行 | `plugin:aurora-sand:neon-night` | `animated` | `main.js` 运行时 |
| 深海波光 | `plugin:aurora-sand:deep-ocean` | `animated` | `main.js` 运行时 |
| 流沙日落 | `plugin:aurora-sand:sunset-sand` | `sand` | `main.js` 运行时 |
| 樱砂 | `plugin:aurora-sand:sakura-sand` | `sand` | `main.js` 运行时 |
| 松林晨雾 | `plugin:aurora-sand:pine-sand` | `sand` | `main.js` 运行时 |

## 文件说明

- `plugin.json`：清单。`id` 为 `aurora-sand`，声明 4 款静态皮肤（注意声明式条目要自带 `plugin:aurora-sand:` 完整前缀）。
- `main.js`：ESM 模块，导出 `activate(ctx)` 注册 7 款动态皮肤（短 key 即可，宿主自动加前缀），并导出空的 `deactivate()`。

## 安装与测试

1. 启动 TokenLens 桌面端（0.3.0+ 才支持插件）。
2. 设置页 →「插件」→「从文件夹安装」，选择本目录 `examples/plugins/aurora-sand`；或把整个文件夹复制到插件目录后点「重新加载」。
   - Windows：`%APPDATA%\TokenLens\plugins`
   - macOS：`~/Library/Application Support/TokenLens/plugins`
   - Linux：`~/.config/TokenLens/plugins`
3. 插件列表出现「Aurora 皮肤工坊 2.0.0」且无报错。
4. 设置页 →「卡片背景」→ 预设行出现 11 个带绿框的插件预设；点选即全局生效，账户卡、桌面浮窗同步换肤。
5. 可切换「应用范围」为某个服务商做单独皮肤；「恢复默认」清除。

## 改色速查

- `speed`：动态一轮循环秒数（2–60，越小越快）；60 ≈ 静止。
- `grain`：流沙颗粒强度（0–1）。
- `colors`：最多 6 个 `#RRGGBB`；渲染取前 4–5 个作主色，`from/via/to` 参与文字亮度判断，建议与 colors 首/中/尾一致。
- `text`：动态背景建议显式 `light`/`dark`，避免 `auto` 在明暗帧间翻转。
- 改完 `main.js` 在设置页点「重新加载」即可生效，无需重启。
