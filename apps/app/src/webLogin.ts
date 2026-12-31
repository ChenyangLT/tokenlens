import { Capacitor, registerPlugin } from "@capacitor/core";

export interface NativeWebLoginOptions {
  url: string;
  title?: string;
  domains: string[];
  providerId?: string;
}

export interface NativeWebLoginResult {
  status: "success" | "cancelled";
  cookie?: string;
}

interface NativeWebLoginPlugin {
  login(opts: NativeWebLoginOptions): Promise<NativeWebLoginResult>;
}

const NativeWebLogin = registerPlugin<NativeWebLoginPlugin>("WebLogin");

export function isNativeApp(): boolean {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
}

export function canNativeWebLogin(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("WebLogin");
  } catch {
    return false;
  }
}

export async function nativeWebLogin(opts: NativeWebLoginOptions): Promise<NativeWebLoginResult> {
  if (!canNativeWebLogin()) throw new Error("当前环境不支持内置浏览器登录。");
  return NativeWebLogin.login(opts);
}
