#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PROBE_IMAGE, probeWithRetry } from "./probe.mjs";
import { renderReadme } from "./render.mjs";
import { collectCandidates } from "./sources.mjs";

const SCRIPT_FILE = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(SCRIPT_FILE), "..");
const DATA_FILE = path.join(ROOT_DIR, "data", "mirrors.json");
const README_FILE = path.join(ROOT_DIR, "README.md");
const CONCURRENCY = Math.max(1, Number(process.env.PROBE_CONCURRENCY || 10));
const MAX_MIRRORS = Math.max(20, Number(process.env.MAX_MIRRORS || 250));

const STATUS_ORDER = { available: 0, invalid: 1 };
const OVERSEAS_REGION_HINT = /美国|香港|日本|东京|新加坡|韩国|欧洲|英国|德国|法国|加拿大|澳大利亚|海外|境外/;
const FOREIGN_HOST_PATTERN = /(^|\.)nat\.tf$|\.pl$/i;
const KNOWN_RESTRICTED_HOSTS = new Set([
  "docker.fnnas.com",
  "docker.hlmirror.com",
  "docker.xuanyuan.run",
  "docker.xuanyuan.dev",
  "mirror.ccs.tencentyun.com",
]);

function mergeAccess(current, incoming) {
  if (!incoming) return current || "public";
  if (!current) return incoming;
  if (current === "private" || incoming === "private") return "private";
  if (current === "public" || incoming === "public") return "public";
  const priority = { public: 0, login: 1, private: 2 };
  return priority[incoming] > priority[current] ? incoming : current;
}

function hasOnlineSignal(candidate) {
  return (candidate.signals ?? []).some((signal) => signal.state === "online");
}

function hasKnownRateLimitNote(candidate) {
  return (candidate.notes ?? []).some((note) => /高负载常 429|429 限流/.test(note));
}

function isKnownRestricted(candidate) {
  return (
    candidate.access === "login" ||
    candidate.access === "private" ||
    KNOWN_RESTRICTED_HOSTS.has(candidate.host)
  );
}

export function isDomesticCandidate(candidate) {
  const host = String(candidate.host ?? "").toLowerCase();
  if (!host || FOREIGN_HOST_PATTERN.test(host)) return false;
  const signalText = (candidate.signals ?? [])
    .map((signal) => `${signal.name ?? ""} ${(signal.tags ?? []).join(" ")}`)
    .join(" ");
  return !OVERSEAS_REGION_HINT.test(signalText);
}

export function combineWithPrevious(currentCandidates, previousMirrors = []) {
  const map = new Map(currentCandidates.map((candidate) => [candidate.host, { ...candidate }]));
  for (const previous of previousMirrors) {
    const host = previous.host;
    if (!host) continue;
    const existing = map.get(host);
    if (!existing) {
      map.set(host, {
        host,
        url: previous.url || `https://${host}`,
        name: previous.name || host,
        access: previous.access || "public",
        sources: [...new Set(previous.sources ?? [])],
        notes: [...new Set(previous.notes ?? [])],
        signals: [],
      });
      continue;
    }
    if ((!existing.name || existing.name === host) && previous.name) existing.name = previous.name;
    existing.access = mergeAccess(previous.access, existing.access);
    existing.sources = [...new Set([...(previous.sources ?? []), ...(existing.sources ?? [])])].sort();
    existing.notes = [...new Set([...(previous.notes ?? []), ...(existing.notes ?? [])])].sort();
  }
  return [...map.values()].sort((a, b) => a.host.localeCompare(b.host));
}

export function classifyTrackedMirror(candidate, probe, wasTracked) {
  if (probe.kind === "available") {
    return { status: "available", verification: "probe", reason: null };
  }
  if (probe.httpStatus === 429 && hasKnownRateLimitNote(candidate)) {
    return {
      status: "available",
      verification: "rate-limited",
      reason: "镜像站返回 HTTP 429，服务端点在线但当前受到限流",
    };
  }
  if (isKnownRestricted(candidate) && hasOnlineSignal(candidate)) {
    const privateNetwork =
      candidate.access === "private" || candidate.host === "mirror.ccs.tencentyun.com";
    return {
      status: "available",
      verification: "restricted",
      reason: privateNetwork
        ? `来源标注仅特定网络或云内网可用；当前探测点：${probe.reason}`
        : `来源标注需登录后使用；当前探测点：${probe.reason}`,
    };
  }
  if (hasOnlineSignal(candidate)) {
    return {
      status: "available",
      verification: "status-page",
      reason: `本次自动实测失败（${probe.reason}）；国内状态页仍显示在线${wasTracked ? "，暂保留" : "，按状态页收录"}`,
    };
  }
  return {
    status: "invalid",
    verification: null,
    reason: probe.reason || "自动探测失败",
  };
}

export async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function runner() {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) return;
      results[current] = await worker(items[current], current);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}

async function readPreviousData() {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw new Error(`无法读取 ${DATA_FILE}: ${error?.message ?? String(error)}`);
  }
}

