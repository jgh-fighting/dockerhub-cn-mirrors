import assert from "node:assert/strict";
import test from "node:test";
import {
  isManifestDocument,
  parseBearerChallenge,
  probeMirror,
} from "./probe.mjs";
import { renderReadme } from "./render.mjs";
import {
  discoverGitHubSources,
  mergeDraftCandidates,
  normalizeMirrorUrl,
  parseAnyEStatus,
  parseCopilotAccelGo,
  parseDogoConfig,
  parseDongyubinReadme,
  parseGistMarkdown,
  parseMirrorCandidatesPhp,
  parseMirrorLensSeed,
  parseLooseMirrorDrafts,
  parseThanksMirrorReadme,
  parseToolshuHtml,
  parseTrailSnapScript,
} from "./sources.mjs";
import {
  classifyTrackedMirror,
  combineWithPrevious,
  isDomesticCandidate,
  mapLimit,
} from "./update.mjs";

test("normalizes mirror URLs and rejects unsafe or unrelated addresses", () => {
  assert.equal(
    normalizeMirrorUrl("~~`https://docker.1ms.run/library/alpine:latest`~~"),
    "https://docker.1ms.run",
  );
  assert.equal(normalizeMirrorUrl("dockerproxy.net"), "https://dockerproxy.net");
  assert.equal(normalizeMirrorUrl("http://docker.m.daocloud.io/v2/"), "https://docker.m.daocloud.io");
  assert.equal(normalizeMirrorUrl("https://127.0.0.1"), null);
  assert.equal(normalizeMirrorUrl("http://localhost:5000"), null);
  assert.equal(normalizeMirrorUrl("https://hub.docker.com"), null);
  assert.equal(normalizeMirrorUrl("https://github.com/jgh-fighting/dockerhub-cn-mirrors"), null);
  assert.equal(normalizeMirrorUrl("https://user:pass@docker.1ms.run"), null);
  assert.equal(normalizeMirrorUrl("https://docker.1ms.run:8443"), null);
  assert.equal(normalizeMirrorUrl("https://<your_code>.mirror.aliyuncs.com"), null);
});

test("parses AnyE status JSON, merges duplicate routes, and keeps private metadata", () => {
  const drafts = parseAnyEStatus(
    JSON.stringify([
      {
        name: "Docker Hub",
        url: "https://registry-1.docker.io",
        status: "online",
        access: "public",
        tags: [],
      },
      {
        name: "毫秒镜像（免费版）",
        url: "https://docker.1ms.run",
        status: "online",
        access: "public",
        tags: [{ name: "CloudFlare" }],
        lastCheck: "2026-12-16 10:00:00",
      },
      {
        name: "毫秒镜像（付费版）",
        url: "https://docker.1ms.run",
        status: "online",
        access: "login",
        tags: [{ name: "需登陆" }],
        lastCheck: "2026-12-16 10:00:01",
      },
      {
        name: "腾讯云镜像仓库",
        url: "https://mirror.ccs.tencentyun.com",
        status: "online",
        access: "private",
        tags: [{ name: "仅限腾讯云内网" }],
      },
    ]),
  );
  const merged = mergeDraftCandidates(drafts);
  assert.equal(merged.length, 2);
  const oneMs = merged.find((item) => item.host === "docker.1ms.run");
  assert.equal(oneMs.name, "毫秒镜像");
  assert.equal(oneMs.access, "public");
  assert.equal(oneMs.signals.length, 2);
  const tencent = merged.find((item) => item.host === "mirror.ccs.tencentyun.com");
  assert.equal(tencent.access, "private");
});

test("parses Toolshu table rows and preserves online/offline signals", () => {
  const html = `
    <table>
      <tr><th>镜像地址</th><th>名称</th><th>状态</th></tr>
      <tr data-ok="1"><td><span class="mirror-url"><a>https://docker.1ms.run</a></span></td><td>毫秒镜像</td><td>可用</td></tr>
      <tr data-ok="0"><td><span class="mirror-url"><a>https://old.example.com</a></span></td><td>旧镜像</td><td>不可用 (2026/09/07)</td></tr>
    </table>`;
  const merged = mergeDraftCandidates(parseToolshuHtml(html));
  assert.equal(merged.length, 2);
  assert.equal(merged.find((item) => item.host === "docker.1ms.run").signals[0].state, "online");
  assert.equal(merged.find((item) => item.host === "old.example.com").signals[0].state, "offline");
});

