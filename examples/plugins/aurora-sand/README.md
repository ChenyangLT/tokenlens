# aurora-sand —— 极光流沙背景包

演示插件如何通过**声明式清单**和**运行时 `ctx.registerCardBackground()`** 两种方式注册卡片背景。安装后会在卡片背景选择器里出现 3 个预设：

| 预设 | 最终 id | kind | 注册方式 | 关键参数 |
| --- | --- | --- | --- | --- |
| 暖米纸 | `plugin:aurora-sand:paper-warm` | `solid` | `plugin.json` 的 `cardBackgrounds`（声明式） | `from: #F4F1EA`、`text: auto` |
| 流沙日落 | `plugin:aurora-sand:sunset-sand` | `sand` | `main.js` 运行时注册 | 5 个渐变色、`speed: 14`、`grain: 0.45`、`text: light` |
| 极光流 | `plugin:aurora-sand:aurora-flow` | `animated` | `main.js` 运行时注册 | 5 个渐变色、`speed: 16`、`text: light` |

## 文件说明

- `plugin.json`：插件清单。`id` 为 `aurora-sand`，`main` 指向 `main.js`，并在 `cardBackgrounds` 里声明了「暖米纸」（注意声明式 id 要自己写完整前缀）。
- `main.js`：ESM 模块，命名导出 `activate(ctx)`，调用 `ctx.registerCardBackground()` 注册另外两个动态背景。不依赖任何第三方包，也不需要打包。

## 安装与测试

1. 启动 TokenLens 桌面端（当前 0.3.0 桌面端才加载插件）。
2. 进入设置页的「插件」区域，点击「导入文件夹」，选择本目录 `examples/plugins/aurora-sand`（或者先把整个 `aurora-sand` 文件夹复制到插件目录，再点「重新加载」）。
   - Windows 插件目录：`%APPDATA%\\TokenLens\\plugins`
   - macOS：`~/Library/Application Support/TokenLens/plugins`
   - Linux：`~/.config/TokenLens/plugins`
3. 确认列表中出现「极光流沙背景包」，版本 `1.0.0`，且没有 error；如果被禁用请打开开关。
4. 打开卡片背景选择区域，应该能看到「暖米纸」「流沙日落」「极光流」三个预设；选中并应用，在卡片上观察效果。
5. 可选：从终端启动桌面端（`pnpm dev:desktop`），会看到 `[plugin:aurora-sand] 注册运行时背景：流沙日落、极光流` 日志。

## 修改建议

- `speed` 是动态效果一轮循环的秒数（2–60，越小越快）；`grain` 是沙粒强度（0–1）；`angle` 是渐变角度（0–360）。
- `colors` 最多 6 个任意合法十六进制颜色，当前渲染取前 3 个作为渐变主色；`from/via/to` 参与自动文字亮度判断和兜底取色，建议与 `colors` 的首、中、尾保持一致。
- 颜色只接受 `#RGB` / `#RRGGBB` / `#RRGGBBAA`，否则会被忽略并回退默认值。
- `text` 可以是 `auto` / `light` / `dark`；动态背景建议显式指定以保证每一帧文字清晰。
- 想看纯运行时注册：删掉 `plugin.json` 里的 `cardBackgrounds` 字段，把「暖米纸」也改成 `ctx.registerCardBackground({ id: "paper-warm", ... })` 即可（运行时 id 只用写 `paper-warm`）。
- 修改 `main.js` 后在设置页点「重新加载」即可生效，不需要重启应用。

适合 TokenLens 0.3.0 桌面端。