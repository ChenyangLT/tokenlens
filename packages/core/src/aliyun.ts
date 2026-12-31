// Aliyun ACS3-HMAC-SHA256 signing via WebCrypto (works in browser and Node 20+).
// Reference: aliyun/alibabacloud-typescript-sdk, BSS OpenAPI 2023-09-30.

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", enc.encode(input));
  return toHex(digest);
}

async function hmacSha256Hex(key: string, input: string): Promise<string> {
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", cryptoKey, enc.encode(input));
  return toHex(sig);
}

const rfc3986 = (value: string) =>
  encodeURIComponent(String(value))
    .replace(/[!'()*]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%7E/g, "~");

export function canonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((key) => rfc3986(key) + "=" + rfc3986(params[key]))
    .join("&");
}

function randomNonce(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface AliyunSignInput {
  accessKeyId: string;
  accessKeySecret: string;
  securityToken?: string;
  action: string;
  version: string;
  params?: Record<string, string>;
  now?: Date;
  nonce?: string;
  endpoint?: string;
  contentType?: string;
}

export interface AliyunSignedRequest {
  url: string;
  method: "POST";
  headers: Record<string, string>;
  body: string;
  query: string;
}

/** ACS3-HMAC-SHA256; business params travel in the query string, body stays empty. */
export async function signAliyunRequest(input: AliyunSignInput): Promise<AliyunSignedRequest> {
  const endpoint = input.endpoint ?? "https://business.aliyuncs.com/";
  const u = new URL(endpoint);
  const query = canonicalQuery(input.params ?? {});
  const now = input.now ?? new Date();
  const nonce = input.nonce ?? randomNonce();
  const emptyHash = await sha256Hex("");
  const headers: Record<string, string> = {
    "content-type": input.contentType ?? "application/x-www-form-urlencoded",
    host: u.host,
    "x-acs-action": input.action,
    "x-acs-content-sha256": emptyHash,
    "x-acs-date": now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    "x-acs-signature-nonce": nonce,
    "x-acs-version": input.version,
  };
  if (input.securityToken) headers["x-acs-security-token"] = input.securityToken;
  const keys = Object.keys(headers).sort();
  const signedHeaders = keys.join(";");
  const canonicalHeaders = keys.map((key) => key + ":" + headers[key].trim() + "\n").join("");
  const canonical = ["POST", u.pathname, query, canonicalHeaders, signedHeaders, emptyHash].join("\n");
  const signature = await hmacSha256Hex(input.accessKeySecret, "ACS3-HMAC-SHA256\n" + (await sha256Hex(canonical)));
  headers.Authorization = "ACS3-HMAC-SHA256 Credential=" + input.accessKeyId + ",SignedHeaders=" + signedHeaders + ",Signature=" + signature;
  headers.Accept = "application/json";
  return {
    url: endpoint + (query ? "?" + query : ""),
    method: "POST",
    headers,
    body: "",
    query,
  };
}

export const ALIYUN_BALANCE_ENDPOINT = "https://business.aliyuncs.com/";
export const QWEN_TOKEN_ENDPOINT = "https://modelstudio.cn-beijing.aliyuncs.com/modelstudio/cli/generateAccessToken";
export const QWEN_USAGE_API = "zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage";
export const QWEN_USAGE_ENDPOINT =
  "https://bailian-cs.console.aliyun.com/cli/api.json?action=BroadScopeAspnGateway&product=sfm_bailian&api=" +
  encodeURIComponent(QWEN_USAGE_API);

export const QWEN_USAGE_FORM = new URLSearchParams({
  params: JSON.stringify({
    Api: QWEN_USAGE_API,
    V: "1.0",
    Data: {
      cornerstoneParam: {
        protocol: "V2",
        console: "ONE_CONSOLE",
        productCode: "p_efm",
        switchUserType: 3,
        consoleSite: "BAILIAN_ALIYUN",
      },
    },
  }),
  region: "cn-beijing",
}).toString();
