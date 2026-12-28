#!/usr/bin/env node
// ./scripts/capture_readme_screenshots.mjs
/**
 * Purpose: Capture README gallery frames (dark + light) and a looping WebP.
 * How to run: seed a fresh library under /tmp with the synthetic example
 *             (`seed_demo_profile`), start the desktop app on it with
 *             `GENOMICS_AGENT_UI=1`, set Settings > Data & updates to look for
 *             updates only when asked (so no banner appears), then
 *             `node ./scripts/capture_readme_screenshots.mjs`
 * Inputs: live agent-UI endpoint (`pnpm run agent-ui:url`).
 * Outputs: `docs/images/readme-*-dark.png`, `readme-*-light.png`, and
 *          `readme-*.webp` (animated dark→light). Aggregate logs only.
 * Notes: Waits out the 2500ms theme veil before capture. Point XDG_DATA_HOME,
 *        XDG_CONFIG_HOME and XDG_CACHE_HOME at /tmp too, so theme changes do not
 *        touch your own app. Aborts if home-directory or LAN-looking text is on
 *        screen. Never prints genotype values, profile names, or image payloads.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { resolveAgentUiEndpoint } from "./lib/agentUiEndpoint.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "docs/images");
const THEME_TRANSITION_MS = 3200;
const shots = [
  { file: "readme-report-simple", clicks: ["Report", "Overview"], waitFor: "The short version" },
  { file: "readme-health", clicks: ["Report", "Health & medicines"], waitFor: "Review first" },
  { file: "readme-databases", clicks: ["Databases"], waitFor: "What each one adds" },
];

let endpoint;

async function ui(method, body) {
  const path = method === "snapshot" ? "/ui/snapshot" : `/ui/${method}`;
  const response = await fetch(`${endpoint.url}${path}`, {
    method: method === "snapshot" ? "GET" : "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(endpoint.token ? { "X-Genomics-Agent-Ui-Token": endpoint.token } : {}),
    },
    body: method === "snapshot" ? undefined : JSON.stringify(body ?? {}),
  });
  const payload = await response.json();
  if (!response.ok) {
    const detail = typeof payload?.error === "string" ? payload.error : `HTTP ${response.status}`;
    throw new Error(`${method} ${detail}`);
  }
  return payload;
}

function summarizeSnapshot(snapshot) {
  return {
    hasReport: Boolean(snapshot?.hasReport),
    tab: snapshot?.activeTab ?? "",
    mode: snapshot?.layout?.activePresentationMode ?? null,
    sections: snapshot?.sectionCount ?? 0,
    cards: snapshot?.layout?.markerCardCount ?? 0,
  };
}

async function clickOptional(text) {
  const result = await ui("clickText", { text });
  return result?.ok !== false;
}

async function click(text) {
  if (!(await clickOptional(text))) throw new Error(`could not click ${JSON.stringify(text)}`);
  await sleep(500);
}

/** Appearance lives in Settings > General. */
async function applyTheme(label) {
  await click("Settings");
  await click("General");
  await click(label);
  await sleep(THEME_TRANSITION_MS);
  await click("Close settings");
}

async function assertPublicSafe() {
  const needles = ["/home/", "Users\\", "192.168.", "10.0.", "172.16."];
  for (const needle of needles) {
    const result = await ui("queryText", { text: needle });
    if (Number(result?.count) > 0) {
      throw new Error(`public screenshot would leak on-screen text matching ${JSON.stringify(needle)}`);
    }
  }
}

async function capturePng(pngPath) {
  mkdirSync(outDir, { recursive: true });
  const payload = await ui("capture", {});
  const byteLen = Number(payload?.byte_len) || 0;
  const encoded = typeof payload?.png_base64 === "string" ? payload.png_base64 : "";
  if (!encoded || byteLen < 8_000) {
    throw new Error(`capture too small (${byteLen} bytes)`);
  }
  writeFileSync(pngPath, Buffer.from(encoded, "base64"));
  console.log(`captured ${byteLen} bytes -> ${pngPath.split("/").pop()}`);
}

function writeAnimatedWebp(base) {
  const helper = join(root, "scripts/lib/make_theme_webp.py");
  const result = spawnSync(
    "python3",
    [
      helper,
      "--dark",
      join(outDir, `${base}-dark.png`),
      "--light",
      join(outDir, `${base}-light.png`),
      "--out",
      join(outDir, `${base}.webp`),
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || "animated webp encode failed").trim());
  }
  process.stdout.write(result.stdout);
}

async function waitForReport() {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    try {
      const snapshot = await ui("snapshot");
      if (snapshot?.hasReport) return;
    } catch {
      // Window may still be booting.
    }
    await sleep(1000);
  }
  throw new Error("report did not become ready for screenshots");
}

async function waitForVisibleText(needle, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await ui("queryText", { text: needle });
    if (Number(result?.count) > 0) return;
    await sleep(1000);
  }
  throw new Error(`screenshot wait expired before seeing ${JSON.stringify(needle)}`);
}

async function captureTheme(theme) {
  for (const shot of shots) {
    for (const text of shot.clicks) await click(text);
    await waitForVisibleText(shot.waitFor);
    // The update banner is noise in a product shot; it is absent when nothing is waiting.
    await clickOptional("Hide this notice until something changes");
    await sleep(900);
    await assertPublicSafe();
    console.log(`capture_readme_screenshots: ${shot.file} ${theme}`);
    await capturePng(join(outDir, `${shot.file}-${theme}.png`));
  }
}

async function main() {
  endpoint = await resolveAgentUiEndpoint();
  try {
    await ui("resize", { width: 1440, height: 920 });
  } catch (error) {
    console.log(`capture_readme_screenshots: resize skipped (${error instanceof Error ? error.message : error})`);
  }
  await sleep(400);
  await waitForReport();
  // A fresh synthetic profile asks about sex once; keep the DNA result.
  await clickOptional("Use DNA result");

  await applyTheme("Dark");
  await captureTheme("dark");
  await applyTheme("Light");
  await captureTheme("light");
  for (const shot of shots) {
    writeAnimatedWebp(shot.file);
  }
  console.log(`capture_readme_screenshots: wrote ${shots.length} animated WebP galleries under docs/images/`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
