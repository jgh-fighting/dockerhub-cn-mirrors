const SOURCE_LABELS = {
  "anye-status": "AnyE 状态页",
  toolshu: "土薯",
  "mirror-monitor-candidates": "Mirror Monitor",
  "mirror-lens-seed": "Mirror Lens",
  dongyubin: "dongyubin",
  "y0ngb1n-gist": "y0ngb1n Gist",
  "daocloud-readme": "DaoCloud",
  "kubesre-readme": "kubesre",
  "thanks-mirror": "Thanks-Mirror",
};

const SOURCE_ORDER = Object.keys(SOURCE_LABELS);
const ACCESS_LABELS = { public: "公开", login: "需登录", private: "仅特定网络" };

function escapeCell(value) {
  return String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatShanghaiTime(value) {
  if (!value) return "暂无";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

function formatSources(sources) {
  return (sources ?? [])
    .slice()
    .sort((a, b) => {
      const left = SOURCE_ORDER.indexOf(a);
      const right = SOURCE_ORDER.indexOf(b);
      return (left < 0 ? 99 : left) - (right < 0 ? 99 : right) || a.localeCompare(b);
    })
    .map((source) => SOURCE_LABELS[source] ?? source)
    .join("、");
}

function accessLabel(access) {
  return ACCESS_LABELS[access] ?? "公开";
}

function availableRow(mirror) {
  return `| [https://${mirror.host}](https://${mirror.host}) | ${escapeCell(mirror.name)} | ${mirror.latencyMs ?? "未知"} ms | ${accessLabel(mirror.access)} | ${formatShanghaiTime(mirror.lastAvailable)} | ${escapeCell(formatSources(mirror.sources))} |`;
}

function limitedRow(mirror) {
  return `| [https://${mirror.host}](https://${mirror.host}) | ${escapeCell(mirror.name)} | ${escapeCell(mirror.reason || "当前探测点无法匿名拉取")} | ${accessLabel(mirror.access)} | ${escapeCell(formatSources(mirror.sources))} | ${formatShanghaiTime(mirror.lastChecked)} |`;
}

function invalidRow(mirror) {
  return `| ~~https://${mirror.host}~~ | ~~${escapeCell(mirror.name)}~~ | ${escapeCell(mirror.reason || "自动探测失败")} | ${escapeCell(formatSources(mirror.sources))} | ${formatShanghaiTime(mirror.lastChecked)} |`;
}

export function renderReadme(data) {
  const mirrors = Array.isArray(data.mirrors) ? data.mirrors : [];
  const available = mirrors
    .filter((mirror) => mirror.status === "available")
    .sort(
      (a, b) =>
        (a.latencyMs ?? Number.MAX_SAFE_INTEGER) - (b.latencyMs ?? Number.MAX_SAFE_INTEGER) ||
        a.host.localeCompare(b.host),
    );
  const limited = mirrors
    .filter((mirror) => mirror.status === "limited")
    .sort((a, b) => a.host.localeCompare(b.host));
  const invalid = mirrors
    .filter((mirror) => mirror.status === "invalid")
    .sort(
      (a, b) =>
        String(b.lastAvailable ?? "").localeCompare(String(a.lastAvailable ?? "")) ||
        a.host.localeCompare(b.host),
    );
  const summary = data.summary ?? {
    total: mirrors.length,
    available: available.length,
    limited: limited.length,
    invalid: invalid.length,
  };
  const configHosts = available.slice(0, 8).map((mirror) => mirror.url);
  const sourceRuns = Array.isArray(data.sourceRuns) ? data.sourceRuns : [];
  const lines = [];

  lines.push("# 国内 Docker Hub 镜像加速源");
  lines.push("");
  lines.push(
    "[![更新工作流](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml/badge.svg)](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml)",
  );
  lines.push("");
  lines.push(
    `> 最近更新：**${formatShanghaiTime(data.updatedAt)}（Asia/Shanghai）**。每个工作日 10:00 自动抓取、实测并更新本页。`,
  );
  lines.push("");
  lines.push(
    "持续汇总国内可用的 Docker Hub 镜像加速源。失效源不会从历史中消失，而是加上删除线并写明原因；需登录、云内网或第三方状态页仍显示在线的源单独列出，不直接判定为失效。",
  );
  lines.push("");
  lines.push("## 当前概览");
  lines.push("");
  lines.push("| 候选镜像源 | 匿名实测可用 | 受限或需登录 | 已失效 |");
  lines.push("| ---: | ---: | ---: | ---: |");
  lines.push(
    `| ${summary.total} | ${summary.available} | ${summary.limited} | ${summary.invalid} |`,
  );
  lines.push("");
  lines.push(
    `探测对象为官方镜像 \`${data.probeImage ?? "library/alpine:latest"}\`。可用项需要完成 Registry \`/v2/\` 握手、Bearer token 换取（如服务端要求）以及真实 manifest JSON 拉取；只返回网页、401 挑战后仍无法拉取、超时、DNS 或 TLS 失败都不会被计为可用。`,
  );
  lines.push("");
  lines.push("> 定时任务运行在 GitHub Actions（通常为海外探测节点），因此结果不等同于中国大陆每条宽带或每个地区的速度。若第三方状态页仍显示在线，会优先归入受限源而不直接加删除线。配置前仍请结合自己的网络实测，并优先选择明确维护、规则透明的服务。");
  lines.push("");
  lines.push("## 匿名实测可用");
  lines.push("");
  if (available.length === 0) {
    lines.push("当前探测点没有完成真实 manifest 拉取的公开源。可查看下方受限源或历史失效原因。");
  } else {
    lines.push("| 镜像地址 | 名称 | 实测耗时 | 权限/网络 | 最近可用 | 收录来源 |");
    lines.push("| --- | --- | ---: | --- | --- | --- |");
    lines.push(...available.map(availableRow));
  }
  lines.push("");
  lines.push("### 快速配置 `daemon.json`");
  lines.push("");
  lines.push("下面仅取本次实测可用项中耗时最短的前 8 个，可按需删减：");
  lines.push("");
  lines.push("```json");
  lines.push(JSON.stringify({ "registry-mirrors": configHosts }, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("修改 `/etc/docker/daemon.json` 后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`；Docker Desktop 用户可在 **Settings > Docker Engine** 中合并该字段。");
  lines.push("");
  lines.push("## 受限源（不判定为失效）");
  lines.push("");
  lines.push("以下地址本次未完成匿名 manifest 拉取，但已知需要登录、仅特定网络可用，或第三方状态页仍标记在线，因此保留地址并说明情况。");
  lines.push("");
  if (limited.length === 0) {
    lines.push("当前无。");
  } else {
    lines.push("| 镜像地址 | 名称 | 受限原因 | 权限/网络 | 收录来源 | 最近检查 |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    lines.push(...limited.map(limitedRow));
  }
  lines.push("");
  lines.push("## 已失效镜像源（删除线）");
  lines.push("");
  lines.push("以下地址既未通过真实拉取，也没有可信状态显示其当前在线。失效项保留在表中并加删除线，方便识别和追溯原因。");
  lines.push("");
  if (invalid.length === 0) {
    lines.push("当前无。");
  } else {
    lines.push("| 失效镜像源 | 名称 | 失效原因 | 收录来源 | 最近检查 |");
    lines.push("| --- | --- | --- | --- | --- |");
    lines.push(...invalid.map(invalidRow));
  }
  lines.push("");
  lines.push("## 判定与更新逻辑");
  lines.push("");
  lines.push("1. 抓取公开清单、状态页和历史镜像列表，合并去重后形成候选池；旧数据中的源即使从上游清单消失，也会继续保留并复测。");
  lines.push("2. 每个候选依次请求 `/v2/` 与 `/v2/library/alpine/manifests/latest`；遇到标准 Bearer 挑战时自动换取 token 后重试。");
  lines.push("3. 返回 `200` 且是有效 Docker/OCI manifest JSON，标记为 **匿名实测可用**。");
  lines.push("4. 未通过拉取，但来源明确标注需登录、仅内网/特定网络，或第三方状态页仍显示在线，标记为 **受限源**，不使用删除线。");
  lines.push("5. 其余探测失败项标记为 **已失效**，在表格中加删除线并记录具体原因，例如域名无法解析、连接重置、TLS 错误、超时、限流、404 或返回网页而非 manifest。");
  lines.push("6. 定时任务配置为 `02:00 UTC` 的周一至周五，即北京时间工作日 10:00；GitHub Actions 的定时触发可能有少量排队延迟。");
  lines.push("");
  lines.push("## 数据来源");
  lines.push("");
  if (sourceRuns.length === 0) {
    lines.push("- 暂无本次抓取记录。");
  } else {
    for (const run of sourceRuns) {
      const status = run.ok
        ? `抓取成功，解析 ${run.count} 条`
        : `本次抓取失败${run.error ? `：${escapeCell(run.error).slice(0, 180)}` : ""}`;
      lines.push(`- [${run.name}](${run.url})：${status}`);
    }
  }
  lines.push("");
  lines.push("## 本地运行");
  lines.push("");
  lines.push("```bash");
  lines.push("npm test");
  lines.push("npm run update");
  lines.push("```");
  lines.push("");
  lines.push(
    "更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。数据保存在 [`data/mirrors.json`](data/mirrors.json)，页面由同一份数据自动生成。",
  );
  lines.push("");
  lines.push("## License");
  lines.push("");
  lines.push("MIT");
  lines.push("");
  return lines.join("\n");
}
