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

function activeRow(mirror) {
  const viaStatusPage = mirror.verification === "status-page";
  const restricted = mirror.verification === "restricted";
  const rateLimited = mirror.verification === "rate-limited";
  const privateNetwork = mirror.access === "private" || mirror.host === "mirror.ccs.tencentyun.com";
  const status = restricted
    ? privateNetwork
      ? "可用（仅特定网络）"
      : "可用（需登录）"
    : viaStatusPage
      ? "可用（状态页）"
      : rateLimited
        ? "可用（限流）"
        : "可用";
  const note = restricted
    ? mirror.reason || "来源标注需要登录或仅特定网络可用"
    : viaStatusPage
      ? mirror.reason || "本次自动实测未通过，但国内状态页仍显示在线"
      : rateLimited
        ? mirror.reason || "服务端点在线但当前受到限流"
        : "匿名 manifest 实测通过";
  return `| [https://${mirror.host}](https://${mirror.host}) | ${escapeCell(mirror.name)} | ${status} | ${escapeCell(note)} | ${formatShanghaiTime(mirror.lastChecked)} |`;
}

function invalidRow(mirror) {
  return `| ~~https://${mirror.host}~~ | ~~${escapeCell(mirror.name)}~~ | 已失效 | ${escapeCell(mirror.reason || "后续复测失败")} | ${formatShanghaiTime(mirror.lastChecked)} |`;
}

export function renderReadme(data) {
  const mirrors = Array.isArray(data.mirrors) ? data.mirrors : [];
  const available = mirrors
    .filter((mirror) => mirror.status === "available")
    .sort((a, b) => {
      const verificationOrder =
        ({ probe: 0, "status-page": 1, "rate-limited": 2, restricted: 3 }[a.verification] ?? 4) -
        ({ probe: 0, "status-page": 1, "rate-limited": 2, restricted: 3 }[b.verification] ?? 4);
      return (
        verificationOrder ||
        (a.latencyMs ?? Number.MAX_SAFE_INTEGER) - (b.latencyMs ?? Number.MAX_SAFE_INTEGER) ||
        a.host.localeCompare(b.host)
      );
    });
  const invalid = mirrors
    .filter((mirror) => mirror.status === "invalid")
    .sort(
      (a, b) =>
        String(b.lastAvailable ?? "").localeCompare(String(a.lastAvailable ?? "")) ||
        a.host.localeCompare(b.host),
    );
  const configured = available.filter((mirror) => mirror.verification === "probe");
  const configHosts = (configured.length > 0 ? configured : available)
    .slice(0, 8)
    .map((mirror) => mirror.url);
  const summary = data.summary ?? {
    total: mirrors.length,
    available: available.length,
    invalid: invalid.length,
  };
  const lines = [];

  lines.push("# 国内 Docker Hub 镜像加速源");
  lines.push("");
  lines.push(
    "[![更新工作流](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml/badge.svg)](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml)",
  );
  lines.push("");
  lines.push(
    `> 最近更新：**${formatShanghaiTime(data.updatedAt)}（Asia/Shanghai）**。当前单表共 **${summary.total}** 个国内镜像源：**${summary.available}** 个可用，**${summary.invalid}** 个已失效。`,
  );
  lines.push("");
  lines.push(
    "本项目只维护国内镜像加速源。未连通且国内状态页也不在线的候选不会进入表格；已经进入表格的源在后续复测失败且状态页也不再显示在线时，才会保留并加删除线、写明原因。",
  );
  lines.push("");
  lines.push(
    `探测对象为官方镜像 \`${data.probeImage ?? "library/alpine:latest"}\`。自动测试必须完成 Registry \`/v2/\` 握手、Bearer token 换取（如服务端要求）以及有效 Docker/OCI manifest JSON 拉取；入口页、404、限流、超时、DNS 或 TLS 失败都不会通过。`,
  );
  lines.push("");
  lines.push(
    "> 定时任务运行在 GitHub Actions，通常为海外探测节点。已经入表的国内源若在海外节点临时失败，但 AnyE 或土薯状态仍显示在线，会标记为“可用（状态页）”，不会误加删除线；两边都失败时才标记为已失效。配置前请以自己所在网络的 `docker pull` 实测为准。",
  );
  lines.push("");
  lines.push("## 镜像源列表");
  lines.push("");
  if (mirrors.length === 0) {
    lines.push("当前暂无已入表的国内镜像源。");
  } else {
    lines.push("| 镜像地址 | 名称 | 状态 | 说明 / 失效原因 | 最近测试 |");
    lines.push("| --- | --- | --- | --- | --- |");
    lines.push(...available.map(activeRow));
    lines.push(...invalid.map(invalidRow));
  }
  lines.push("");
  lines.push("### 快速配置 `daemon.json`");
  lines.push("");
  lines.push("下面仅取当前可用源中优先通过匿名实测的前 8 个，可按需删减：");
  lines.push("");
  lines.push("```json");
  lines.push(JSON.stringify({ "registry-mirrors": configHosts }, null, 2));
  lines.push("```");
  lines.push("");
  lines.push(
    "修改 `/etc/docker/daemon.json` 后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`；Docker Desktop 用户可在 **Settings > Docker Engine** 中合并该字段。",
  );
  lines.push("");
  lines.push("## 本地运行");
  lines.push("");
  lines.push("```bash");
  lines.push("npm test");
  lines.push("npm run update");
  lines.push("```");
  lines.push("");
  lines.push(
    "更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。已入表源及其当前状态保存在 [`data/mirrors.json`](data/mirrors.json)，README 表格由同一份数据自动生成。",
  );
  lines.push("");
  lines.push("## License");
  lines.push("");
  lines.push("MIT");
  lines.push("");
  return lines.join("\n");
}
