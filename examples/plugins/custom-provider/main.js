// 自定义服务商示例：注册 Provider id 为 example-echo 的服务商。
// 说明：
// - Provider 的 definition.id 不会加插件前缀，必须全局唯一；这里用 example-echo，避免覆盖任何内置 id。
// - refresh 使用宿主传入的 fetchImpl 调用公开的 GitHub Zen 接口，失败时抛出带中文说明的 Error（宿主会保存到连接的 lastError）。
// - 这是一个机制演示：返回的数据是示例数据，confidence 标记为 "estimated"，不代表任何真实账户余额。

const ZEN_URL = "https://api.github.com/zen";
const REQUEST_TIMEOUT_MS = 10000;

export function activate(ctx) {
  ctx.log("注册自定义 Provider：example-echo");

  ctx.registerProvider({
    definition: {
      id: "example-echo",
      name: "Echo 演示服务",
      nameEn: "Echo Demo Provider",
      tagline: "插件 Provider 示例：调用公开接口并返回演示快照",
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
          help: "选择「模拟请求失败」可以查看 refresh 抛错时卡片如何展示错误。"
        }
      ],
      plans: [
        {
          id: "echo-demo",
          name: "Echo 演示版",
          price: 0,
          currency: "USD",
          cycle: "monthly",
          tagline: "示例套餐，不产生真实费用"
        }
      ],
      secretLabel: "示例 API Key（仅演示，不会被发送）",
      secretHelp: "这个示例不会把密钥发送到任何服务，可以随意填写，例如 demo-key。",
      badge: "示例",
      notes: "插件 Provider 示例：数据来自公开接口，仅用于演示，不代表真实账单。",
      region: "global",
      priority: 45,
      popular: false
    },

    async refresh({ secret, meta, fetchImpl, now, connection }) {
      // 演示失败路径：创建连接时把「示例模式」选为 fail，或用 meta.flavor = "fail" 触发。
      if (meta && meta.flavor === "fail") {
        throw new Error("这是模拟的刷新失败（示例模式选择了 fail）");
      }

      const doFetch = fetchImpl ?? fetch;
      if (typeof doFetch !== "function") {
        throw new Error("当前环境没有可用的 fetch 实现");
      }

      // 使用传入的 fetchImpl 调用公开示例接口，并设置 10 秒超时。
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let quote = "";

      try {
        const res = await doFetch(ZEN_URL, {
          method: "GET",
          headers: {
            "User-Agent": "TokenLens-Plugin-Example/1.0",
            "Accept": "text/plain"
          },
          signal: controller.signal
        });
        if (!res.ok) {
          throw new Error("GitHub Zen 示例接口返回 HTTP " + res.status);
        }
        quote = (await res.text()).trim();
        if (!quote) {
          throw new Error("GitHub Zen 示例接口返回了空内容");
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          throw new Error("请求 GitHub Zen 示例接口超时（10 秒）");
        }
        // 已经带有明确接口信息的错误直接抛出，其他错误补充上下文。
        if (err instanceof Error && err.message.indexOf("GitHub Zen 示例接口") === 0) {
          throw err;
        }
        throw new Error("刷新示例服务失败：" + (err instanceof Error ? err.message : String(err)));
      } finally {
        clearTimeout(timer);
      }

      // secret 仅用于演示：绝不发送到网络，也不写进日志。
      const label = connection && connection.label ? connection.label : "示例连接";

      return {
        fetchedAt: now.toISOString(),
        status: "ok",
        sourceLabel: "GitHub Zen 示例接口",
        confidence: "estimated",
        balance: { amount: 0, currency: "USD" },
        balanceBreakdown: [
          { label: "现金余额（示例）", amount: 0 },
          { label: "赠送额度（示例）", amount: 0 }
        ],
        spend: {
          today: 0.42,
          month: 12.5,
          total: 12.5,
          currency: "USD",
          label: "示例消费数据"
        },
        tokens: { today: 3200, month: 48000, requests: 37 },
        plan: {
          id: "echo-demo",
          name: "Echo 演示版",
          price: 0,
          currency: "USD",
          cycle: "monthly",
          source: "api",
          note: "演示套餐，不产生真实费用"
        },
        quotas: [
          {
            id: "echo-monthly-requests",
            label: "示例月度请求额度",
            kind: "requests",
            usedPct: 37,
            used: 370,
            limit: 1000,
            remaining: 630,
            unit: "次",
            windowSeconds: 2592000,
            category: "monthly",
            note: "演示数据"
          }
        ],
        notes: [
          "这是插件示例返回的演示数据，不代表任何真实账户余额或消费。",
          "数据来自 GitHub Zen 公开接口：",
          quote
        ],
        accountLabel: label + (secret ? " · 已填写示例密钥" : " · 未填写示例密钥"),
        dashboardUrl: "https://github.com/"
      };
    }
  });
}
