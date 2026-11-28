#!/usr/bin/env node
/*
Purpose: Exercise the compiled Genomics Caddy MCP process without exposing
private report or genotype content.
Usage: `pnpm run audit:mcp` after a local Tauri build, or set
GENOMICS_MCP_EXECUTABLE to an alternate compiled binary.
Privacy: Only protocol/tool counts and aggregate status fields are printed.
*/

import { access, mkdtemp, rm, stat } from "node:fs/promises";
import { execFile, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const projectRoot = resolve(new URL("..", import.meta.url).pathname);
const executable = process.env.GENOMICS_MCP_EXECUTABLE
  ? resolve(projectRoot, process.env.GENOMICS_MCP_EXECUTABLE)
  : resolve(projectRoot, "src-tauri/target/debug/DNA-Tools");
const fixtureAudit = process.argv.includes("--write-fixture");
const seedExecutable = resolve(projectRoot, "src-tauri/target/debug/seed_mcp_fixture");
const execFileAsync = promisify(execFile);
const timeoutMs = parsePositiveInteger(process.env.GENOMICS_MCP_AUDIT_TIMEOUT_MS, 120_000);
const configuredSampleId = parseOptionalInteger(process.env.GENOMICS_MCP_SAMPLE_ID);
const authToken = process.env.GENOMICS_MCP_TOKEN?.trim() || "";

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseOptionalInteger(value) {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function withAuth(params = {}) {
  return authToken ? { ...params, _meta: { authToken } } : params;
}

function summarizeStatus(status) {
  const tiers = Array.isArray(status?.tiers) ? status.tiers : [];
  const assets = tiers.flatMap((tier) => Array.isArray(tier?.assets) ? tier.assets : []);
  return {
    tiers: tiers.length,
    assets: assets.length,
    localAssets: assets.filter((asset) => asset?.local_present === true).length,
    updates: Number.isInteger(status?.total_updates_available) ? status.total_updates_available : -1,
    indexedRows: assets.reduce((total, asset) => {
      const rows = Number.isInteger(asset?.row_count) && asset.row_count > 0 ? asset.row_count : 0;
      return total + rows;
    }, 0),
    remoteChecked: Number.isInteger(status?.remote_check?.assets_checked)
      ? status.remote_check.assets_checked
      : -1,
    remoteFailed: Number.isInteger(status?.remote_check?.assets_failed)
      ? status.remote_check.assets_failed
      : -1,
    headFallbacks: Number.isInteger(status?.remote_check?.head_fallbacks)
      ? status.remote_check.head_fallbacks
      : -1,
    remoteTimedOut: status?.remote_check?.timed_out === true,
    checkedAt: Number.isInteger(status?.checked_at) ? status.checked_at : -1,
    partialDownloadFiles: Number.isInteger(status?.runtime_artifacts?.partial_download_files)
      ? status.runtime_artifacts.partial_download_files
      : -1,
    partialDownloadBytes: Number.isInteger(status?.runtime_artifacts?.partial_download_bytes)
      ? status.runtime_artifacts.partial_download_bytes
      : -1,
    sqliteSidecarFiles: Number.isInteger(status?.runtime_artifacts?.sqlite_sidecar_files)
      ? status.runtime_artifacts.sqlite_sidecar_files
      : -1,
    rebuildableCacheRows: Number.isInteger(status?.runtime_artifacts?.rebuildable_cache_rows)
      ? status.runtime_artifacts.rebuildable_cache_rows
      : -1,
  };
}

function toolPayload(result, method) {
  const text = result?.content?.find((item) => item?.type === "text")?.text;
  assert(typeof text === "string" && text.length > 0, `${method} returned no text payload`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${method} returned an invalid JSON tool payload`);
  }
}

async function prepareFixture() {
  const fixtureDir = await mkdtemp(join(tmpdir(), "genomics-caddy-mcp-audit-"));
  try {
    try {
      await access(seedExecutable);
    } catch {
      await execFileAsync(
        "cargo",
        [
          "build",
          "--quiet",
          "--manifest-path",
          resolve(projectRoot, "src-tauri/Cargo.toml"),
          "-p",
          "genomics-caddy-dev-bins",
          "--bin",
          "seed_mcp_fixture",
        ],
        { cwd: projectRoot, timeout: timeoutMs, maxBuffer: 1_000_000 },
      );
    }
    await execFileAsync(seedExecutable, [fixtureDir], {
      cwd: projectRoot,
      timeout: timeoutMs,
      maxBuffer: 1_000_000,
    });
    return fixtureDir;
  } catch {
    await rm(fixtureDir, { recursive: true, force: true });
    throw new Error("Could not prepare the disposable MCP fixture");
  }
}

/**
 * A debug binary resolves its default data folder beside itself, so a cleaned
 * `src-tauri/target` would otherwise audit an empty directory. Prefer the
 * repository's `App/Data` unless the caller set GENOMICS_DATA_DIR.
 */
async function localDataDir() {
  if (process.env.GENOMICS_DATA_DIR?.trim()) return null;
  const candidate = resolve(projectRoot, "App/Data");
  try {
    return (await stat(candidate)).isDirectory() ? candidate : null;
  } catch {
    return null;
  }
}

async function run() {
  await access(executable);
  const defaultDataDir = fixtureAudit ? null : await localDataDir();
  const fixtureDir = fixtureAudit ? await prepareFixture() : null;
  const child = spawn(executable, fixtureAudit ? ["--mcp", "--mcp-write"] : ["--mcp"], {
    cwd: projectRoot,
    env: fixtureDir
      ? { ...process.env, GENOMICS_DATA_DIR: fixtureDir }
      : defaultDataDir
        ? { ...process.env, GENOMICS_DATA_DIR: defaultDataDir }
        : process.env,
    stdio: ["pipe", "pipe", "pipe"],
  });

  let nextId = 1;
  let buffered = "";
  let settled = false;
  const pending = new Map();

  const rejectPending = (error) => {
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  };

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffered += chunk;
    let newline;
    while ((newline = buffered.indexOf("\n")) >= 0) {
      const line = buffered.slice(0, newline).trim();
      buffered = buffered.slice(newline + 1);
      if (!line) continue;
      let response;
      try {
        response = JSON.parse(line);
      } catch {
        rejectPending(new Error("MCP emitted a non-JSON response"));
        return;
      }
      const request = pending.get(response.id);
      if (!request) continue;
      pending.delete(response.id);
      if (response.error) {
        request.reject(new Error(`MCP ${request.method} returned an error`));
      } else {
        request.resolve(response.result);
      }
    }
  });
  // Drain stderr for a clean child-process lifecycle, but never print it:
  // diagnostics can contain local paths or other user-environment details.
  child.stderr.resume();
  child.on("error", (error) => rejectPending(new Error(`MCP process could not start: ${error.message}`)));
  child.on("close", () => {
    if (!settled) rejectPending(new Error("MCP process exited before the audit completed"));
  });

  const request = (method, params = {}) => {
    const id = nextId++;
    return new Promise((resolveResponse, rejectResponse) => {
      pending.set(id, { method, resolve: resolveResponse, reject: rejectResponse });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  };

  const requestWithTimeout = async (method, params = {}) => {
    let timer;
    try {
      return await Promise.race([
        request(method, params),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${method} timed out`)), timeoutMs);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    await requestWithTimeout("initialize", withAuth());
    const toolCatalog = await requestWithTimeout("tools/list", withAuth());
    const toolNames = new Set(
      Array.isArray(toolCatalog?.tools)
        ? toolCatalog.tools.map((tool) => tool?.name).filter((name) => typeof name === "string")
        : [],
    );
    for (const required of ["get_offline_update_status", "reload_report"]) {
      assert(toolNames.has(required), `MCP tool catalog is missing ${required}`);
    }
    if (fixtureAudit) {
      assert(
        toolNames.has("sync_offline_asset"),
        "write-enabled MCP tool catalog is missing sync_offline_asset",
      );
    } else {
      assert(
        !toolNames.has("sync_offline_asset"),
        "read-only MCP tool catalog exposed sync_offline_asset",
      );
    }

    const status = toolPayload(
      await requestWithTimeout("tools/call", withAuth({
        name: "get_offline_update_status",
        arguments: {},
      })),
      "get_offline_update_status",
    );
    const statusSummary = summarizeStatus(status);
    assert(statusSummary.tiers > 0, "MCP status returned no resource tiers");
    assert(statusSummary.updates >= 0, "MCP status omitted its update count");
    assert(statusSummary.remoteChecked >= 0, "MCP status omitted remote probe count");
    assert(statusSummary.remoteFailed >= 0, "MCP status omitted remote probe failures");
    assert(statusSummary.headFallbacks >= 0, "MCP status omitted HEAD fallback count");
    assert(statusSummary.checkedAt > 0, "MCP status omitted its check timestamp");
    assert(statusSummary.partialDownloadFiles >= 0, "MCP status omitted partial-download count");
    assert(statusSummary.partialDownloadBytes >= 0, "MCP status omitted partial-download bytes");
    assert(statusSummary.sqliteSidecarFiles >= 0, "MCP status omitted SQLite sidecar count");
    assert(statusSummary.rebuildableCacheRows >= 0, "MCP status omitted cache-row count");
    assert(
      statusSummary.headFallbacks <= statusSummary.remoteChecked,
      "MCP status returned an invalid HEAD fallback count",
    );
    assert(
      statusSummary.remoteTimedOut || statusSummary.remoteFailed <= statusSummary.remoteChecked,
      "MCP status returned an invalid remote probe summary",
    );

    const samples = toolPayload(
      await requestWithTimeout("tools/call", withAuth({
        name: "list_samples",
        arguments: {},
      })),
      "list_samples",
    );
    assert(Array.isArray(samples), "MCP list_samples returned an invalid result");
    const sampleId = fixtureAudit
      ? 1
      : configuredSampleId ?? samples.find((sample) => Number.isInteger(sample?.id))?.id;
    assert(Number.isInteger(sampleId) && sampleId > 0, "MCP audit requires an imported sample");

    if (fixtureAudit) {
      const blockedIndex = toolPayload(
        await requestWithTimeout("tools/call", withAuth({
          name: "sync_offline_asset",
          arguments: { asset_id: "tier2_variant_locus", sample_id: sampleId },
        })),
        "sync_offline_asset before liftover",
      );
      assert(Array.isArray(blockedIndex?.assets_synced), "MCP fixture blocked sync omitted assets_synced");
      assert(
        !blockedIndex.assets_synced.includes("tier2_variant_locus"),
        "MCP fixture built the DNA-derived variant index before liftover was installed",
      );
      assert(
        blockedIndex.messages?.some((message) =>
          typeof message === "string" && message.includes("Install the liftover chain before analyzing profile data")),
        "MCP fixture did not explain why variant indexing was blocked before liftover",
      );
      assert(
        blockedIndex?.final_status && typeof blockedIndex.final_status === "object",
        "MCP fixture blocked sync omitted final_status",
      );
      assert(
        !Object.prototype.hasOwnProperty.call(blockedIndex, "genotype"),
        "MCP fixture blocked sync exposed genotype data",
      );

      const downloadedSync = toolPayload(
        await requestWithTimeout("tools/call", withAuth({
          name: "sync_offline_asset",
          arguments: { asset_id: "liftover_chain", sample_id: sampleId },
        })),
        "sync_offline_asset liftover_chain",
      );
      assert(
        downloadedSync.assets_synced?.includes("liftover_chain"),
        "MCP fixture download did not import the liftover chain",
      );
      assert(
        downloadedSync?.final_status && typeof downloadedSync.final_status === "object",
        "MCP fixture download omitted final_status",
      );
      assert(
        downloadedSync.final_status.total_updates_available === 0,
        "MCP fixture download left an update flag after its final status probe",
      );
      assert(
        downloadedSync.final_status.remote_check?.assets_checked === 1 &&
          downloadedSync.final_status.remote_check?.assets_failed === 0 &&
          downloadedSync.final_status.remote_check?.timed_out === false,
        "MCP fixture download did not reach a successful terminal remote status",
      );
      assert(
        !Object.prototype.hasOwnProperty.call(downloadedSync, "genotype"),
        "MCP fixture download exposed genotype data",
      );

      const indexed = toolPayload(
        await requestWithTimeout("tools/call", withAuth({
          name: "sync_offline_asset",
          arguments: { asset_id: "tier2_variant_locus", sample_id: sampleId },
        })),
        "sync_offline_asset after liftover",
      );
      assert(Array.isArray(indexed?.assets_synced), "MCP fixture index sync omitted assets_synced");
      assert(
        indexed.assets_synced.includes("tier2_variant_locus"),
        "MCP fixture did not build the Tier 2 resource after liftover installation",
      );
      assert(
        indexed?.final_status && typeof indexed.final_status === "object",
        "MCP fixture index sync omitted final_status",
      );
      assert(
        !Object.prototype.hasOwnProperty.call(indexed, "genotype"),
        "MCP fixture index sync exposed genotype data",
      );
    }

    const reload = toolPayload(
      await requestWithTimeout("tools/call", withAuth({
        name: "reload_report",
        arguments: { sample_id: sampleId },
      })),
      "reload_report",
    );
    assert(reload?.status === "ready", "MCP report reload did not reach status=ready");
    assert(Number.isInteger(reload?.sample_id), "MCP report reload omitted sample identity");
    assert(Array.isArray(reload?.report?.sections), "MCP report reload omitted report sections");

    console.log("PASS: MCP runtime audit");
    console.log(
      `  tools=${toolNames.size}; tiers=${statusSummary.tiers}; assets=${statusSummary.assets}; ` +
      `local_assets=${statusSummary.localAssets}; updates=${statusSummary.updates}; ` +
      `indexed_rows=${statusSummary.indexedRows}; remote_checked=${statusSummary.remoteChecked}; ` +
      `remote_failed=${statusSummary.remoteFailed}; remote_timed_out=${statusSummary.remoteTimedOut}; ` +
      `head_fallbacks=${statusSummary.headFallbacks}; ` +
      `checked_at=${statusSummary.checkedAt}; partial_downloads=${statusSummary.partialDownloadFiles}; ` +
      `partial_download_bytes=${statusSummary.partialDownloadBytes}; sqlite_sidecars=${statusSummary.sqliteSidecarFiles}; ` +
      `rebuildable_cache_rows=${statusSummary.rebuildableCacheRows}; ` +
      `reload=ready; sections=${reload.report.sections.length}`,
    );
  } finally {
    settled = true;
    child.stdin.end();
    if (!child.killed) child.kill();
    await new Promise((resolveClose) => {
      if (child.exitCode !== null) {
        resolveClose();
        return;
      }
      const timer = setTimeout(resolveClose, 1_000);
      child.once("close", () => {
        clearTimeout(timer);
        resolveClose();
      });
    });
    if (fixtureDir) await rm(fixtureDir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(`FAIL: MCP runtime audit — ${error.message}`);
  process.exitCode = 1;
});
