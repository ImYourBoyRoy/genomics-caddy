#!/usr/bin/env node
// ./scripts/release_smoke.mjs
/**
 * Purpose: Launch each packaged app for this OS and prove it starts, then upgrade the previous
 *          release in place and prove the new build keeps using that library.
 * How to run: `node ./scripts/release_smoke.mjs --dir RELEASE_DIR [--previous-dir OLD_DIR]`
 *             On Linux wrap it in `dbus-run-session -- xvfb-run -a`.
 * Inputs: release assets (AppImage; DMG and app.tar.gz; portable zip and NSIS setup).
 * Outputs: PASS lines, or exit 1 with the app's last output.
 * "Started" means: the data layout exists, `user_genome.db` exists (the native setup does not
 * create it, only calls from the loaded interface do, so a blank window fails) and the process is
 * still alive some seconds later.
 * Notes: meant for a throwaway CI runner; the NSIS check installs into the runner's profile.
 */

import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const EXE = "DNA-Tools";
const PRODUCT = "Genomics Caddy";
const START_TIMEOUT_MS = 180_000;
const STAY_UP_MS = 20_000;
const SENTINEL = join("exports", "upgrade-sentinel.txt");

const PLANS = {
  linux: [{ kind: "appimage", asset: /\.AppImage$/, upgrade: true }],
  darwin: [
    { kind: "macos-dmg", asset: /\.dmg$/, upgrade: false },
    { kind: "macos-tarball", asset: /\.app\.tar\.gz$/, upgrade: true },
  ],
  win32: [
    { kind: "windows-portable", asset: /^GenomicsCaddy-portable-windows\.zip$/, upgrade: true },
    { kind: "windows-installer", asset: /-setup\.exe$/, upgrade: false },
  ],
};

export function layoutProblems(dataDir) {
  const missing = [
    "samples",
    "references",
    "marker-packs",
    "raw_downloads",
    "genomics_caddy.log",
    "user_genome.db",
  ].filter((name) => !existsSync(join(dataDir, name)));
  const packs = join(dataDir, "marker-packs");
  if (existsSync(packs) && !readdirSync(packs).some((name) => name.endsWith(".json"))) {
    missing.push("marker-packs/*.json");
  }
  return missing;
}

/** How many times an app has started with this library. */
export function launchCount(dataDir) {
  const log = join(dataDir, "genomics_caddy.log");
  if (!existsSync(log)) return 0;
  return readFileSync(log, "utf8").split("application logger initialized").length - 1;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", timeout: 300_000, ...options });
  if (result.status !== 0) {
    throw new Error(`${command} failed (${result.error?.message ?? `status ${result.status}`})`);
  }
}

function bundleIn(dir) {
  const name = readdirSync(dir).find((entry) => entry.endsWith(".app"));
  if (!name) throw new Error(`no .app in ${dir}`);
  return join(dir, name);
}

/** Put the package in place (over an older one for an upgrade) and return the executable. */
function install(kind, artifact, work) {
  // Not "app": the app treats a folder of that name as the repository's staged layout.
  const app = join(work, "package");
  mkdirSync(app, { recursive: true });

  if (kind === "appimage") {
    const exe = join(app, "GenomicsCaddy.AppImage");
    copyFileSync(artifact, exe);
    chmodSync(exe, 0o755);
    return exe;
  }
  if (kind === "macos-tarball" || kind === "macos-dmg") {
    for (const name of readdirSync(app)) {
      if (name.endsWith(".app")) rmSync(join(app, name), { recursive: true, force: true });
    }
    if (kind === "macos-tarball") {
      run("tar", ["-xzf", artifact, "-C", app]);
    } else {
      const mount = join(work, "mnt");
      mkdirSync(mount, { recursive: true });
      run("hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", mount, artifact]);
      try {
        const source = bundleIn(mount);
        run("ditto", [source, join(app, `${PRODUCT}.app`)]);
      } finally {
        run("hdiutil", ["detach", mount, "-force"]);
      }
    }
    const exe = join(bundleIn(app), "Contents", "MacOS", EXE);
    const lipo = spawnSync("lipo", ["-archs", exe], { encoding: "utf8" });
    if (!lipo.stdout?.includes("arm64") || !lipo.stdout.includes("x86_64")) {
      throw new Error(`not a universal binary: ${lipo.stdout ?? lipo.error?.message}`);
    }
    return exe;
  }
  if (kind === "windows-portable") {
    // Windows' own bsdtar reads zip files; a `tar` found on PATH may be GNU tar, which does not.
    run(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", artifact, "-C", app]);
    return join(app, `${EXE}.exe`);
  }

  run(artifact, ["/S", "/CurrentUser"]);
  const { LOCALAPPDATA, ProgramFiles } = process.env;
  const installed = [
    join(LOCALAPPDATA ?? "", PRODUCT),
    join(LOCALAPPDATA ?? "", "Programs", PRODUCT),
    join(ProgramFiles ?? "", PRODUCT),
  ]
    .map((dir) => join(dir, `${EXE}.exe`))
    .find((path) => existsSync(path));
  if (!installed) throw new Error("the silent installer did not install DNA-Tools.exe");
  return installed;
}

