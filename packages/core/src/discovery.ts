import type { DiscoveredCredential } from "./types";
import { PROVIDERS, getProvider } from "./providers/definitions";
import { maskedSecret } from "./format";

/**
 * v2: 傻瓜式自动发现——只读环境变量、本机 CLI 登录文件和 PATH 中的官方 CLI。
 * 所有文件访问/命令探测由宿主注入（Electron main 用 Node fs 实现，浏览器端没有发现能力），
 * core 本身不依赖 Node 模块。发现结果仅作为连接候选，不会自动导入，也不会执行文件里的任何指令。
 */
export interface DiscoveryHost {
  env?: Record<string, string | undefined>;
  /** 读取 UTF-8 文本文件；不存在或不可读返回 null */
  readTextFile?: (path: string) => Promise<string | null>;
  /** 在 PATH 中查找可执行文件；返回其路径或 null */
  which?: (command: string) => Promise<string | null>;
  /** 用户主目录（文件扫描必需） */
  home?: string;
  platform?: string;
  /** 已存在的连接，用于标记 imported 并去重 */
  existing?: Array<{ providerId: string; secret?: string; secretHint?: string; meta?: Record<string, string> }>;
}

const ENV_FILE_LABELS: Record<string, string> = {};

function join(home: string, ...parts: string[]): string {
  const sep = /^[A-Za-z]:/.test(home) || home.includes("\\") ? "\\" : "/";
  return [home.replace(/[\\/]+$/, ""), ...parts].join(sep);
}

function json(text: string | null): Record<string, unknown> | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text.replace(/^\uFEFF/, ""));
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

/** 字段级环境变量映射：同一平台需要多个变量组合时在此声明 */
const ENV_COMBOS: Array<{
  providerId: string;
  label: string;
  pick: (env: Record<string, string | undefined>) => { secret: string; meta: Record<string, string>; source: string } | null;
}> = [
  {
    providerId: "aliyun",
    label: "阿里云 AccessKey",
    pick: (env) => {
      const id = str(env.ALIBABA_CLOUD_ACCESS_KEY_ID) || str(env.ALIYUN_ACCESS_KEY_ID);
      const secret = str(env.ALIBABA_CLOUD_ACCESS_KEY_SECRET) || str(env.ALIYUN_ACCESS_KEY_SECRET);
      if (!id || !secret) return null;
      const token = str(env.ALIBABA_CLOUD_SECURITY_TOKEN) || str(env.ALIYUN_SECURITY_TOKEN);
      return { secret, meta: { accessKeyId: id, ...(token ? { securityToken: token } : {}) }, source: token ? "ALIBABA_CLOUD_ACCESS_KEY_ID + SECRET + SECURITY_TOKEN（STS）" : "ALIBABA_CLOUD_ACCESS_KEY_ID + SECRET" };
    },
  },
  {
    providerId: "volcengine",
    label: "火山方舟 AccessKey（Coding / Agent Plan）",
    pick: (env) => {
      const id = str(env.VOLC_ARK_ACCESS_KEY_ID) || str(env.VOLC_ACCESS_KEY_ID) || str(env.ARK_ACCESS_KEY_ID);
      const secret = str(env.VOLC_ARK_ACCESS_KEY_SECRET) || str(env.VOLC_ACCESS_KEY_SECRET) || str(env.ARK_ACCESS_KEY_SECRET);
      if (!id || !secret) return null;
      return { secret, meta: { accessKeyId: id }, source: "VOLC_ARK_ACCESS_KEY_ID + SECRET" };
    },
  },
  {
    providerId: "qwen",
    label: "阿里云 AccessKey（千问 Token Plan）",
    pick: (env) => {
      const id = str(env.ALIBABA_CLOUD_ACCESS_KEY_ID) || str(env.ALIYUN_ACCESS_KEY_ID) || str(env.QWEN_ACCESS_KEY_ID);
      const secret = str(env.ALIBABA_CLOUD_ACCESS_KEY_SECRET) || str(env.ALIYUN_ACCESS_KEY_SECRET) || str(env.QWEN_ACCESS_KEY_SECRET);
      if (!id || !secret) return null;
      const token = str(env.ALIBABA_CLOUD_SECURITY_TOKEN) || str(env.ALIYUN_SECURITY_TOKEN);
      return { secret, meta: { accessKeyId: id, ...(token ? { securityToken: token } : {}) }, source: "阿里云 RAM AccessKey" };
    },
  },
  {
    providerId: "xai",
    label: "xAI Management Key",
    pick: (env) => {
      const secret = str(env.XAI_MANAGEMENT_API_KEY);
      const teamId = str(env.XAI_TEAM_ID);
      if (!secret) return null;
      const meta: Record<string, string> = {};
      if (teamId) meta.teamId = teamId;
      return { secret, meta, source: teamId ? "XAI_MANAGEMENT_API_KEY + XAI_TEAM_ID" : "XAI_MANAGEMENT_API_KEY" };
    },
  },
  {
    providerId: "factory",
    label: "Factory API Key",
    pick: (env) => {
      const secret = str(env.FACTORY_API_KEY);
      if (!secret) return null;
      const org = str(env.FACTORY_ORG_ID) || str(env.FACTORY_ORGANIZATION_ID);
      const meta: Record<string, string> = {};
      if (org) meta.orgId = org;
      return { secret, meta, source: org ? "FACTORY_API_KEY + FACTORY_ORG_ID" : "FACTORY_API_KEY" };
    },
  },
];

