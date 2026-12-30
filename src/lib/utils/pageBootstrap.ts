// ./src/lib/utils/pageBootstrap.ts
/**
 * Application startup bootstrap sequence for the main dashboard page.
 *
 * Startup only loads profile METADATA and decides which profile to open (`startupProfileChoice.ts`). It never builds
 * a report: the interface appears as soon as the checklist is done and the Report tab shows its own progress while
 * the chosen profile's report builds. No report is built for a profile the person has not chosen.
 */

import { getAppBootstrap, getAppPaths } from "../api/tauri";
import type { AppBootstrapStatus, AppPaths, GenomeSample } from "../types/genomics";
import { markerPacksStore } from "./markerPacksState.svelte";
import {
  decideStartupProfile,
  forgetRememberedProfile,
  readRememberedProfileId,
  type StartupDecision,
} from "./startupProfileChoice";
import {
  DB_TICKER_MESSAGES,
  sleep as bootstrapSleep,
  yieldToUi,
  type BootstrapPhase,
} from "../components/common/bootstrap/bootstrapPhases";

export interface BootstrapCallbacks {
  onPhase: (phase: BootstrapPhase, message: string) => void;
  onStatus: (status: AppBootstrapStatus) => void;
  onPaths: (paths: AppPaths) => void;
  onChainPresent: (present: boolean) => void;
  onSamples: (samples: GenomeSample[]) => void;
  onError: (message: string) => void;
  /** The remembered "open at start" profile id, or null. Defaults to the saved preference. */
  rememberedProfileId?: () => number | null;
  /** Forget a remembered profile that no longer exists. Defaults to clearing the saved preference. */
  forgetRememberedProfile?: () => void;
}

export interface BootstrapResult {
  /** What to do next: open a profile, ask which one, or show the welcome flow. */
  decision: StartupDecision<GenomeSample>;
  /** The profile to open now (a convenience copy of `decision` when it is "open"). */
  pendingSample: GenomeSample | null;
}

export async function runPageBootstrap(callbacks: BootstrapCallbacks): Promise<BootstrapResult> {
  callbacks.onPhase("db", DB_TICKER_MESSAGES[0]);

  // The native database emits detailed progress events, but a warm database
  // can still leave the webview visually unchanged while IPC/configuration
  // work is pending. Keep the last visible DB checkpoint moving until the
  // authoritative status arrives; real backend events continue to replace it.
  // The ticker belongs to the database phase only: once real status arrives it
  // is stopped, otherwise it would drag the visible phase back to "db" after
  // the later checkpoints have been reached (the startup screen appeared to restart).
  let tickerIdx = 0;
  const ticker = setInterval(() => {
    tickerIdx = (tickerIdx + 1) % DB_TICKER_MESSAGES.length;
    callbacks.onPhase("db", DB_TICKER_MESSAGES[tickerIdx]);
  }, 2200);

  let decision: StartupDecision<GenomeSample> = { kind: "welcome" };

  try {
    await yieldToUi();
    callbacks.onPhase("db", "Loading marker pack configurations…");
    await markerPacksStore.load();
    await yieldToUi();
    const [status, paths] = await Promise.all([getAppBootstrap(), getAppPaths()]);

    clearInterval(ticker);
    callbacks.onStatus(status);
    callbacks.onPaths(paths);
    callbacks.onChainPresent(status.chain_present);
    callbacks.onSamples(status.samples);

    callbacks.onPhase(
      "stats",
      status.genotype_count === null
        ? "Local database ready"
        : `Indexed ${status.genotype_count.toLocaleString()} genotypes across your local database`
    );
    await yieldToUi();
    await bootstrapSleep(300);

    const hasProfiles = status.samples.length > 0;
    if (hasProfiles) {
      decision = decideStartupProfile(
        status.samples,
        (callbacks.rememberedProfileId ?? readRememberedProfileId)(),
      );
      if (decision.kind === "choose" && decision.forgetRemembered) {
        (callbacks.forgetRememberedProfile ?? forgetRememberedProfile)();
      }
      callbacks.onPhase(
        "profile",
        decision.kind === "open" ? `Opening profile: ${decision.sample.name}…` : "Checking your profiles…"
      );
      await yieldToUi();
    }

    callbacks.onPhase(
      "ready",
      hasProfiles
        ? !status.chain_present
          ? "Install the liftover chain before opening or analyzing a profile."
          : decision.kind === "choose"
            ? "Ready — choose whose results to open."
            : "Ready — opening your results."
        : status.chain_present
          ? "Ready — import a genome to begin."
          : "Install the liftover chain before importing DNA."
    );
    await yieldToUi();
    await bootstrapSleep(520);
  } catch (e: unknown) {
    clearInterval(ticker);
    const message = e instanceof Error ? e.message : String(e);
    callbacks.onPhase("error", "Startup failed");
    callbacks.onError(message);
    console.error("Bootstrap failed", e);
  } finally {
    clearInterval(ticker);
  }

  return { decision, pendingSample: decision.kind === "open" ? decision.sample : null };
}
