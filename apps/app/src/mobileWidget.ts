import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * Android 主屏幕小组件的一行账户 / 套餐。
 * 对应原生 TokenLensWidgetProvider 的 rows[] 元素。
 */
export interface MobileWidgetRow {
  /** 账户或套餐显示名，如 "DeepSeek" / "Claude Pro"。 */
  name: string;
  /** 供应商标识，如 "deepseek"、"anthropic"，用于后续扩展图标。 */
  providerId: string;
  /** 品牌色，十六进制（#RRGGBB / #AARRGGBB），渲染为行首色点。 */
  color: string;
  /** 主值文本：余额（如 "¥ 88.00"）或 Token Plan 剩余百分比（如 "剩 62%"）。由 JS 预先格式化。 */
  primary: string;
  /** 次行说明（4x3 富样式显示），如 "Token Plan · 剩 62%"。 */
  secondary?: string;
  /** 剩余百分比 0-100（Token Plan 等额度类账户），有值时显示进度条。 */
  progress?: number;
  /** 状态标签：ok=正常 / warn=偏低 / bad=告急，同时决定进度条颜色；缺省时由 progress 推断（≥50 ok，≥20 warn，其余 bad；无 progress 则 ok）。 */
  tone?: "ok" | "warn" | "bad";
}

/**
 * 写入原生桌面小组件的载荷。
 * 与 android/app/src/main/java/com/tokenlens/app/TokenLensWidgetProvider.java 的解析结构保持一致：
 * { theme?, currency, hideAmounts, totalBalance, healthScore, activeCount, totalCount, updatedAt, rows }
 */
export interface MobileWidgetPayload {
  /**
   * 主题：
   * - "dark"：深色卡片（#17160F + 荧光绿 #C7F24E）
   * - "light"：浅色卡片（#F7F4EC）
   * - "brand"：荧光绿品牌卡片（#C7F24E + 深色文字）
   * - 省略：原生端跟随系统深浅色
   */
  theme?: "light" | "dark" | "brand";
  /** 币种，当前固定为 CNY。 */
  currency: "CNY";
  /** 是否隐藏金额；原生端会据此把总余额与金额类 primary 显示为 "••••"，百分比保留。 */
  hideAmounts: boolean;
  /** 全部账户折合人民币余额（元）。 */
  totalBalance: number;
  /** 健康分 0-100。 */
  healthScore: number;
  /** 在线（同步成功）账户数。 */
  activeCount: number;
  /** 账户总数。 */
  totalCount: number;
  /** 数据更新时间，ISO 8601 字符串（如 new Date().toISOString()）；小组件显示本地 HH:mm。 */
  updatedAt: string;
  /** 展示在小组件里的账户行，原生端按顺序最多取 4 行（4x2 取 3 行，4x3 取 4 行）。 */
  rows: MobileWidgetRow[];
}

interface NativeTokenLensWidgetPlugin {
  update(options: { payload: MobileWidgetPayload }): Promise<{ success: boolean; updated: number }>;
  refresh(): Promise<{ success: boolean; updated: number }>;
  requestPinWidget(): Promise<{ requested: boolean; supported: boolean }>;
}

const NativeTokenLensWidget = registerPlugin<NativeTokenLensWidgetPlugin>("TokenLensWidget");

/** 当前是否运行在已注册 TokenLensWidget 插件的原生 Android 环境中。 */
export function canUseMobileWidget(): boolean {
  try {
    return (
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === "android" &&
      Capacitor.isPluginAvailable("TokenLensWidget")
    );
  } catch {
    return false;
  }
}

/**
 * 把余额 / 账户数据写入原生小组件并刷新全部已添加的小组件。
 * 非原生环境（Web / 桌面）直接返回 false，不抛错；原生调用失败也返回 false。
 */
export async function updateMobileWidget(payload: MobileWidgetPayload): Promise<boolean> {
  if (!canUseMobileWidget()) return false;
  try {
    const result = await NativeTokenLensWidget.update({ payload });
    return Boolean(result && result.success);
  } catch {
    return false;
  }
}

/** 用原生侧已保存的数据重新渲染所有小组件。非原生环境返回 false。 */
export async function refreshMobileWidget(): Promise<boolean> {
  if (!canUseMobileWidget()) return false;
  try {
    const result = await NativeTokenLensWidget.refresh();
    return Boolean(result && result.success);
  } catch {
    return false;
  }
}

/**
 * 请求系统把「余量 TokenLens」小组件固定到桌面（Android 8.0+ 会弹确认框）。
 * 返回是否成功发起请求；非原生环境 / 不支持的桌面返回 false。
 */
export async function requestPinMobileWidget(): Promise<boolean> {
  if (!canUseMobileWidget()) return false;
  try {
    const result = await NativeTokenLensWidget.requestPinWidget();
    return Boolean(result && result.requested);
  } catch {
    return false;
  }
}