/** 单一密钥环境变量 → 平台（取各平台 envVars 中排除组合类与元数据变量） */
const META_ENV_VARS = new Set(["XAI_TEAM_ID", "FACTORY_ORG_ID", "FACTORY_ORGANIZATION_ID", "ALIBABA_CLOUD_ACCESS_KEY_ID", "ALIBABA_CLOUD_ACCESS_KEY_SECRET", "ALIBABA_CLOUD_SECURITY_TOKEN", "ALIYUN_ACCESS_KEY_ID", "ALIYUN_ACCESS_KEY_SECRET", "ALIYUN_SECURITY_TOKEN", "QWEN_ACCESS_KEY_ID", "QWEN_ACCESS_KEY_SECRET"]);
const COMBO_PROVIDERS = new Set(ENV_COMBOS.map((c) => c.providerId));

function dedupeAndMark(list: DiscoveredCredential[], existing: DiscoveryHost["existing"]): DiscoveredCredential[] {
  const seen = new Set<string>();
  const ex = existing ?? [];
  const out: DiscoveredCredential[] = [];
  for (const c of list) {
    if (!c.secret && c.source !== "cli") continue;
    const key = c.providerId + "|" + c.secret + "|" + (c.meta.cli ?? "") + "|" + (c.meta.accessKeyId ?? "");
    if (seen.has(key)) continue;
    seen.add(key);
    const imported = ex.some((e) => e.providerId === c.providerId && (c.source === "cli" && !c.secret ? (e.meta?.cli ?? "") === (c.meta.cli ?? "") : (e.secret && e.secret === c.secret) || (e.secretHint && e.secretHint === c.masked)));
    out.push({ ...c, imported });
  }
  return out;
}

