// 极光流沙背景包：演示「声明式 + 运行时」混合注册卡片背景。
// plugin.json 里声明了纯色「暖米纸」；这里用 registerCardBackground 再注册两个动态背景。
// 运行时注册的 id 只写短 key，宿主会自动加上 plugin:aurora-sand: 前缀。
export function activate(ctx) {
  ctx.log("注册运行时背景：流沙日落、极光流");

  // 流沙日落：暖橙到深紫的沙丘色带，grain 控制颗粒强度
  ctx.registerCardBackground({
    id: "sunset-sand",
    name: "流沙日落",
    description: "橙粉紫交织的流沙渐变，带细腻颗粒",
    config: {
      kind: "sand",
      from: "#E68A5C",
      via: "#C2577A",
      to: "#2E1A5C",
      colors: ["#F2B880", "#E68A5C", "#C2577A", "#7A3E9D", "#2E1A5C"],
      angle: 135,
      speed: 14,
      grain: 0.45,
      opacity: 0.95,
      text: "light"
    }
  });

  // 极光流：深蓝底色上的青绿、蓝紫、粉红流动光带
  ctx.registerCardBackground({
    id: "aurora-flow",
    name: "极光流",
    description: "深蓝夜色中流动的青绿与紫粉光带",
    config: {
      kind: "animated",
      from: "#071E3D",
      via: "#2DE2E6",
      to: "#3A0CA3",
      colors: ["#071E3D", "#0B6E75", "#2DE2E6", "#7B2FF7", "#F72585"],
      angle: 120,
      speed: 16,
      text: "light"
    }
  });
}
