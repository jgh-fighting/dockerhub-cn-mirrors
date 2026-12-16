const USER_AGENT =
  "dockerhub-cn-mirrors/1.0 (+https://github.com/jgh-fighting/dockerhub-cn-mirrors)";

const EXCLUDED_HOSTS = new Set([
  "github.com",
  "gist.github.com",
  "raw.githubusercontent.com",
  "hub.docker.com",
  "registry-1.docker.io",
  "index.docker.io",
  "auth.docker.io",
  "docker.io",
  "www.docker.com",
  "store.docker.com",
  "forums.docker.com",
  "success.docker.com",
  "cdn.jsdelivr.net",
  "goproxy.cn",
  "hf-mirror.com",
  "mirror.gcr.io",
  "registry.k8s.io",
  "mirror.aliyuncs.com",
  "mirrors.ustc.edu.cn",
  "mirrors.tuna.tsinghua.edu.cn",
  "get.xuanyuan.dev",
  "get.xuanyuan.me",
  "swr.cn-north-1.myhuaweicloud.com",
  "registry.cn-hangzhou.aliyuncs.com",
  "registry.cn-beijing.aliyuncs.com",
  "registry.cn-shanghai.aliyuncs.com",
  "registry.cn-shenzhen.aliyuncs.com",
  "docs.docker.com",
  "toolshu.com",
  "status.anye.xyz",
  "status.1panel.top",
  "cloud.tencent.com",
  "cr.console.aliyun.com",
  "linux.do",
  "1ms.run",
  "xuanyuan.cloud",
  "www.geekery.cn",
  "www.douyin.com",
  "demo.kentxxq.com",
  "mirror.kentxxq.com",
]);

const EXCLUDED_SUFFIXES = [
  ".github.com",
  ".githubusercontent.com",
  ".github.io",
  ".shields.io",
  ".contrib.rocks",
  ".miit.gov.cn",
];

const ACCESS_PRIORITY = { public: 0, login: 1, private: 2 };
const GENERIC_DISPLAY_NAMES = new Set([
  "镜像使用说明",
  "镜像加速说明",
  "Docker Hub Search",
  "Dockerhub镜像加速说明",
  "DockerHub 镜像加速代理",
  "Docker Hub Container Image Library",
  "Docker镜像加速站",
  "Docker Hub 镜像加速服务",
]);

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function stripMarkup(value) {
  return decodeEntities(String(value))
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanName(value) {
  const cleaned = stripMarkup(value)
    .replace(/（[^）]*）/g, "")
    .replace(/\([^)]*\)/g, "")
    .split("：")[0]
    .trim();
  if (!cleaned || cleaned === "-" || /^\d+$/.test(cleaned) || GENERIC_DISPLAY_NAMES.has(cleaned)) {
    return "";
  }
  return cleaned.slice(0, 48);
}

export function normalizeMirrorUrl(input) {
  let value = String(input ?? "").trim();
  if (!value) return null;
  value = value
    .replace(/^[`*~(]+/, "")
    .replace(/[`*~)\]}，。；;、]+$/u, "")
    .trim();
  if (!value || /[<>]/.test(value)) return null;
  if (value.startsWith("//")) value = `https:${value}`;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return null;
  if (parsed.username || parsed.password || parsed.port) return null;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    !host.includes(".") ||
    host.length > 253 ||
    host.startsWith(".") ||
    host.endsWith(".") ||
    host.includes("..") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
    host.includes(":") ||
    !/^[a-z0-9.-]+$/.test(host) ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return null;
  }
  if (EXCLUDED_HOSTS.has(host)) return null;
  if (EXCLUDED_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;
  return `https://${host}`;
}

export function isSafeRemoteUrl(input) {
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    host.includes(":") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
  ) {
    return false;
  }
  return true;
}

function mergeAccess(current, incoming) {
  if (!incoming) return current;
  if (!current) return incoming;
  if (current === "private" || incoming === "private") return "private";
  if (current === "public" || incoming === "public") return "public";
  return ACCESS_PRIORITY[incoming] > ACCESS_PRIORITY[current] ? incoming : current;
}

