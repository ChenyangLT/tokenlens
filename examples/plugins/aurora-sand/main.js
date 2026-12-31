// Aurora 皮肤工坊 v2：在 plugin.json 声明式注册 4 款静态皮肤的基础上，
// 用运行时 ctx.registerCardBackground() 再注册 7 款动态流光与流沙皮肤。
// 运行时注册的 id 只写短 key，宿主会自动加上 plugin:aurora-sand: 前缀。

const ANIMATED = [
  {
    id: "aurora-flow",
    name: "极光流",
    description: "深蓝夜色中流动的青绿与紫粉光带",
    config: {
      kind: "animated",
      from: "#071E3D",
      via: "#2DE2E6",
      to: "#7B2FF7",
      colors: ["#071E3D", "#17A9A0", "#2DE2E6", "#7B2FF7", "#F72585"],
      angle: 120,
      speed: 16,
      text: "light",
    },
  },
  {
    id: "molten-gold",
    name: "熔金",
    description: "暗棕底色上缓慢流动的琥珀与金箔光斑",
    config: {
      kind: "animated",
      from: "#2A1206",
      via: "#E9A23B",
      to: "#8A4B1F",
      colors: ["#2A1206", "#8A4B1F", "#E9A23B", "#FFD98A", "#B35C1E"],
      angle: 130,
      speed: 13,
      text: "light",
    },
  },
  {
    id: "neon-night",
    name: "霓虹夜行",
    description: "紫红与青蓝霓虹在深夜底色上交替流动",
    config: {
      kind: "animated",
      from: "#12002E",
      via: "#D926A9",
      to: "#24D6F5",
      colors: ["#12002E", "#5B1FA9", "#D926A9", "#24D6F5"],
      angle: 115,
      speed: 15,
      text: "light",
    },
  },
  {
    id: "deep-ocean",
    name: "深海波光",
    description: "从海沟黑到浪尖的层次蓝绿",
    config: {
      kind: "animated",
      from: "#02121F",
      via: "#1B7F9E",
      to: "#5FD4C9",
      colors: ["#02121F", "#0B3A5C", "#1B7F9E", "#5FD4C9"],
      angle: 125,
      speed: 18,
      text: "light",
    },
  },
];

const SANDS = [
  {
    id: "sunset-sand",
    name: "流沙日落",
    description: "橙粉紫交织的流沙渐变，带细腻颗粒",
    config: {
      kind: "sand",
      from: "#E68A5C",
      via: "#C2577A",
      to: "#2E1A5C",
      colors: ["#F6B26B", "#E68A5C", "#C2577A", "#7A3E9D", "#2E1A5C"],
      angle: 135,
      speed: 14,
      grain: 0.45,
      opacity: 0.95,
      text: "light",
    },
  },
  {
    id: "sakura-sand",
    name: "樱砂",
    description: "浅樱粉到紫藤的柔粉流沙",
    config: {
      kind: "sand",
      from: "#FCE7F3",
      via: "#F5B8D5",
      to: "#8E5AA8",
      colors: ["#FCE7F3", "#F5B8D5", "#C98BC9", "#8E5AA8"],
      angle: 150,
      speed: 16,
      grain: 0.4,
      text: "dark",
    },
  },
  {
    id: "pine-sand",
    name: "松林晨雾",
    description: "雾白到松绿的清冷流沙",
    config: {
      kind: "sand",
      from: "#DCE8D8",
      via: "#5E8F73",
      to: "#2F5D50",
      colors: ["#DCE8D8", "#9CC1A3", "#5E8F73", "#2F5D50"],
      angle: 140,
      speed: 17,
      grain: 0.5,
      text: "dark",
    },
  },
];

export function activate(ctx) {
  ctx.log("注册运行时皮肤：4 款动态流光 + 3 款流沙");
  for (const preset of ANIMATED) ctx.registerCardBackground(preset);
  for (const preset of SANDS) ctx.registerCardBackground(preset);
}

// 可选卸载钩子：宿主禁用/重载插件时不会残留状态（本插件无副作用，留空即可）。
export function deactivate() {}