test("merges access metadata so private-network restrictions are not hidden", () => {
  const merged = mergeDraftCandidates([
    {
      url: "https://mirror.example.com",
      access: "public",
      sources: ["public-list"],
      signals: [],
    },
    {
      url: "https://mirror.example.com",
      access: "private",
      sources: ["status-page"],
      signals: [],
    },
    {
      url: "https://mirror.example.com",
      access: "login",
      sources: ["status-page"],
      signals: [],
    },
  ]);
  assert.equal(merged[0].access, "private");
});

test("parses Dongyubin active and dead tables without collecting documentation links", () => {
  const markdown = `
## DockerHub国内镜像加速源列表
| DockerHub镜像仓库 | 镜像加速器地址 |
| --- | --- |
| [毫秒镜像](https://1ms.run/) | \`https://docker.1ms.run\` |
| [腾讯云](https://cloud.tencent.com/document/product/457/9113)（只支持内网访问） | \`https://mirror.ccs.tencentyun.com\` |

### 已失效DockerHub加速镜像仓库
| DockerHub镜像仓库 | 镜像加速器地址 |
| --- | --- |
| [Docker Proxy](https://dockerpull.org/) | ~~\`https://dockerpull.org\` / \`cjie.eu.org\`~~ |
| ~~[旧站](https://old.example.com/)~~ | ~~\`https://old.example.com\`~~ |

### 配置教程
https://docs.docker.com
`;
  const merged = mergeDraftCandidates(parseDongyubinReadme(markdown));
  const hosts = merged.map((item) => item.host);
  assert.deepEqual(hosts, [
    "cjie.eu.org",
    "docker.1ms.run",
    "dockerpull.org",
    "mirror.ccs.tencentyun.com",
    "old.example.com",
  ]);
  assert.equal(merged.find((item) => item.host === "mirror.ccs.tencentyun.com").access, "private");
  assert.ok(merged.find((item) => item.host === "old.example.com").notes.includes("dongyubin 历史失效列表"));
});

test("parses only the candidates array from the PHP candidate pool", () => {
  const php = `
$other = ['https://not-a-candidate.example.com'];
$candidates = [
  'https://docker.1ms.run',
  'https://hub1.nat.tf',
  'https://registry-1.docker.io',
  'https://github.com/example/repo',
];
$after = ['https://ignored.example.com'];
`;
  const hosts = mergeDraftCandidates(parseMirrorCandidatesPhp(php)).map((item) => item.host);
  assert.deepEqual(hosts, ["docker.1ms.run", "hub1.nat.tf"]);
});

test("parses the pipe-less Markdown table in the historical gist", () => {
  const markdown = `
镜像加速器 | 镜像加速器地址 | 专属加速器？ | 其它加速？
--- | --- | --- | ---
[DaoCloud 镜像站](https://github.com/DaoCloud/public-image-mirror) | \`https://docker.m.daocloud.io\` | 白名单模式 | Docker Hub
[Azure 中国镜像](https://example.com) | \`https://dockerhub.azk8s.cn\` | [仅供内部访问](https://example.com) | Docker Hub
[阿里云](https://example.com) | \`https://<your_code>.mirror.aliyuncs.com\` | 需登录，系统分配 | Docker Hub

⚠️ 后面不是表格
`;
  const merged = mergeDraftCandidates(parseGistMarkdown(markdown));
  assert.deepEqual(merged.map((item) => item.host), ["docker.m.daocloud.io", "dockerhub.azk8s.cn"]);
  assert.equal(merged[0].access, "public");
  assert.equal(merged[1].access, "private");
});

test("parses Docker seed entries and ignores GitHub proxies", () => {
  const source = `
  {"docker.m.daocloud.io", "实测可用"},
  {"docker.1panel.dev", "连接被重置"},
  {"gh-proxy.com", "GitHub only"},
  {"ghcr.nju.edu.cn", "GHCR only"},
  `;
  const hosts = mergeDraftCandidates(parseMirrorLensSeed(source)).map((item) => item.host);
  assert.deepEqual(hosts, ["docker.1panel.dev", "docker.m.daocloud.io"]);
});