/** Isolated environment, and where this package layout is expected to keep its library. */
function sandbox(kind, work, exe, upgrade) {
  const home = join(work, "home");
  const tmp = join(work, "tmp");
  mkdirSync(home, { recursive: true });
  mkdirSync(tmp, { recursive: true });
  const env = { ...process.env };
  delete env.GENOMICS_DATA_DIR;
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  const beside = join(work, "package", "Data");

  if (kind === "appimage") {
    Object.assign(env, {
      HOME: home,
      TMPDIR: tmp,
      XDG_DATA_HOME: join(home, ".local", "share"),
      XDG_CONFIG_HOME: join(home, ".config"),
      XDG_CACHE_HOME: join(home, ".cache"),
      APPIMAGE_EXTRACT_AND_RUN: "1",
      WEBKIT_DISABLE_DMABUF_RENDERER: "1",
      WEBKIT_DISABLE_COMPOSITING_MODE: "1",
      LIBGL_ALWAYS_SOFTWARE: "1",
    });
    return { env, cwd: home, dataDirs: [beside] };
  }
  if (kind.startsWith("macos")) {
    env.HOME = home;
    const perUser = join(home, "Library", "Application Support", PRODUCT, "Data");
    // A release up to 0.2.17 kept its library beside the app; the new one may keep or move it.
    return { env, cwd: home, dataDirs: upgrade ? [perUser, beside] : [perUser] };
  }
  if (kind === "windows-portable") {
    env.LOCALAPPDATA = join(home, "Local");
    env.APPDATA = join(home, "Roaming");
    return { env, cwd: home, dataDirs: [beside] };
  }
  return {
    env,
    cwd: home,
    dataDirs: [join(exe, "..", "Data"), join(env.LOCALAPPDATA ?? "", PRODUCT, "Data")],
  };
}

async function stop(child) {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
  } else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      /* the process group is already gone */
    }
  }
  child.stdout?.destroy();
  child.stderr?.destroy();
  await sleep(5_000);
}