function accessFromText(access, tags = [], name = "") {
  const text = `${name} ${tags.join(" ")}`;
  if (/仅限.*内网|仅.*内网|private|仅供内部/i.test(text)) return "private";
  if (/需登[录陆]|login|付费|专业版|会员|令牌|token/i.test(text)) return "login";
  if (String(access).toLowerCase() === "public") return "public";
  return "public";
}

export function parseAnyEStatus(text) {
  const payload = JSON.parse(text);
  if (!Array.isArray(payload)) throw new Error("AnyE 状态数据不是数组");
  const drafts = [];
  for (const item of payload) {
    const url = normalizeMirrorUrl(item?.url);
    if (!url) continue;
    const tags = Array.isArray(item.tags)
      ? item.tags.map((tag) => String(tag?.name ?? tag)).filter(Boolean)
      : [];
    const state =
      item.status === "online" ? "online" : item.status === "offline" ? "offline" : "unknown";
    drafts.push({
      url,
      name: cleanName(item.name),
      namePriority: 100,
      access: accessFromText(item.access, tags, item.name),
      sources: ["anye-status"],
      notes: tags,
      signals: [
        {
          source: "anye-status",
          state,
          access: item.access || "public",
          checkedAt: item.lastCheck || null,
          name: cleanName(item.name),
          tags,
        },
      ],
    });
  }
  return drafts;
}