test("parses additional community accelerator lists and current seeds", () => {
  const copilot = parseCopilotAccelGo(`
var DefaultAcceleratorHostList = []string{
  "docker.1ms.run", "docker.m.daocloud.io", "proxy.1panel.live", "docker.anye.in",
}
`);
  assert.deepEqual(mergeDraftCandidates(copilot).map((item) => item.host), [
    "docker.1ms.run",
    "docker.anye.in",
    "docker.m.daocloud.io",
    "proxy.1panel.live",
  ]);

  const trailSnap = parseTrailSnapScript(`
$ChinaMirrorList = @(
  "https://docker.agsv.top",
  "https://docker.jijiai.cn",
  "https://hub.1panel.dev"
)
`);
  assert.deepEqual(mergeDraftCandidates(trailSnap).map((item) => item.host), [
    "docker.agsv.top",
    "docker.jijiai.cn",
    "hub.1panel.dev",
  ]);

  const dogo = parseDogoConfig(`
Mirrors: []string{
  "https://docker.registry.cyou",
  "https://docker.m.daocloud.io",
}
`);
  assert.deepEqual(mergeDraftCandidates(dogo).map((item) => item.host), [
    "docker.m.daocloud.io",
    "docker.registry.cyou",
  ]);
});

test("loose README parser extracts mirror hosts without collecting docs or GitHub links", () => {
  const drafts = parseLooseMirrorDrafts(`
# Docker 镜像加速
主源：https://docker.loose-one.cn/v2/
备用：docker.loose-two.com
文档：https://docs.docker.com 和 https://github.com/example/repo
普通网站：https://example.com
`, "auto-test", "GitHub 自动发现");
  assert.deepEqual(mergeDraftCandidates(drafts).map((item) => item.host), [
    "docker.loose-one.cn",
    "docker.loose-two.com",
  ]);
});

