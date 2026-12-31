export class ProviderError extends Error {
  code: string;
  status?: number;
  hint?: string;
  constructor(code: string, message: string, opts: { status?: number; hint?: string } = {}) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.status = opts.status;
    this.hint = opts.hint;
  }
}

export interface HttpResponse<T = any> {
  status: number;
  ok: boolean;
  data: T;
  text: string;
}

export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

type FetchLike = typeof fetch;

export async function httpRequest<T = any>(
  url: string,
  opts: RequestOptions = {},
  fetchImpl: FetchLike = fetch
): Promise<HttpResponse<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  try {
    const res = await fetchImpl(url, {
      method: opts.method ?? "GET",
      headers: { Accept: "application/json", ...(opts.headers ?? {}) },
      body: opts.body,
      signal: controller.signal,
    });
    const text = await res.text();
    let data: any = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    return { status: res.status, ok: res.ok, data, text };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new ProviderError("timeout", "请求超时，请检查网络后重试。");
    }
    throw new ProviderError("network", "无法连接服务，请检查网络或代理设置。", { hint: String(err?.message ?? err) });
  } finally {
    clearTimeout(timeout);
  }
}

export function describeHttpError(res: { status: number; data?: any; text?: string }, label: string, extra?: string): ProviderError {
  const status = res.status;
  const serverMsg =
    (res.data && (res.data.error?.message || res.data.message || res.data.msg || res.data.detail)) ||
    (res.text ? res.text.slice(0, 180) : "");
  if (status === 401 || status === 403) {
    return new ProviderError(
      "auth",
      extra || `${label} 认证失败：密钥无效、权限不足或已过期。`,
      { status, hint: serverMsg || undefined }
    );
  }
  if (status === 429) {
    return new ProviderError("rate_limit", `${label} 请求过于频繁，请稍后再试。`, { status });
  }
  if (status === 404) {
    return new ProviderError("not_found", `${label} 接口不存在，或当前账号所属区域不支持。`, { status, hint: serverMsg || undefined });
  }
  if (status >= 500) {
    return new ProviderError("upstream", `${label} 服务暂时不可用（HTTP ${status}）。`, { status, hint: serverMsg || undefined });
  }
  return new ProviderError("http", `${label} 返回错误（HTTP ${status}）${serverMsg ? "：" + serverMsg : ""}`, { status });
}

export function authHeaders(secret: string): Record<string, string> {
  return { Authorization: `Bearer ${secret}` };
}

export function bearerRequest(secret: string) {
  return { headers: authHeaders(secret) };
}

export function num(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function pickNum(obj: any, ...keys: string[]): number | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  for (const key of keys) {
    const n = num(obj[key]);
    if (n !== undefined) return n;
  }
  return undefined;
}

export function clampPct(n: number): number {
  return Math.max(0, Math.min(100, n));
}

export function toIso(v: unknown): string | undefined {
  if (v === null || v === undefined || v === "") return undefined;
  if (typeof v === "number") {
    const ms = v < 1e12 ? v * 1000 : v;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  return undefined;
}
