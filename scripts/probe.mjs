import { isSafeRemoteUrl, normalizeMirrorUrl } from "./sources.mjs";

const USER_AGENT =
  "dockerhub-cn-mirrors/1.0 (+https://github.com/jgh-fighting/dockerhub-cn-mirrors)";

export const PROBE_IMAGE = "library/alpine:latest";
export const MANIFEST_ACCEPT = [
  "application/vnd.oci.image.index.v1+json",
  "application/vnd.docker.distribution.manifest.list.v2+json",
  "application/vnd.docker.distribution.manifest.v2+json",
  "application/vnd.oci.image.manifest.v1+json",
].join(", ");

const DEFAULT_TIMEOUTS = { v2: 6000, manifest: 15000, token: 8000 };

export function parseBearerChallenge(header) {
  if (!header || !/^Bearer\s+/i.test(String(header))) return null;
  const params = {};
  const body = String(header).replace(/^Bearer\s+/i, "");
  for (const match of body.matchAll(/([a-zA-Z][\w-]*)\s*=\s*(?:"([^"]*)"|([^,\s]+))/g)) {
    params[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  if (!params.realm) return null;
  return {
    realm: params.realm,
    service: params.service ?? "",
    scope: params.scope ?? "",
  };
}

export function isManifestDocument(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return (
    value.schemaVersion === 2 &&
    (Array.isArray(value.manifests) || Array.isArray(value.layers) || Boolean(value.config))
  );
}

function errorDetails(error) {
  const chain = [];
  let current = error;
  for (let index = 0; current && index < 4; index += 1) {
    chain.push(current);
    current = current.cause;
  }
  const code =
    chain.find((item) => typeof item.code === "string")?.code ??
    chain.find((item) => typeof item.errno === "string")?.errno ??
    "";
  const name = chain.find((item) => typeof item.name === "string")?.name ?? "Error";
  return { code, name };
}

export function describeNetworkError(error, timeoutMs) {
  const { code, name } = errorDetails(error);
  if (code === "ENOTFOUND") return { reason: "域名无法解析（ENOTFOUND）", retryable: false };
  if (code === "EAI_AGAIN") return { reason: "DNS 临时解析失败（EAI_AGAIN）", retryable: true };
  if (code === "ECONNREFUSED") return { reason: "连接被拒绝（ECONNREFUSED）", retryable: false };
  if (code === "ECONNRESET") return { reason: "连接被重置（ECONNRESET）", retryable: true };
  if (code === "UND_ERR_SOCKET" || code === "EPIPE")
    return { reason: `连接中断（${code}）`, retryable: true };
  if (
    code === "ETIMEDOUT" ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    code === "UND_ERR_HEADERS_TIMEOUT" ||
    name === "TimeoutError" ||
    name === "AbortError" ||
    /timeout/i.test(String(error?.message ?? ""))
  ) {
    return { reason: `请求超时（${timeoutMs}ms）`, retryable: true };
  }
  if (
    /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS|DEPTH_ZERO/i.test(code) ||
    /certificate|self[- ]signed|tls/i.test(String(error?.message ?? ""))
  ) {
    return { reason: `TLS 证书校验失败（${code || "certificate error"}）`, retryable: false };
  }
  if (/ERR_SSL/i.test(code)) {
    return { reason: `TLS 握手失败（${code}）`, retryable: false };
  }
  return { reason: `网络请求失败（${code || name || "unknown"}）`, retryable: false };
}

async function request(url, { fetchImpl = fetch, timeoutMs, headers = {}, method = "GET" } = {}) {
  const startedAt = Date.now();
  try {
    const response = await fetchImpl(url, {
      method,
      redirect: "follow",
      headers: { "User-Agent": USER_AGENT, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const responseHeaders = {};
    for (const [key, value] of response.headers.entries()) {
      responseHeaders[key.toLowerCase()] = value;
    }
    const body = method === "HEAD" ? "" : await response.text();
    return {
      status: response.status,
      ok: response.ok,
      headers: responseHeaders,
      body,
      ms: Date.now() - startedAt,
      networkError: null,
      timeoutMs,
    };
  } catch (error) {
    return {
      status: 0,
      ok: false,
      headers: {},
      body: "",
      ms: Date.now() - startedAt,
      networkError: error,
      timeoutMs,
    };
  }
}

function failed(result, reason, extra = {}) {
  return {
    kind: "failed",
    httpStatus: null,
    v2Status: null,
    manifestStatus: null,
    latencyMs: null,
    tokenUsed: false,
    authRequired: false,
    retryable: false,
    reason,
    ...result,
    ...extra,
  };
}

function statusReason(status, stage) {
  if (status === 404) return "不代理 Docker Hub（library/alpine:latest 返回 404）";
  if (status === 429) return "请求被限流（HTTP 429）";
  if (status >= 500) return `镜像站或上游异常（HTTP ${status}）`;
  if (status === 401 || status === 403) return "镜像清单要求鉴权，当前探测点无法匿名拉取";
  return stage === "v2" ? `Registry 握手异常（HTTP ${status}）` : `拉取清单失败（HTTP ${status}）`;
}

export async function probeMirror(
  mirrorUrl,
  { fetchImpl = fetch, timeouts = DEFAULT_TIMEOUTS, now = Date.now } = {},
) {
  const origin = normalizeMirrorUrl(mirrorUrl);
  if (!origin) return failed({}, "镜像地址格式无效");

  const requestOptions = { fetchImpl, timeouts };
  const startedAt = now();
  const v2 = await request(`${origin}/v2/`, {
    ...requestOptions,
    timeoutMs: timeouts.v2,
    headers: { Accept: "application/json" },
  });
  if (v2.networkError) {
    const described = describeNetworkError(v2.networkError, v2.timeoutMs);
    return failed({}, described.reason, { retryable: described.retryable, stage: "v2" });
  }
  if (![200, 401, 403].includes(v2.status)) {
    return failed({}, statusReason(v2.status, "v2"), {
      httpStatus: v2.status,
      v2Status: v2.status,
      retryable: v2.status === 429 || v2.status >= 500,
      stage: "v2",
    });
  }

  const repository = PROBE_IMAGE.split(":")[0];
  const manifestUrl = `${origin}/v2/${repository}/manifests/latest`;
  let manifest = await request(manifestUrl, {
    ...requestOptions,
    timeoutMs: timeouts.manifest,
    headers: { Accept: MANIFEST_ACCEPT },
  });
  let tokenUsed = false;

  if (manifest.networkError) {
    const described = describeNetworkError(manifest.networkError, manifest.timeoutMs);
    return failed({}, described.reason, {
      v2Status: v2.status,
      retryable: described.retryable,
      stage: "manifest",
    });
  }

  if (manifest.status === 401) {
    const challenge = parseBearerChallenge(manifest.headers["www-authenticate"]);
    if (!challenge) {
      return failed({}, "镜像清单返回 401，但未提供可解析的 Bearer 鉴权信息", {
        httpStatus: 401,
        manifestStatus: 401,
        v2Status: v2.status,
        authRequired: true,
        stage: "manifest",
      });
    }
    if (!isSafeRemoteUrl(challenge.realm)) {
      return failed({}, "鉴权地址不是安全的公网 HTTP(S) 地址", {
        httpStatus: 401,
        manifestStatus: 401,
        v2Status: v2.status,
        authRequired: true,
        stage: "auth",
      });
    }
    let tokenUrl;
    try {
      tokenUrl = new URL(challenge.realm);
      if (challenge.service) tokenUrl.searchParams.set("service", challenge.service);
      tokenUrl.searchParams.set(
        "scope",
        challenge.scope || `repository:${repository}:pull`,
      );
    } catch {
      return failed({}, "鉴权地址无法构造 token 请求", {
        httpStatus: 401,
        manifestStatus: 401,
        v2Status: v2.status,
        authRequired: true,
        stage: "auth",
      });
    }
    const tokenResponse = await request(tokenUrl.toString(), {
      ...requestOptions,
      timeoutMs: timeouts.token,
      headers: { Accept: "application/json" },
    });
    if (tokenResponse.networkError) {
      const described = describeNetworkError(tokenResponse.networkError, tokenResponse.timeoutMs);
      return failed({}, `获取拉取令牌失败：${described.reason}`, {
        httpStatus: 401,
        manifestStatus: 401,
        v2Status: v2.status,
        authRequired: true,
        retryable: described.retryable,
        stage: "token",
      });
    }
    let token = "";
    if (tokenResponse.status === 200) {
      try {
        const payload = JSON.parse(tokenResponse.body);
        token = String(payload.token || payload.access_token || "");
      } catch {
        token = "";
      }
    }
    if (!token) {
      return failed({}, `获取拉取令牌失败（令牌接口返回 HTTP ${tokenResponse.status} 或非 JSON）`, {
        httpStatus: tokenResponse.status,
        manifestStatus: 401,
        v2Status: v2.status,
        authRequired: true,
        retryable: tokenResponse.status === 429 || tokenResponse.status >= 500,
        stage: "token",
      });
    }
    tokenUsed = true;
    manifest = await request(manifestUrl, {
      ...requestOptions,
      timeoutMs: timeouts.manifest,
      headers: { Accept: MANIFEST_ACCEPT, Authorization: `Bearer ${token}` },
    });
    if (manifest.networkError) {
      const described = describeNetworkError(manifest.networkError, manifest.timeoutMs);
      return failed({}, `携带令牌拉取清单失败：${described.reason}`, {
        v2Status: v2.status,
        tokenUsed,
        retryable: described.retryable,
        stage: "manifest",
      });
    }
  }

  const base = {
    v2Status: v2.status,
    manifestStatus: manifest.status,
    tokenUsed,
    httpStatus: manifest.status || null,
  };
  if (manifest.status === 200) {
    let payload;
    try {
      payload = JSON.parse(manifest.body);
    } catch {
      return failed(base, "清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转）", {
        stage: "manifest",
      });
    }
    if (!isManifestDocument(payload)) {
      return failed(base, "清单接口返回了 JSON，但不是有效的 Docker/OCI manifest", {
        stage: "manifest",
      });
    }
    return {
      kind: "available",
      httpStatus: 200,
      v2Status: v2.status,
      manifestStatus: 200,
      latencyMs: Math.max(0, now() - startedAt),
      tokenUsed,
      authRequired: false,
      retryable: false,
      reason: null,
      stage: "manifest",
    };
  }

  const authRequired = manifest.status === 401 || manifest.status === 403;
  return failed(base, statusReason(manifest.status, "manifest"), {
    authRequired,
    retryable: manifest.status === 429 || manifest.status >= 500,
    stage: "manifest",
  });
}

export async function probeWithRetry(
  mirrorUrl,
  { fetchImpl = fetch, timeouts = DEFAULT_TIMEOUTS, retries = 1, retryDelayMs = 700, sleep } = {},
) {
  const wait = sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let result = await probeMirror(mirrorUrl, { fetchImpl, timeouts });
  let attempts = 1;
  while (result.kind !== "available" && result.retryable && attempts <= retries) {
    await wait(retryDelayMs);
    result = await probeMirror(mirrorUrl, { fetchImpl, timeouts });
    attempts += 1;
  }
  return { ...result, attempts };
}
