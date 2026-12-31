// 社区状态源示例：演示通过 registerStatusSource 注册 Statuspage 与 FlashDuty 两种状态源。
// 宿主会负责请求 source.url 并按 kind 解析；这里只提供元数据。
// 运行时注册的 id 会自动加上 plugin:community-status: 前缀，不会覆盖内置状态源。
export function activate(ctx) {
  // 1) Statuspage 示例：Cerebras 官方状态接口，返回 { status: { indicator, description }, page: { ... } }
  ctx.registerStatusSource({
    id: "cerebras",
    name: "Cerebras",
    kind: "statuspage",
    url: "https://status.cerebras.ai/api/v2/status.json",
    description: "Cerebras AI 云平台状态（Statuspage API v2）"
  });

  // 2) FlashDuty 示例：DeepSeek 状态页的 active summary，返回 { data: { page: { active_changes, components, ... } } }
  // providerId: "deepseek" 绑定到内置 DeepSeek 服务商；内置状态源里已经有一个 deepseek，
  // 但这个插件条目使用独立 id（plugin:community-status:deepseek-flashduty），只作为 FlashDuty 解析演示。
  ctx.registerStatusSource({
    id: "deepseek-flashduty",
    name: "DeepSeek（FlashDuty 示例）",
    kind: "flashduty",
    url: "https://status.deepseek.com/api/status-page/6410630422455/summary/active",
    providerId: "deepseek",
    description: "DeepSeek 状态页 active summary（FlashDuty 结构）；本条目仅用于演示 FlashDuty 解析，不会覆盖内置 DeepSeek 状态源"
  });

  ctx.log("注册状态源：Cerebras（Statuspage）、DeepSeek（FlashDuty 示例）");
}