async function writeIfChanged(file, content) {
  let previous = null;
  try {
    previous = await readFile(file, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (previous === content) return false;
  await writeFile(file, content, "utf8");
  return true;
}

function makeCandidateProbeError(error) {
  return {
    kind: "failed",
    reason: `探测脚本异常（${error?.message ?? String(error)}）`,
    httpStatus: null,
    v2Status: null,
    manifestStatus: null,
    latencyMs: null,
    tokenUsed: false,
    authRequired: false,
    retryable: false,
    attempts: 1,
  };
}

export async function runUpdate({
  collect = collectCandidates,
  probe = probeWithRetry,
  logger = console,
  now = () => new Date().toISOString(),
} = {}) {
  const updatedAt = now();
  const previousData = await readPreviousData();
  const previousMirrors = previousData?.mirrors ?? [];
  const previousByHost = new Map(previousMirrors.map((mirror) => [mirror.host, mirror]));
  const { candidates: discoveredAll, sourceRuns } = await collect({ logger });
  const discoveredDomestic = discoveredAll.filter(isDomesticCandidate);
  let candidates = combineWithPrevious(discoveredDomestic, previousMirrors);
  if (candidates.length === 0) {
    throw new Error("没有抓到任何国内候选，且本地没有已入表历史，无法更新");
  }
  if (candidates.length > MAX_MIRRORS) {
    logger.warn(`[update] 候选源 ${candidates.length} 个，超过上限 ${MAX_MIRRORS}，按在线信号和收录来源数截断`);
    candidates = candidates
      .slice()
      .sort(
        (a, b) =>
          Number(hasOnlineSignal(b)) - Number(hasOnlineSignal(a)) ||
          (b.sources?.length ?? 0) - (a.sources?.length ?? 0) ||
          a.host.localeCompare(b.host),
      )
      .slice(0, MAX_MIRRORS)
      .sort((a, b) => a.host.localeCompare(b.host));
  }
  logger.log(
    `[update] ${sourceRuns.filter((run) => run.ok).length}/${sourceRuns.length} 个来源抓取成功；国内候选 ${discoveredDomestic.length} 个，已入表历史 ${previousMirrors.length} 个，共探测 ${candidates.length} 个（并发 ${CONCURRENCY}）`,
  );

  let completed = 0;
  const probed = await mapLimit(candidates, CONCURRENCY, async (candidate) => {
    let result;
    try {
      result = await probe(candidate.url);
    } catch (error) {
      result = makeCandidateProbeError(error);
    }
    completed += 1;
    const tracked = previousByHost.has(candidate.host);
    const visual = result.kind === "available" ? "OK" : tracked ? "FAIL" : "SKIP";
    logger.log(
      `[probe ${String(completed).padStart(3, " ")}/${candidates.length}] ${visual} ${candidate.host}${result.kind === "available" ? ` (${result.latencyMs}ms)` : ` - ${result.reason}`}`,
    );
    return { candidate, probe: result };
  });

  const mirrors = [];
  for (const { candidate, probe } of probed) {
    const previous = previousByHost.get(candidate.host);
    const wasTracked = Boolean(previous);
    const classification = classifyTrackedMirror(candidate, probe, wasTracked);
    if (!wasTracked && classification.status !== "available") {
      logger.log(`[skip] ${candidate.host} 尚未连通，按初始化规则不写入表格`);
      continue;
    }
    mirrors.push({
      host: candidate.host,
      url: candidate.url,
      name: candidate.name || candidate.host,
      access: candidate.access || "public",
      status: classification.status,
      verification: classification.verification,
      reason: classification.reason,
      httpStatus: probe.httpStatus ?? null,
      v2Status: probe.v2Status ?? null,
      manifestStatus: probe.manifestStatus ?? null,
      tokenUsed: Boolean(probe.tokenUsed),
      attempts: probe.attempts ?? 1,
      latencyMs: probe.latencyMs ?? null,
      sources: [...new Set(candidate.sources ?? [])].sort(),
      notes: [...new Set(candidate.notes ?? [])].sort(),
      directorySignals: candidate.signals ?? [],
      firstListed: previous?.firstListed ?? previous?.firstSeen ?? updatedAt,
      lastChecked: updatedAt,
      lastAvailable: probe.kind === "available" ? updatedAt : previous?.lastAvailable ?? null,
      consecutiveFailures: probe.kind === "available" ? 0 : (previous?.consecutiveFailures ?? 0) + 1,
    });
  }

  mirrors.sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.host.localeCompare(b.host),
  );
  const summary = {
    total: mirrors.length,
    available: mirrors.filter((mirror) => mirror.status === "available").length,
    invalid: mirrors.filter((mirror) => mirror.status === "invalid").length,
  };
  const data = {
    schemaVersion: 2,
    updatedAt,
    timezone: "Asia/Shanghai",
    schedule: "02:00 UTC Mon-Fri (10:00 Asia/Shanghai)",
    probeImage: PROBE_IMAGE,
    domesticOnly: true,
    trackingPolicy: "initial-available-only; strike-after-listing",
    summary,
    sourceRuns,
    mirrors: mirrors.slice().sort((a, b) => a.host.localeCompare(b.host)),
  };

  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  const dataChanged = await writeIfChanged(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
  const readmeChanged = await writeIfChanged(README_FILE, renderReadme(data));
  logger.log(
    `[update] 完成：表格 ${summary.total} 行，可用 ${summary.available}，已失效 ${summary.invalid}；未连通的新候选已忽略；data=${dataChanged ? "已更新" : "无变化"}，README=${readmeChanged ? "已更新" : "无变化"}`,
  );
  return data;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SCRIPT_FILE)) {
  runUpdate().catch((error) => {
    console.error(`[update] 更新失败: ${error?.stack ?? String(error)}`);
    process.exitCode = 1;
  });
}
