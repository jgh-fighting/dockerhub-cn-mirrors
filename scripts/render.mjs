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

function activeRow(mirror) {
  const viaStatusPage = mirror.verification === "status-page";
  const status = viaStatusPage ? "可用（状态页）" : "可用";
  const note = viaStatusPage
    ? mirror.reason || "本次自动实测未通过，但国内状态页仍显示在线"
    : "匿名 manifest 实测通过";
  return `| [https://${mirror.host}](https://${mirror.host}) | ${escapeCell(mirror.name)} | ${status} | ${escapeCell(note)} | ${formatShanghaiTime(mirror.lastChecked)} | ${escapeCell(formatSources(mirror.sources))} |`;
}

function invalidRow(mirror) {
  return `| ~~https://${mirror.host}~~ | ~~${escapeCell(mirror.name)}~~ | 已失效 | ${escapeCell(mirror.reason || "后续复测失败")} | ${formatShanghaiTime(mirror.lastChecked)} | ${escapeCell(formatSources(mirror.sources))} |`;
}

export function renderReadme(data) {
  const mirrors = Array.isArray(data.mirrors) ? data.mirrors : [];
  const available = mirrors
    .filter((mirror) => mirror.status === "available")
    .sort((a, b) => {
      const verificationOrder =
        Number(a.verification === "status-page") - Number(b.verification === "status-page");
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
  const configured = available.filter((mirror) => mirror.verification !== "status-page");
  const configHosts = (configured.length > 0 ? configured : available)
    .slice(0, 8)
    .map((mirror) => mirror.url);
  const summary = data.summary ?? {
    total: mirrors.length,
    available: available.length,
    invalid: invalid.length,
  };
  const sourceRuns = Array.isArray(data.sourceRuns) ? data.sourceRuns : [];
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
    "本项目只维护国内镜像加速源，初始化时只写入匿名真实拉取成功的源。未连通的新候选不会出现在表格中；只有已经进入表格的源，在后续复测失败时才保留并加删除线、写明原因。",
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
    lines.push("| 镜像地址 | 名称 | 状态 | 说明 / 失效原因 | 最近测试 | 收录来源 |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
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
  lines.push("## 收录与更新规则");
  lines.push("");
  lines.push("1. 只保留来自国内镜像清单、面向中国大陆网络使用的加速源；AnyE 明确标注位于美国、香港、日本等境外地区的节点不纳入。");
  lines.push("2. 初始化时只收录本次匿名真实拉取成功的国内源；没有连通的新候选只参与后续探测，不会写进表格。");
  lines.push("3. 每个已入表源都会继续复测。后续某次测试失败，且 AnyE、土薯也没有显示在线时，才把它标记为已失效，并加上删除线和具体原因。");
  lines.push("4. 已加删除线的源如果在后续测试中恢复，会自动取消删除线并回到可用状态。");
  lines.push("5. 定时任务配置为 `02:00 UTC` 的周一至周五，即北京时间工作日 10:00；GitHub Actions 的定时触发可能有少量排队延迟。");
  lines.push("");
  lines.push("## 数据来源");
  lines.push("");
  if (sourceRuns.length === 0) {
    lines.push("- 暂无本次抓取记录。");
  } else {
    for (const run of sourceRuns) {
      const status = run.ok
        ? `抓取成功，解析 ${run.count} 个唯一候选`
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
    "更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。已入表源及其当前状态保存在 [`data/mirrors.json`](data/mirrors.json)，README 表格由同一份数据自动生成。",
  );
  lines.push("");
  lines.push("## License");
  lines.push("");
  lines.push("MIT");
  lines.push("");
  return lines.join("\n");
}