export function parseToolshuHtml(html) {
  const drafts = [];
  for (const row of String(html).matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi)) {
    const attrs = row[1];
    const rowHtml = row[2];
    if (!/class=["'][^"']*mirror-url/i.test(rowHtml)) continue;
    const linkMatch = rowHtml.match(
      /class=["'][^"']*mirror-url[^"']*["'][^>]*>[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i,
    );
    const url = normalizeMirrorUrl(decodeEntities(linkMatch?.[1] ?? ""));
    if (!url) continue;
    const cells = [...rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) =>
      stripMarkup(match[1]),
    );
    const stateValue = attrs.match(/data-ok=["']([^"']+)["']/i)?.[1];
    const state = stateValue === "1" ? "online" : stateValue === "0" ? "offline" : "unknown";
    drafts.push({
      url,
      name: cleanName(cells[1]),
      namePriority: 90,
      access: "public",
      sources: ["toolshu"],
      notes: cells[2] && cells[2] !== "可用" ? [cells[2]] : [],
      signals: [
        {
          source: "toolshu",
          state,
          access: "public",
          checkedAt: cells[2] || null,
          name: cleanName(cells[1]),
          tags: cells[2] ? [cells[2]] : [],
        },
      ],
    });
  }
  return drafts;
}

function extractMirrorTokens(cell) {
  const plain = stripMarkup(cell).replace(/[“”"'‘’]/g, "");
  const values = [];
  for (const match of plain.matchAll(/https?:\/\/[^\s，。；、（）()]+/gi)) {
    values.push(match[0]);
  }
  for (const match of plain.matchAll(/(?:^|[\s/])((?:[a-z0-9-]+\.)+[a-z]{2,})(?=$|[\s，。；、（）()])/gi)) {
    values.push(match[1]);
  }
  return [...new Set(values)];
}

function parseMirrorTable(
  section,
  { source, state, note, namePriority, acceleratorIndex = -1, accessColumns = null },
) {
  const drafts = [];
  for (const rawLine of String(section).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.includes("|")) continue;
    const cells = (line.startsWith("|") ? line.split("|").slice(1, -1) : line.split("|"))
      .map((cell) => cell.trim());
    if (cells.length < 2 || /^[-:\s]+$/.test(cells.join(""))) continue;
    if (/镜像加速器地址|DockerHub镜像仓库/.test(cells.join(" "))) continue;
    const acceleratorCell = cells[acceleratorIndex < 0 ? cells.length - 1 : acceleratorIndex] ?? "";
    const accessText = accessColumns
      ? cells.slice(accessColumns[0], accessColumns[1] + 1).join(" ")
      : `${cells[0]} ${acceleratorCell}`;
    let tokens = extractMirrorTokens(acceleratorCell);
    if (tokens.length === 0) tokens = extractMirrorTokens(cells[0]);
    for (const token of tokens) {
      const url = normalizeMirrorUrl(token);
      if (!url) continue;
      drafts.push({
        url,
        name: cleanName(cells[0]),
        namePriority,
        access: /需登[录陆]|只支持内网|仅供内部访问|内网访问|需要注册/.test(accessText)
          ? /内网|内部访问/.test(accessText)
            ? "private"
            : "login"
          : "public",
        sources: [source],
        notes: [note],
        signals: [],
      });
    }
  }
  return drafts;
}

export function parseDongyubinReadme(markdown) {
  const text = String(markdown);
  const activeStart = text.indexOf("DockerHub国内镜像加速源列表");
  const deadStart = text.indexOf("已失效DockerHub加速镜像仓库");
  const drafts = [];
  if (activeStart >= 0 && deadStart > activeStart) {
    drafts.push(
      ...parseMirrorTable(text.slice(activeStart, deadStart), {
        source: "dongyubin",
        state: "unknown",
        note: "dongyubin 近期可用列表",
        namePriority: 60,
      }),
    );
  }
  if (deadStart >= 0) {
    const afterDead = text.slice(deadStart + 15);
    const nextHeading = afterDead.search(/\n#{2,6}\s+/);
    const deadSection = nextHeading >= 0 ? afterDead.slice(0, nextHeading) : afterDead;
    drafts.push(
      ...parseMirrorTable(deadSection, {
        source: "dongyubin",
        state: "unknown",
        note: "dongyubin 历史失效列表",
        namePriority: 55,
      }),
    );
  }
  return drafts;
}

export function parseMirrorCandidatesPhp(sourceText) {
  const text = String(sourceText);
  const start = text.indexOf("$candidates");
  const end = start >= 0 ? text.indexOf("];", start) : -1;
  if (start < 0 || end < 0) return [];
  const block = text.slice(start, end);
  const drafts = [];
  for (const match of block.matchAll(/['"]https?:\/\/([^/'"]+)['"]/gi)) {
    const url = normalizeMirrorUrl(match[1]);
    if (!url) continue;
    drafts.push({
      url,
      name: "",
      namePriority: 0,
      access: "public",
      sources: ["mirror-monitor-candidates"],
      notes: [],
      signals: [],
    });
  }
  return drafts;
}

export function parseMirrorLensSeed(goSource) {
  const drafts = [];
  for (const match of String(goSource).matchAll(/\{\s*"([^"]+)"\s*,\s*"([^"]*)"\s*\}/g)) {
    const host = match[1];
    if (/^(gh|ghcr|github|mirror\.gh|gitclone)/i.test(host)) continue;
    if (!/(docker|hub|registry|proxy)/i.test(host)) continue;
    const url = normalizeMirrorUrl(host);
    if (!url) continue;
    drafts.push({
      url,
      name: "",
      namePriority: 0,
      access: /等恢复|待验证/.test(match[2]) ? "public" : "public",
      sources: ["mirror-lens-seed"],
      notes: [match[2]].filter(Boolean),
      signals: [],
    });
  }
  return drafts;
}

export function parseGistMarkdown(markdown) {
  const text = String(markdown);
  const start = text.indexOf("镜像加速器地址");
  if (start < 0) return [];
  const tail = text.slice(start);
  const end = tail.search(/\n\s*\n(?:⚠️|阿里云|检查加速器|##|###)/);
  return parseMirrorTable(end >= 0 ? tail.slice(0, end) : tail.slice(0, 12000), {
    source: "y0ngb1n-gist",
    state: "unknown",
    note: "y0ngb1n 历史镜像列表",
    namePriority: 50,
    acceleratorIndex: 1,
    accessColumns: [1, 2],
  });
}

export function parseDaoCloudReadme(markdown) {
  return /docker\.m\.daocloud\.io/.test(String(markdown))
    ? [
        {
          url: "https://docker.m.daocloud.io",
          name: "DaoCloud 镜像站",
          namePriority: 85,
          access: "public",
          sources: ["daocloud-readme"],
          notes: ["白名单与限流规则见官方仓库"],
          signals: [],
        },
      ]
    : [];
}

export function parseKubesreReadme(markdown) {
  const drafts = [];
  for (const match of String(markdown).matchAll(/\|\s*docker\.io\s*\|\s*([a-z0-9.-]+)\s*\|/gi)) {
    const url = normalizeMirrorUrl(match[1]);
    if (!url) continue;
    drafts.push({
      url,
      name: "kubesre 公益镜像",
      namePriority: 80,
      access: "public",
      sources: ["kubesre-readme"],
      notes: ["Docker Hub 前缀替换域名"],
      signals: [],
    });
  }
  return drafts;
}

export function parseThanksMirrorReadme(markdown) {
  const text = String(markdown);
  const start = text.indexOf("- Docker-hub");
  const end = start >= 0 ? text.indexOf("- gcr.io", start) : -1;
  if (start < 0 || end < 0) return [];
  const block = text.slice(start, end);
  const drafts = [];
  for (const match of block.matchAll(/^\s*-\s+`?((?:[a-z0-9-]+\.)+[a-z]{2,})`?\s*$/gim)) {
    const url = normalizeMirrorUrl(match[1]);
    if (!url) continue;
    drafts.push({
      url,
      name: "",
      namePriority: 0,
      access: "public",
      sources: ["thanks-mirror"],
      notes: ["Thanks-Mirror Docker-hub 章节"],
      signals: [],
    });
  }
  for (const match of text.matchAll(/https?:\/\/docker\.m\.daocloud\.io\b/gi)) {
    const url = normalizeMirrorUrl(match[0]);
    if (!url) continue;
    drafts.push({
      url,
      name: "",
      namePriority: 0,
      access: "public",
      sources: ["thanks-mirror"],
      notes: ["Thanks-Mirror Docker-hub 章节"],
      signals: [],
    });
  }
  return drafts;
}

function draftsFromUrls(values, { source, note = "" }) {
  const drafts = [];
  for (const value of values) {
    const url = normalizeMirrorUrl(value);
    if (!url) continue;
    drafts.push({
      url,
      name: "",
      namePriority: 0,
      access: "public",
      sources: [source],
      notes: note ? [note] : [],
      signals: [],
    });
  }
  return drafts;
}

export function parseCopilotAccelGo(sourceText) {
  const text = String(sourceText);
  const start = text.indexOf("DefaultAcceleratorHostList");
  const end = start >= 0 ? text.indexOf("}", start) : -1;
  if (start < 0 || end < 0) return [];
  const values = [...text.slice(start, end).matchAll(/"([a-z0-9.-]+\.[a-z]{2,})"/gi)].map(
    (match) => match[1],
  );
  return draftsFromUrls(values, { source: "dockercopilot-accel", note: "DockerCopilot 内置加速站" });
}

export function parseTrailSnapScript(sourceText) {
  const text = String(sourceText);
  const start = text.indexOf("$ChinaMirrorList");
  const end = start >= 0 ? text.indexOf(")", start) : -1;
  if (start < 0 || end < 0) return [];
  const values = [...text.slice(start, end).matchAll(/https?:\/\/[^\s"']+/gi)].map((match) => match[0]);
  return draftsFromUrls(values, { source: "trailsnap-list", note: "TrailSnap 中国镜像列表" });
}

export function parseDogoConfig(sourceText) {
  const text = String(sourceText);
  const start = text.indexOf("Mirrors: []string{");
  const end = start >= 0 ? text.indexOf("}", start) : -1;
  if (start < 0 || end < 0) return [];
  const values = [...text.slice(start, end).matchAll(/https?:\/\/[^\s"']+/gi)].map((match) => match[0]);
  return draftsFromUrls(values, { source: "dogo-default-list", note: "dogo 默认测速列表" });
}

export const COMMUNITY_SEED_HOSTS = [
  "docker.ketches.cn",
  "docker.rainbond.com",
  "hub.fast360.xyz",
  "docker.13140521.xyz",
  "docker.actima.top",
  "dockerpull.pw",
  "hub.nastool.de",
  "dockercf.jsdelivr.fyi",
  "dockertest.jsdelivr.fyi",
  "docker.melikeme.cn",
  "docker.catiz.eu.org",
  "docker.3ms.ru",
];

export const DYNAMIC_DISCOVERY_QUERIES = [
  "docker 镜像加速",
  "dockerhub 镜像",
  "docker 镜像源 2026",
  "docker registry mirror 国内",
  "DockerHub 加速",
  "docker 镜像加速器",
  "dockerhub mirror china",
];

const STATIC_REPOSITORY_KEYS = new Set(
  [
    "jgh-fighting/dockerhub-cn-mirrors",
    "dongyubin/DockerHub",
    "mcwlgzs/docker-mirror-monitor",
    "zggnh12345/mirror-lens",
    "DaoCloud/public-image-mirror",
    "kubesre/docker-registry-mirrors",
    "eryajf/Thanks-Mirror",
    "po9873/dockercopilot-accel",
    "LC044/TrailSnap",
    "YMC-GitHub/dogo",
  ].map((name) => name.toLowerCase()),
);

const MIRROR_HOST_HINT = /(docker|hub|mirror|registry|proxy|1panel|daocloud|1ms|xuanyuan|rat\.dev|hubfast|fnnas|agsv|nmqu|amingg|jsdelivr|dockercf)/i;

export function parseLooseMirrorDrafts(sourceText, sourceId, note = "") {
  const text = String(sourceText).slice(0, 300000);
  const values = [];
  for (const match of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    values.push(match[1]);
  }
  for (const match of text.matchAll(/(?:^|[\s`|("':：])((?:[a-z0-9-]+\.)+(?:cn|com|net|org|io|run|me|dev|top|xyz|site|cloud|link|cc|vip|live|fyi|work|ru|ee|pro|icu|info|co|app|online|store))(?=[\s`|)"'，。；、/]|$)/gim)) {
    values.push(match[1]);
  }
  const hosts = [...new Set(values.map((value) => value.toLowerCase()))].filter((host) =>
    MIRROR_HOST_HINT.test(host),
  );
  return draftsFromUrls(hosts, { source: sourceId, note });
}

export async function discoverGitHubSources({
  fetchImpl = fetch,
  token = process.env.GITHUB_TOKEN || "",
  logger = console,
  queries = DYNAMIC_DISCOVERY_QUERIES,
  maxRepos = 24,
} = {}) {
  const baseHeaders = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const repos = new Map();
  const errors = [];
  for (const query of queries) {
    try {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=20`;
      const response = await fetchImpl(url, {
        headers: baseHeaders,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      for (const repo of payload.items ?? []) {
        const fullName = String(repo.full_name ?? "");
        if (!fullName || STATIC_REPOSITORY_KEYS.has(fullName.toLowerCase())) continue;
        const repoText = `${fullName} ${repo.description ?? ""}`;
        if (
          !/docker|dockerhub|容器|container/i.test(repoText) ||
          !/镜像|加速|mirror|registry|proxy|pull/i.test(repoText)
        ) {
          continue;
        }
        repos.set(fullName.toLowerCase(), {
          fullName,
          updatedAt: repo.pushed_at || repo.updated_at || "",
          htmlUrl: repo.html_url || `https://github.com/${fullName}`,
        });
      }
    } catch (error) {
      const message = `仓库搜索失败 (${query}): ${error?.message ?? String(error)}`;
      errors.push(message);
      logger.warn(`[sources] ${message}`);
    }
  }

  const selectedRepos = [...repos.values()]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, maxRepos);
  const drafts = [];
  let successfulRepos = 0;
  for (const repo of selectedRepos) {
    try {
      const url = `https://api.github.com/repos/${repo.fullName}/readme`;
      const response = await fetchImpl(url, {
        headers: { ...baseHeaders, Accept: "application/vnd.github.raw+json" },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const sourceId = `auto-github-${repo.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      const repoDrafts = parseLooseMirrorDrafts(
        text,
        sourceId,
        `GitHub 自动发现：${repo.fullName}`,
      );
      if (repoDrafts.length > 0) {
        successfulRepos += 1;
        drafts.push(...repoDrafts);
      }
    } catch (error) {
      errors.push(`${repo.fullName}: ${error?.message ?? String(error)}`);
    }
  }
  const uniqueHosts = new Set(drafts.map((draft) => normalizeMirrorUrl(draft.url)).filter(Boolean));
  return {
    id: "github-auto-discovery",
    name: "GitHub 近期仓库自动发现",
    url: `https://github.com/search?q=${encodeURIComponent(DYNAMIC_DISCOVERY_QUERIES[0])}&type=repositories&s=updated&o=desc`,
    ok: successfulRepos > 0,
    count: uniqueHosts.size,
    scannedRepos: selectedRepos.length,
    repositories: selectedRepos.map((repo) => repo.fullName),
    drafts,
    error: errors.length > 0 ? errors.slice(0, 8).join(" | ") : null,
  };
}

export const SOURCE_DEFINITIONS = [
  {
    id: "anye-status",
    name: "AnyE Docker Hub 状态页",
    urls: ["https://status.anye.xyz/status/hub"],
    parser: parseAnyEStatus,
  },
  {
    id: "toolshu",
    name: "土薯在线工具镜像源列表",
    urls: ["https://toolshu.com/docker-mirror"],
    parser: parseToolshuHtml,
  },
  {
    id: "mirror-monitor-candidates",
    name: "mcwlgzs/docker-mirror-monitor 候选池",
    urls: [
      "https://raw.githubusercontent.com/mcwlgzs/docker-mirror-monitor/master/mirror_candidates.php",
    ],
    parser: parseMirrorCandidatesPhp,
  },
  {
    id: "mirror-lens-seed",
    name: "zggnh12345/mirror-lens 内置源",
    urls: ["https://raw.githubusercontent.com/zggnh12345/mirror-lens/main/internal/discover/seed.go"],
    parser: parseMirrorLensSeed,
  },
  {
    id: "dongyubin",
    name: "dongyubin/DockerHub",
    urls: [
      "https://raw.githubusercontent.com/dongyubin/DockerHub/main/README.md",
      "https://raw.githubusercontent.com/dongyubin/DockerHub/master/README.md",
    ],
    parser: parseDongyubinReadme,
  },
  {
    id: "y0ngb1n-gist",
    name: "y0ngb1n 国内 Docker Hub 加速器 Gist",
    urls: [
      "https://gist.githubusercontent.com/y0ngb1n/7e8f16af3242c7815e7ca2f0833d3ea6/raw/docker-registry-mirrors.md",
      "https://gist.githubusercontent.com/y0ngb1n/7e8f16af3242c7815e7ca2f0833d3ea6/raw",
    ],
    parser: parseGistMarkdown,
  },
  {
    id: "daocloud-readme",
    name: "DaoCloud/public-image-mirror",
    urls: ["https://raw.githubusercontent.com/DaoCloud/public-image-mirror/main/README.md"],
    parser: parseDaoCloudReadme,
  },
  {
    id: "kubesre-readme",
    name: "kubesre/docker-registry-mirrors",
    urls: ["https://raw.githubusercontent.com/kubesre/docker-registry-mirrors/main/README.md"],
    parser: parseKubesreReadme,
  },
  {
    id: "thanks-mirror",
    name: "eryajf/Thanks-Mirror",
    urls: ["https://raw.githubusercontent.com/eryajf/Thanks-Mirror/main/README.md"],
    parser: parseThanksMirrorReadme,
  },
  {
    id: "dockercopilot-accel",
    name: "po9873/dockercopilot-accel 内置站",
    urls: ["https://raw.githubusercontent.com/po9873/dockercopilot-accel/main/auth.go"],
    parser: parseCopilotAccelGo,
  },
  {
    id: "trailsnap-list",
    name: "LC044/TrailSnap 中国镜像列表",
    urls: [
      "https://raw.githubusercontent.com/LC044/TrailSnap/master/package/official-site/public/install.ps1",
    ],
    parser: parseTrailSnapScript,
  },
  {
    id: "dogo-default-list",
    name: "YMC-GitHub/dogo 默认测速列表",
    urls: ["https://raw.githubusercontent.com/YMC-GitHub/dogo/main/ipkg/dogo/config.go"],
    parser: parseDogoConfig,
  },
];

export async function fetchText(url, { timeoutMs = 20000, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(url, {
    redirect: "follow",
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/json,text/plain,text/markdown,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.text();
}

export function mergeDraftCandidates(drafts) {
  const map = new Map();
  for (const draft of drafts) {
    const url = normalizeMirrorUrl(draft.url);
    if (!url) continue;
    const host = new URL(url).hostname;
    let item = map.get(host);
    if (!item) {
      item = {
        host,
        url,
        name: "",
        namePriority: -1,
        access: null,
        sources: new Set(),
        notes: new Set(),
        signals: [],
        _signalKeys: new Set(),
      };
      map.set(host, item);
    }
    if (draft.name && (draft.namePriority ?? 0) > item.namePriority) {
      item.name = draft.name;
      item.namePriority = draft.namePriority ?? 0;
    }
    item.access = mergeAccess(item.access, draft.access ?? "public");
    for (const source of draft.sources ?? []) item.sources.add(source);
    for (const note of draft.notes ?? []) {
      const cleaned = stripMarkup(note);
      if (cleaned) item.notes.add(cleaned);
    }
    for (const signal of draft.signals ?? []) {
      const normalizedSignal = {
        source: signal.source,
        state: signal.state ?? "unknown",
        access: signal.access ?? "public",
        checkedAt: signal.checkedAt ?? null,
        name: cleanName(signal.name ?? ""),
        tags: [...new Set(signal.tags ?? [])],
      };
      const key = JSON.stringify(normalizedSignal);
      if (!item._signalKeys.has(key)) {
        item._signalKeys.add(key);
        item.signals.push(normalizedSignal);
      }
    }
  }
  return [...map.values()]
    .map(({ _signalKeys, sources, notes, namePriority, ...item }) => ({
      ...item,
      name: item.name || item.host,
      access: item.access || "public",
      sources: [...sources].sort(),
      notes: [...notes].sort(),
      signals: item.signals.sort((a, b) =>
        `${a.source}:${a.name}:${a.access}`.localeCompare(`${b.source}:${b.name}:${b.access}`),
      ),
    }))
    .sort((a, b) => a.host.localeCompare(b.host));
}

export async function collectCandidates({
  fetchImpl = fetch,
  logger = console,
  token = process.env.GITHUB_TOKEN || "",
  dynamicDiscovery = true,
  dynamicMaxRepos = 24,
} = {}) {
  const fetchedRuns = await Promise.all(
    SOURCE_DEFINITIONS.map(async (source) => {
      const errors = [];
      for (let index = 0; index < source.urls.length; index += 1) {
        const url = source.urls[index];
        try {
          const text = await fetchText(url, { fetchImpl });
          const drafts = source.parser(text);
          if (!Array.isArray(drafts)) throw new Error("解析器未返回数组");
          if (drafts.length === 0) throw new Error("解析结果为空");
          return {
            id: source.id,
            name: source.name,
            url,
            ok: true,
            count: new Set(drafts.map((draft) => normalizeMirrorUrl(draft.url)).filter(Boolean)).size,
            drafts,
            error: null,
          };
        } catch (error) {
          errors.push(`${url}: ${error?.message ?? String(error)}`);
          if (index === source.urls.length - 1) {
            logger.warn(`[sources] ${source.id} 抓取失败: ${errors.join(" | ")}`);
          }
        }
      }
      return {
        id: source.id,
        name: source.name,
        url: source.urls[0],
        ok: false,
        count: 0,
        drafts: [],
        error: errors.join(" | "),
      };
    }),
  );
  const seedDrafts = draftsFromUrls(COMMUNITY_SEED_HOSTS, {
    source: "community-seeds",
    note: "社区公开候选补充",
  });
  const autoRun = dynamicDiscovery
    ? await discoverGitHubSources({ fetchImpl, logger, token, maxRepos: dynamicMaxRepos })
    : {
        id: "github-auto-discovery",
        name: "GitHub 近期仓库自动发现",
        url: "https://github.com/search?q=docker+mirror&type=repositories",
        ok: true,
        count: 0,
        scannedRepos: 0,
        repositories: [],
        drafts: [],
        error: null,
      };
  logger.log(
    `[sources] GitHub 自动发现扫描 ${autoRun.scannedRepos} 个近期仓库，解析 ${autoRun.count} 个唯一候选${autoRun.ok ? "" : "（本轮自动发现失败，使用固定来源继续）"}`,
  );
  const runs = [
    ...fetchedRuns,
    {
      id: "community-seeds",
      name: "社区公开候选补充",
      url: "https://github.com/search?q=docker+mirror",
      ok: true,
      count: new Set(seedDrafts.map((draft) => normalizeMirrorUrl(draft.url)).filter(Boolean)).size,
      drafts: seedDrafts,
      error: null,
    },
    autoRun,
  ];

  const drafts = runs.flatMap((run) => run.drafts);
  return {
    candidates: mergeDraftCandidates(drafts),
    sourceRuns: runs.map(({ drafts: _drafts, ...run }) => run),
  };
}