export async function discoverCredentials(host: DiscoveryHost): Promise<DiscoveredCredential[]> {
  const env = host.env ?? {};
  const found: DiscoveredCredential[] = [];
  const push = (c: Omit<DiscoveredCredential, "masked" | "imported">) => {
    if (!c.secret && c.source !== "cli") return;
    found.push({ ...c, masked: c.secret ? maskedSecret(c.secret) : "本机 CLI 登录", imported: false });
  };

  // 1) 字段级组合环境变量
  for (const combo of ENV_COMBOS) {
    const picked = combo.pick(env);
    if (!picked) continue;
    push({ id: `env:${combo.providerId}:combo`, providerId: combo.providerId, source: "env", sourcePath: picked.source, label: combo.label, secret: picked.secret, meta: picked.meta });
  }
  // 2) 单一密钥环境变量（遍历平台定义里的 envVars）
  for (const p of PROVIDERS) {
    if (COMBO_PROVIDERS.has(p.id)) continue;
    for (const name of p.envVars ?? []) {
      if (META_ENV_VARS.has(name)) continue;
      const value = str(env[name]);
      if (!value) continue;
      push({ id: `env:${p.id}:${name}`, providerId: p.id, source: "env", sourcePath: name, label: `${p.name}（${name}）`, secret: value, meta: {} });
    }
  }

  // 3) 本机登录文件
  if (host.readTextFile && host.home) {
    const read = host.readTextFile;
    // Codex CLI
    const codexPath = join(host.home, ".codex", "auth.json");
    const codex = json(await read(codexPath).catch(() => null));
    if (codex) {
      const tokens = obj(codex.tokens) ?? {};
      const token = str(tokens.access_token) || str(coalesce(codex.access_token, codex.api_key, codex.OPENAI_API_KEY));
      const accountId = str(tokens.account_id) || str(coalesce(codex.account_id, tokens.accountId));
      if (token && getProvider("codex")) {
        push({ id: "file:codex:auth", providerId: "codex", source: "file", sourcePath: codexPath, label: "Codex CLI 登录（auth.json）", secret: token, meta: accountId ? { accountId } : {} });
      }
    }
    // Claude Code CLI
    const claudePath = join(host.home, ".claude", ".credentials.json");
    const claudeRaw = json(await read(claudePath).catch(() => null));
    if (claudeRaw) {
      const oauth = obj(claudeRaw.claudeAiOauth) ?? obj(claudeRaw.oauth) ?? claudeRaw;
      const token = str(oauth.accessToken) || str(oauth.access_token);
      if (token) {
        const meta: Record<string, string> = {};
        const sub = str(oauth.subscriptionType) || str(oauth.subscription_type);
        if (sub) meta.subscriptionType = sub;
        push({ id: "file:claude-code:credentials", providerId: "claude-code", source: "file", sourcePath: claudePath, label: "Claude Code 登录（.credentials.json）", secret: token, meta });
      }
    }
    // 阿里云 CLI 配置（多 profile）
    const aliyunPath = join(host.home, ".aliyun", "config.json");
    const aliyun = json(await read(aliyunPath).catch(() => null));
    if (aliyun && Array.isArray(aliyun.profiles)) {
      const current = str(aliyun.current);
      for (const item of aliyun.profiles as unknown[]) {
        const prof = obj(item);
        if (!prof) continue;
        const mode = str(prof.mode).toUpperCase();
        const akId = str(prof.access_key_id);
        const akSecret = str(prof.access_key_secret);
        if (!akId || !akSecret || (mode && mode !== "AK" && mode !== "STS")) continue;
        const name = str(prof.name) || "default";
        const sts = str(prof.sts_token);
        const meta: Record<string, string> = { accessKeyId: akId, ...(sts ? { securityToken: sts } : {}) };
        const suffix = current && name === current ? "（当前）" : "";
        push({ id: `file:aliyun:${name}`, providerId: "aliyun", source: "file", sourcePath: aliyunPath, label: `阿里云配置 · ${name}${suffix}`, secret: akSecret, meta });
        push({ id: `file:qwen-ak:${name}`, providerId: "qwen", source: "file", sourcePath: aliyunPath, label: `千问 Token Plan（阿里云 AK · ${name}${suffix}）`, secret: akSecret, meta });
      }
    }
  }

  // 4) PATH 中的官方 CLI
  if (host.which) {
    const probes: Array<{ cmd: string; label: string; meta: Record<string, string> }> = [
      { cmd: "qianwen", label: "通义千问 CLI（qianwen 已登录）", meta: { cli: "qianwen" } },
      { cmd: "bl", label: "百炼 CLI（bl 已登录）", meta: { cli: "bl" } },
    ];
    for (const p of probes) {
      const path = await host.which(p.cmd).catch(() => null);
      if (!path) continue;
      push({ id: `cli:${p.cmd}`, providerId: "qwen", source: "cli", sourcePath: path, label: p.label, secret: "", meta: p.meta });
    }
  }
  return dedupeAndMark(found, host.existing);
}

function coalesce(...values: unknown[]): unknown {
  for (const v of values) if (v !== undefined && v !== null && v !== "") return v;
  return undefined;
}
