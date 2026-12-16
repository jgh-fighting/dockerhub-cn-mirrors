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

const STATUS_ORDER = { available: 0, limited: 1, invalid: 2 };

function mergeAccess(current, incoming) {
  if (!incoming) return current || "public";
  if (!current) return incoming;
  if (current === "private" || incoming === "private") return "private";
  if (current === "public" || incoming === "public") return "public";
  const priority = { public: 0, login: 1, private: 2 };
  return priority[incoming] > priority[current] ? incoming : current;
}

function signalKey(signal) {
  return JSON.stringify(signal);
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
        signals: previous.directorySignals ?? [],
      });
      continue;
    }
    if ((!existing.name || existing.name === host) && previous.name) existing.name = previous.name;
    existing.access = mergeAccess(previous.access, existing.access);
    existing.sources = [...new Set([...(previous.sources ?? []), ...(existing.sources ?? [])])].sort();
    existing.notes = [...new Set([...(previous.notes ?? []), ...(existing.notes ?? [])])].sort();
    const signals = [...(previous.directorySignals ?? []), ...(existing.signals ?? [])];
    const seen = new Set();
    existing.signals = signals.filter((signal) => {
      const key = signalKey(signal);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return [...map.values()].sort((a, b) => a.host.localeCompare(b.host));
}

function hasOnlineSignal(candidate) {
  return (candidate.signals ?? []).some((signal) => signal.state === "online");
}

function hasConstraintNote(candidate) {
  return (candidate.notes ?? []).some((note) =>
    /内网|登录|登陆|令牌|白名单|付费|专业版|会员|中国地区|国内地区|仅限.*地区/.test(note),
  );
}

export function classifyMirror(candidate, probe) {
  if (probe.kind === "available") {
    return { status: "available", reason: null };
  }
  if (probe.httpStatus === 429) {
    return {
      status: "limited",
      reason: "镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效",
    };
  }
  const online = hasOnlineSignal(candidate);
  const constrained =
    candidate.access === "login" ||
    candidate.access === "private" ||
    online ||
    hasConstraintNote(candidate);
  if (!constrained) {
    return { status: "invalid", reason: probe.reason || "自动探测失败" };
  }

  let reason;
  if (candidate.access === "private") {
    reason = `来源标注仅特定网络或云内网可用；当前探测点：${probe.reason}`;
  } else if (candidate.access === "login") {
    reason = `来源标注需登录后使用；匿名探测：${probe.reason}`;
  } else if (online) {
    reason = `第三方状态页仍显示在线；当前探测点失败：${probe.reason}`;
  } else {
    reason = `来源标注存在地区、白名单或令牌限制；当前探测点：${probe.reason}`;
  }
  return { status: "limited", reason };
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
  const { candidates: discoveredCandidates, sourceRuns } = await collect({ logger });
  let candidates = combineWithPrevious(discoveredCandidates, previousMirrors);
  if (candidates.length === 0) {
    throw new Error("没有抓到任何镜像源，且本地没有历史数据，无法更新");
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
  const previousByHost = new Map(previousMirrors.map((mirror) => [mirror.host, mirror]));
  logger.log(
    `[update] ${sourceRuns.filter((run) => run.ok).length}/${sourceRuns.length} 个来源抓取成功，共 ${candidates.length} 个去重候选，开始并发探测（并发 ${CONCURRENCY}）`,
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
    const visual = result.kind === "available" ? "OK" : "FAIL";
    logger.log(
      `[probe ${String(completed).padStart(3, " ")}/${candidates.length}] ${visual} ${candidate.host}${result.kind === "available" ? ` (${result.latencyMs}ms)` : ` - ${result.reason}`}`,
    );
    return { candidate, probe: result };
  });

  const mirrors = probed.map(({ candidate, probe }) => {
    const previous = previousByHost.get(candidate.host);
    const classification = classifyMirror(candidate, probe);
    return {
      host: candidate.host,
      url: candidate.url,
      name: candidate.name || candidate.host,
      access: candidate.access || "public",
      status: classification.status,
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
      firstSeen: previous?.firstSeen ?? updatedAt,
      lastChecked: updatedAt,
      lastAvailable: classification.status === "available" ? updatedAt : previous?.lastAvailable ?? null,
      consecutiveFailures:
        classification.status === "available" ? 0 : (previous?.consecutiveFailures ?? 0) + 1,
    };
  });

  mirrors.sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.host.localeCompare(b.host),
  );
  const summary = {
    total: mirrors.length,
    available: mirrors.filter((mirror) => mirror.status === "available").length,
    limited: mirrors.filter((mirror) => mirror.status === "limited").length,
    invalid: mirrors.filter((mirror) => mirror.status === "invalid").length,
  };
  const data = {
    schemaVersion: 1,
    updatedAt,
    timezone: "Asia/Shanghai",
    schedule: "02:00 UTC Mon-Fri (10:00 Asia/Shanghai)",
    probeImage: PROBE_IMAGE,
    summary,
    sourceRuns,
    mirrors: mirrors.slice().sort((a, b) => a.host.localeCompare(b.host)),
  };

  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  const dataChanged = await writeIfChanged(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
  const readmeChanged = await writeIfChanged(README_FILE, renderReadme(data));
  logger.log(
    `[update] 完成：可用 ${summary.available}，受限 ${summary.limited}，失效 ${summary.invalid}，候选 ${summary.total}；data=${dataChanged ? "已更新" : "无变化"}，README=${readmeChanged ? "已更新" : "无变化"}`,
  );
  return data;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SCRIPT_FILE)) {
  runUpdate().catch((error) => {
    console.error(`[update] 更新失败: ${error?.stack ?? String(error)}`);
    process.exitCode = 1;
  });
}