test("GitHub source discovery skips fixed repos and fetches README candidates", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, headers: options.headers });
    if (url.includes("/search/repositories?")) {
      return new Response(JSON.stringify({
        items: [
          {
            full_name: "new-owner/new-mirror-list",
            description: "2026 Docker 镜像加速列表",
            pushed_at: "2026-12-16T08:00:00Z",
            html_url: "https://github.com/new-owner/new-mirror-list",
          },
          {
            full_name: "dongyubin/DockerHub",
            description: "Docker 镜像加速",
            pushed_at: "2026-12-17T08:00:00Z",
            html_url: "https://github.com/dongyubin/DockerHub",
          },
        ],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url === "https://api.github.com/repos/new-owner/new-mirror-list/readme") {
      return new Response("推荐 https://docker.dynamic-one.cn 和 docker.1panel.live", { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const run = await discoverGitHubSources({
    fetchImpl,
    token: "test-token",
    queries: ["docker 镜像加速"],
    logger: { warn() {} },
  });
  assert.equal(run.ok, true);
  assert.deepEqual(run.repositories, ["new-owner/new-mirror-list"]);
  assert.deepEqual(mergeDraftCandidates(run.drafts).map((item) => item.host), [
    "docker.1panel.live",
    "docker.dynamic-one.cn",
  ]);
  assert.ok(calls.some((call) => call.headers.Authorization === "Bearer test-token"));
});

test("Thanks-Mirror parser keeps Docker-hub domains and skips help links", () => {
  const markdown = `
### Docker-hub
- Docker-hub
  - 上海交通大学
    - docker.mirrors.sjtug.sjtu.edu.cn
  - [中科大](https://mirrors.ustc.edu.cn/help/dockerhub.html)
    - docker.mirrors.ustc.edu.cn
- gcr.io
  - gcr.example.com
### Other
"https://docker.m.daocloud.io"
`;
  const hosts = mergeDraftCandidates(parseThanksMirrorReadme(markdown)).map((item) => item.host);
  assert.deepEqual(hosts, [
    "docker.m.daocloud.io",
    "docker.mirrors.sjtug.sjtu.edu.cn",
    "docker.mirrors.ustc.edu.cn",
  ]);
});

test("parses Bearer challenge values", () => {
  assert.deepEqual(
    parseBearerChallenge(
      'Bearer realm="https://auth.example.com/token",service="registry.example.com",scope="repository:library/alpine:pull"',
    ),
    {
      realm: "https://auth.example.com/token",
      service: "registry.example.com",
      scope: "repository:library/alpine:pull",
    },
  );
  assert.equal(parseBearerChallenge('Basic realm="x"'), null);
});

test("accepts common Docker and OCI manifest documents", () => {
  assert.equal(isManifestDocument({ schemaVersion: 2, manifests: [] }), true);
  assert.equal(isManifestDocument({ schemaVersion: 2, config: {} }), true);
  assert.equal(isManifestDocument({ schemaVersion: 2, message: "ok" }), false);
  assert.equal(isManifestDocument({ html: "landing page" }), false);
});

test("probe follows a Bearer token challenge and verifies a real manifest", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, headers: options.headers });
    if (url === "https://mirror.example.com/v2/") {
      return new Response("{}", { status: 401, headers: { "content-type": "application/json" } });
    }
    if (url === "https://mirror.example.com/v2/library/alpine/manifests/latest") {
      if (!options.headers.Authorization) {
        return new Response("{}", {
          status: 401,
          headers: {
            "www-authenticate":
              'Bearer realm="https://auth.example.com/token",service="mirror.example.com",scope="repository:library/alpine:pull"',
          },
        });
      }
      return new Response(JSON.stringify({ schemaVersion: 2, manifests: [] }), {
        status: 200,
        headers: { "content-type": "application/vnd.oci.image.index.v1+json" },
      });
    }
    if (url.startsWith("https://auth.example.com/token?")) {
      return new Response(JSON.stringify({ token: "test-token" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error(`unexpected URL ${url}`);
  };
  const result = await probeMirror("https://mirror.example.com", { fetchImpl });
  assert.equal(result.kind, "available", JSON.stringify(result));
  assert.equal(result.tokenUsed, true);
  assert.equal(result.httpStatus, 200);
  assert.equal(calls.filter((call) => call.url.endsWith("/manifests/latest")).length, 2);
  assert.ok(calls.some((call) => call.headers.Authorization === "Bearer test-token"));
});

test("probe rejects an HTML landing page and a 404 manifest", async () => {
  const htmlFetch = async (url) =>
    url.endsWith("/v2/")
      ? new Response("{}", { status: 200 })
      : new Response("<!doctype html><title>landing page</title>", { status: 200 });
  const htmlResult = await probeMirror("https://landing.example.com", { fetchImpl: htmlFetch });
  assert.equal(htmlResult.kind, "failed");
  assert.match(htmlResult.reason, /不是 JSON/);

  const notFoundFetch = async (url) =>
    url.endsWith("/v2/")
      ? new Response("{}", { status: 401 })
      : new Response("not found", { status: 404 });
  const notFoundResult = await probeMirror("https://missing.example.com", { fetchImpl: notFoundFetch });
  assert.equal(notFoundResult.kind, "failed");
  assert.match(notFoundResult.reason, /不代理 Docker Hub/);
});

test("domestic filter excludes nodes explicitly located outside mainland China", () => {
  assert.equal(
    isDomesticCandidate({
      host: "hub4.nat.tf",
      signals: [{ name: "棉花云 4", tags: ["美国东海岸备用节点"] }],
    }),
    false,
  );
  assert.equal(isDomesticCandidate({ host: "d.66.edu.pl", signals: [] }), false);
  assert.equal(
    isDomesticCandidate({ host: "docker.1ms.run", signals: [{ name: "毫秒镜像", tags: ["CloudFlare"] }] }),
    true,
  );
});

test("only established mirrors are struck when a later probe fails", () => {
  const failedProbe = { kind: "failed", reason: "连接被重置（ECONNRESET）" };
  assert.deepEqual(classifyTrackedMirror({ signals: [] }, failedProbe, false), {
    status: "invalid",
    verification: null,
    reason: "连接被重置（ECONNRESET）",
  });
  const statusPage = classifyTrackedMirror(
    { signals: [{ state: "online" }] },
    failedProbe,
    true,
  );
  assert.equal(statusPage.status, "available");
  assert.equal(statusPage.verification, "status-page");
  assert.equal(
    classifyTrackedMirror({ signals: [{ state: "online" }] }, failedProbe, false).status,
    "available",
  );
  assert.equal(classifyTrackedMirror({ signals: [] }, failedProbe, true).status, "invalid");
  const probesOk = classifyTrackedMirror({ signals: [] }, { kind: "available" }, false);
  assert.equal(probesOk.status, "available");
  assert.equal(probesOk.verification, "probe");
  const restricted = classifyTrackedMirror(
    { host: "docker.xuanyuan.run", access: "login", signals: [{ state: "online" }] },
    failedProbe,
    false,
  );
  assert.equal(restricted.status, "available");
  assert.equal(restricted.verification, "restricted");
  assert.equal(
    classifyTrackedMirror(
      { host: "docker.xuanyuan.run", access: "login", signals: [] },
      failedProbe,
      false,
    ).status,
    "invalid",
  );
  const rateLimited = classifyTrackedMirror(
    { host: "docker.1panel.top", signals: [], notes: ["高负载常 429，等负载降下来"] },
    { kind: "failed", httpStatus: 429, reason: "请求被限流（HTTP 429）" },
    false,
  );
  assert.equal(rateLimited.status, "available");
  assert.equal(rateLimited.verification, "rate-limited");
});

test("previous status-page signals do not become permanently stale", () => {
  const combined = combineWithPrevious([], [
    {
      host: "old.example.com",
      url: "https://old.example.com",
      name: "旧镜像",
      sources: ["dongyubin"],
      directorySignals: [{ source: "anye-status", state: "online" }],
    },
  ]);
  assert.deepEqual(combined[0].signals, []);
  assert.equal(combined[0].host, "old.example.com");
});

test("README contains only one table, with struck-through rows only for later failures", () => {
  const data = {
    updatedAt: "2026-12-16T02:00:00.000Z",
    probeImage: "library/alpine:latest",
    summary: { total: 4, available: 3, invalid: 1 },
    sourceRuns: [
      {
        id: "dongyubin",
        name: "dongyubin/DockerHub",
        url: "https://github.com/dongyubin/DockerHub",
        ok: true,
        count: 3,
        error: null,
      },
    ],
    mirrors: [
      {
        host: "live.example.com",
        url: "https://live.example.com",
        name: "可用示例",
        access: "public",
        status: "available",
        verification: "probe",
        reason: null,
        latencyMs: 123,
        sources: ["dongyubin"],
        lastAvailable: "2026-12-16T02:00:00.000Z",
        lastChecked: "2026-12-16T02:00:00.000Z",
      },
      {
        host: "fallback.example.com",
        url: "https://fallback.example.com",
        name: "状态页示例",
        access: "public",
        status: "available",
        verification: "status-page",
        reason: "本次自动实测失败（请求超时）；国内状态页仍显示在线，暂保留",
        latencyMs: null,
        sources: ["anye-status"],
        lastAvailable: "2026-12-15T02:00:00.000Z",
        lastChecked: "2026-12-16T02:00:00.000Z",
      },
      {
        host: "restricted.example.com",
        url: "https://restricted.example.com",
        name: "登录示例",
        access: "login",
        status: "available",
        verification: "restricted",
        reason: "来源标注需登录后使用；当前探测点：镜像清单返回 401",
        latencyMs: null,
        sources: ["anye-status"],
        lastAvailable: null,
        lastChecked: "2026-12-16T02:00:00.000Z",
      },
      {
        host: "dead.example.com",
        url: "https://dead.example.com",
        name: "失效示例",
        access: "public",
        status: "invalid",
        verification: null,
        reason: "域名无法解析（ENOTFOUND）",
        sources: ["mirror-monitor-candidates"],
        lastAvailable: null,
        lastChecked: "2026-12-16T02:00:00.000Z",
      },
    ],
  };
  const markdown = renderReadme(data);
  assert.equal((markdown.match(/^\| --- /gm) || []).length, 1);
  assert.match(markdown, /共 \*\*4\*\* 个国内镜像源：\*\*3\*\* 个可用，\*\*1\*\* 个已失效/);
  assert.match(markdown, /\| \[https:\/\/live\.example\.com\]\(https:\/\/live\.example\.com\) \| 可用示例 \| 可用 \| 匿名 manifest 实测通过 \|/);
  assert.match(markdown, /"https:\/\/live\.example\.com"/);
  assert.match(markdown, /\| \[https:\/\/fallback\.example\.com\]\(https:\/\/fallback\.example\.com\) \| 状态页示例 \| 可用（状态页） \|/);
  assert.doesNotMatch(markdown, /~~https:\/\/fallback\.example\.com~~/);
  assert.match(markdown, /\| \[https:\/\/restricted\.example\.com\]\(https:\/\/restricted\.example\.com\) \| 登录示例 \| 可用（需登录） \|/);
  assert.doesNotMatch(markdown, /"https:\/\/restricted\.example\.com"/);
  assert.match(markdown, /~~https:\/\/dead\.example\.com~~/);
  assert.match(markdown, /域名无法解析（ENOTFOUND）/);
  assert.doesNotMatch(markdown, /## 受限源/);
  assert.doesNotMatch(markdown, /## 已失效镜像源/);
  assert.doesNotMatch(markdown, /## 数据来源/);
  assert.doesNotMatch(markdown, /收录来源/);
  assert.doesNotMatch(markdown, /## 收录与更新规则/);
});

test("mapLimit preserves result order while limiting concurrency", async () => {
  let active = 0;
  let maxActive = 0;
  const output = await mapLimit([1, 2, 3, 4, 5], 2, async (value) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return value * 2;
  });
  assert.deepEqual(output, [2, 4, 6, 8, 10]);
  assert.equal(maxActive, 2);
});
