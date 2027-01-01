// Volcengine OpenAPI V4 HMAC-SHA256 signing via WebCrypto (works in browser and Node 20+).
// Reference: volcengine OpenAPI signer / ZnonEn/dsh-volcark-quota (GetCodingPlanUsage, GetAgentPlanAFPUsage).

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", enc.encode(input));
  return toHex(digest);
}

async function hmacSha256Bytes(key: Uint8Array | string, input: string): Promise<Uint8Array> {
  const keyBytes = typeof key === "string" ? enc.encode(key) : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", cryptoKey, enc.encode(input));
  return new Uint8Array(sig);
}

export interface VolcengineSignInput {
  accessKeyId: string;
  accessKeySecret: string;
  action: string;
  version?: string;
  region?: string;
  service?: string;
  host?: string;
  method?: "POST" | "GET";
  path?: string;
  body?: string;
  now?: Date;
}

export interface VolcengineSignedRequest {
  url: string;
  method: "POST" | "GET";
  headers: Record<string, string>;
  body: string;
}

export const VOLCENGINE_OPENAPI_HOST = "open.volcengineapi.com";
export const VOLCENGINE_ARK_REGION = "cn-beijing";
export const VOLCENGINE_ARK_SERVICE = "ark";
export const VOLCENGINE_ARK_VERSION = "2024-01-01";

function formatXDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

function canonicalQuery(params: Record<string, string>): string {
  return Object.keys(params).sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join("&");
}

/** Signs a Volcengine OpenAPI request (HMAC-SHA256, service=ark, region=cn-beijing by default). */
export async function signVolcengineRequest(input: VolcengineSignInput): Promise<VolcengineSignedRequest> {
  const host = input.host ?? VOLCENGINE_OPENAPI_HOST;
  const region = input.region ?? VOLCENGINE_ARK_REGION;
  const service = input.service ?? VOLCENGINE_ARK_SERVICE;
  const method = input.method ?? "POST";
  const path = input.path ?? "/";
  const body = input.body ?? "";
  const version = input.version ?? VOLCENGINE_ARK_VERSION;
  const query = canonicalQuery({ Action: input.action, Version: version });
  const xDate = formatXDate(input.now ?? new Date());
  const xDateShort = xDate.slice(0, 8);
  const bodyHash = await sha256Hex(body);
  const rawHeaders: Record<string, string> = {
    Host: host,
    "X-Date": xDate,
    "X-Content-Sha256": bodyHash,
    "Content-Type": "application/json",
  };
  const signed: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    const lk = k.toLowerCase();
    if (lk === "content-type" || lk === "host" || lk.startsWith("x-")) signed[lk] = v;
  }
  const shKeys = Object.keys(signed).sort();
  const signedStr = shKeys.map((k) => `${k}:${signed[k]}\n`).join("");
  const sh = shKeys.join(";");
  const canonicalRequest = [method, path, query, signedStr, sh, bodyHash].join("\n");
  const credentialScope = `${xDateShort}/${region}/${service}/request`;
  const stringToSign = ["HMAC-SHA256", xDate, credentialScope, await sha256Hex(canonicalRequest)].join("\n");
  const kDate = await hmacSha256Bytes(input.accessKeySecret, xDateShort);
  const kRegion = await hmacSha256Bytes(kDate, region);
  const kService = await hmacSha256Bytes(kRegion, service);
  const kSigning = await hmacSha256Bytes(kService, "request");
  const signature = toHex(await hmacSha256Bytes(kSigning, stringToSign));
  return {
    url: `https://${host}${path}?${query}`,
    method,
    body,
    headers: {
      ...rawHeaders,
      Authorization: `HMAC-SHA256 Credential=${input.accessKeyId}/${credentialScope}, SignedHeaders=${sh}, Signature=${signature}`,
    },
  };
}