/** Start the app, wait until it has set up its library and stayed up, stop it. */
async function launch(exe, { env, cwd, dataDirs }, sentinel = false) {
  const before = new Map(dataDirs.map((dir) => [dir, launchCount(dir)]));
  const child = spawn(exe, [], {
    env,
    cwd,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let ended = "";
  const keep = (chunk) => {
    output = (output + chunk).slice(-8_000);
  };
  child.stdout.on("data", keep);
  child.stderr.on("data", keep);
  child.on("error", (error) => {
    ended = error.message;
  });
  child.on("exit", (code, signal) => {
    ended = `exit ${code ?? signal}`;
  });

  const alive = () => {
    if (ended) throw new Error(`the app stopped by itself (${ended})\n${output}`);
  };
  const started = (dir) =>
    launchCount(dir) > before.get(dir) &&
    layoutProblems(dir).length === 0 &&
    (!sentinel || existsSync(join(dir, SENTINEL)));
  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    let dataDir;
    while (!(dataDir = dataDirs.find(started))) {
      alive();
      if (Date.now() > deadline) {
        const state = dataDirs
          .map((dir) => `${dir}: missing ${layoutProblems(dir).join(", ") || "nothing, but no new start or old library"}`)
          .join("\n");
        throw new Error(`the app did not finish starting\n${state}\n${output}`);
      }
      await sleep(1_000);
    }
    await sleep(STAY_UP_MS);
    alive();
    return dataDir;
  } finally {
    await stop(child);
  }
}

function findAsset(dir, pattern) {
  const name = dir && existsSync(dir) ? readdirSync(dir).find((entry) => pattern.test(entry)) : undefined;
  return name ? resolve(dir, name) : "";
}

/** Without "Delete app data" ticked, an uninstall (also the one a newer installer runs) keeps genomes. */
function uninstallKeepsLibrary(exe, dataDir) {
  const folder = join(exe, "..");
  const uninstaller = join(folder, "uninstall.exe");
  // `_?=` makes NSIS wait for the uninstall; it must come last and stay unquoted.
  run(uninstaller, ["/S", `_?=${folder}`], { argv0: `"${uninstaller}"`, windowsVerbatimArguments: true });
  if (existsSync(exe)) throw new Error("the silent uninstaller did not remove the app");
  if (!existsSync(join(dataDir, "user_genome.db"))) {
    throw new Error("uninstalling without \"Delete app data\" removed the library");
  }
}

async function smoke({ kind, asset, upgrade }, releaseDir, previousDir) {
  const artifact = findAsset(releaseDir, asset);
  if (!artifact) throw new Error(`no release asset matches ${asset}`);
  const workDir = () => realpathSync(mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), "gc-smoke-")));
  // NSIS runs from a copy so the download folder stays untouched.
  const staged = (path, work) => {
    if (kind !== "windows-installer") return path;
    const copy = join(work, "setup.exe");
    copyFileSync(path, copy);
    return copy;
  };

  const fresh = workDir();
  const exe = install(kind, staged(artifact, fresh), fresh);
  const freshDataDir = await launch(exe, sandbox(kind, fresh, exe, false));
  console.log(`PASS ${kind}: packaged app started and set up its library`);
  if (kind === "windows-installer") {
    uninstallKeepsLibrary(exe, freshDataDir);
    console.log(`PASS ${kind}: uninstalling left the library in place`);
  }

  const previous = upgrade ? findAsset(previousDir, asset) : "";
  if (!previous) {
    if (upgrade) console.log(`::warning::${kind}: no previous release asset; upgrade not tested`);
    return;
  }
  const work = workDir();
  let oldDataDir;
  try {
    const oldExe = install(kind, previous, work);
    oldDataDir = await launch(oldExe, sandbox(kind, work, oldExe, true));
  } catch (error) {
    // An old release that cannot run here says nothing about the new one.
    console.log(`::warning::${kind}: previous release did not start, upgrade not tested: ${error.message.split("\n")[0]}`);
    return;
  }
  mkdirSync(join(oldDataDir, "exports"), { recursive: true });
  writeFileSync(join(oldDataDir, SENTINEL), "library from the previous release\n");
  const newExe = install(kind, artifact, work);
  await launch(newExe, sandbox(kind, work, newExe, true), true);
  console.log(`PASS ${kind}: upgraded from the previous release and kept its library`);
}

async function main(argv) {
  const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : "");
  const releaseDir = value("--dir");
  if (!releaseDir) throw new Error("need --dir");
  const plans = PLANS[process.platform];
  if (!plans) throw new Error(`no smoke plan for ${process.platform}`);
  let failed = false;
  for (const plan of plans) {
    try {
      await smoke(plan, releaseDir, value("--previous-dir"));
    } catch (error) {
      failed = true;
      console.error(`::error::${plan.kind}: ${error.message.split("\n")[0]}`);
      console.error(error.message);
    }
  }
  process.exit(failed ? 1 : 0);
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (invokedDirectly) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`::error::release_smoke: ${error.message}`);
    process.exit(1);
  });
}
