// ./src/lib/utils/consultationChat.ts
/**
 * Ollama consultation streaming: RAG retrieval, primary response, optional safety review.
 */

import { listen } from "@tauri-apps/api/event";
import {
  showOllamaModel,
  searchAssociationsHybrid,
  getEvidenceCorpusSummary,
} from "../api/tauri";
import type { ChatMessage } from "../types/agent";
import type { EvidenceCard, QdrantHit, VectorResearchDiagnostics } from "../types/research";
import type { GenomeSample, GeneratedReport } from "../types/genomics";
import { evidenceCardsToQdrantHits } from "./qdrantRag";
import {
  DEFAULT_INSTRUCTIONS,
  getContextWindow,
  isReasoningModel as checkReasoningModel,
  type AiContextMode,
  type ConsultationMode,
  type UserBiohackingProfile,
} from "./aiPrompt";
import type { PersonalSafetyContext } from "./personalSafetyContext";
import type { ReportSummary } from "./reportSummary.types";
import { stripThinkingTokens } from "./chatParser";
import { LAYPERSON_MAP } from "./layperson";
import aiPromptPolicy from "../marker-packs/ai_prompt_policy.json";
import { renderPromptTemplate } from "./promptTemplates";
import { streamChatCompletion, type ChatProvider } from "./chatProvider";
import {
  buildConsultationPack,
  formatBudgetNotice,
  toProviderMessages,
  type ContextBudgetReport,
} from "./consultationContextPack";
import {
  newOllamaStreamId,
  subscribeOllamaStream,
  type OllamaDonePayload,
} from "./ollamaStream";
export interface ConsultationTurnInput {
  text: string;
  selectedSample: GenomeSample;
  generatedReport: GeneratedReport;
  messages: ChatMessage[];
  assistantIndex: number;
  ollamaUrl: string;
  ollamaToken: string;
  chatProvider?: ChatProvider;
  selectedModel: string;
  temperature: number;
  maxTokens: number;
  extendedThinking: boolean;
  contextWindow: number;
  useVectorResearch: boolean;
  vectorDiagnostics?: VectorResearchDiagnostics | null;
  twoModelReview: boolean;
  reviewModel: string;
  selectedPacks: Record<string, boolean>;
  onlyActiveFindings: boolean;
  contextMode: AiContextMode;
  consultationMode: ConsultationMode;
  userProfile: UserBiohackingProfile;
  reproductiveContext?: string;
  personalSafetyContext?: PersonalSafetyContext;
  systemInstructions: string;
  /** The app's ranked "Your summary". Absent means the pack is built exactly as before. */
  summary?: ReportSummary;
}

export interface ConsultationTurnCallbacks {
  onMessages: (messages: ChatMessage[]) => void;
  onVectorResult: (
    hits: QdrantHit[],
    query: string,
    error?: string,
    evidenceCards?: EvidenceCard[],
    indexBrief?: string,
  ) => void;
  onTokenUsage: (promptTokens: number, responseTokens: number) => void;
  onChattingDone: () => void;
  registerMainListeners: (stop: () => void) => void;
  registerReviewListeners: (stop: () => void) => void;
  /** Fired once per turn with pool vs sent budget honesty. */
  onContextBudget?: (payload: {
    report: ContextBudgetReport;
    notice: string;
    inspectorText: string;
  }) => void;
}

function outputTokenLimit(
  model: string,
  contextWindow: number,
  maxTokens: number,
  extendedThinking: boolean,
): number {
  const defaultLimit = checkReasoningModel(model)
    ? Math.max(4096, Math.min(8192, Math.floor(contextWindow / 4)))
    : Math.max(2048, Math.min(4096, Math.floor(contextWindow / 8)));
  return extendedThinking
    ? Math.max(8192, Math.min(16384, Math.floor(contextWindow / 2)))
    : Math.min(defaultLimit, maxTokens);
}

export async function runConsultationTurn(
  input: ConsultationTurnInput,
  callbacks: ConsultationTurnCallbacks,
): Promise<void> {
  const {
    text,
    selectedSample,
    generatedReport,
    messages,
    assistantIndex,
    ollamaUrl,
    ollamaToken,
    chatProvider = "ollama",
    selectedModel,
    temperature,
    maxTokens,
    extendedThinking,
    contextWindow,
    useVectorResearch,
    vectorDiagnostics,
    twoModelReview,
    reviewModel,
    selectedPacks,
    onlyActiveFindings,
    contextMode,
    consultationMode,
    userProfile,
    reproductiveContext,
    personalSafetyContext,
    systemInstructions,
    summary,
  } = input;

  let qdrantHits: QdrantHit[] = [];
  let evidenceCards: EvidenceCard[] = [];
  let vectorSearchError = "";
  let indexBrief = "";

  if (useVectorResearch) {
    if (vectorDiagnostics?.embedding_model_mismatch) {
      vectorSearchError =
        `Index embedding model (${vectorDiagnostics.index_embedding_model ?? "unknown"}) ` +
        `does not match settings (${vectorDiagnostics.embedding_model}). ` +
        "Run re-embed stale vectors or re-sweep before consultation RAG.";
      callbacks.onVectorResult([], text, vectorSearchError);
    } else {
      try {
        const [corpus, cards] = await Promise.all([
          getEvidenceCorpusSummary(selectedSample.id).catch(() => null),
          searchAssociationsHybrid(
            {
              sample_id: selectedSample.id,
              query: text,
              min_data_quality: 0.25,
              limit: 15,
            },
            ollamaUrl,
          ),
        ]);
        indexBrief = corpus?.index_brief ?? "";
        evidenceCards = cards;
        qdrantHits = evidenceCardsToQdrantHits(cards);
        callbacks.onVectorResult(qdrantHits, text, undefined, evidenceCards, indexBrief);
      } catch (err: unknown) {
        vectorSearchError = err instanceof Error ? err.message : String(err);
        callbacks.onVectorResult([], text, vectorSearchError);
        console.warn("Failed to retrieve hybrid vector context for LLM prompt:", err);
      }
    }
  } else {
    callbacks.onVectorResult([], text);
  }

  // messages = [...prior, currentUserAsk, emptyAssistant]
  const askMessage = messages[assistantIndex - 1];
  const priorHistory: ChatMessage[] = messages.slice(0, Math.max(0, assistantIndex - 1)).map((m) => {
    const msgObj: ChatMessage = {
      role: m.role,
      content: m.fullContent || m.content,
    };
    if (m.images && m.images.length > 0) msgObj.images = m.images;
    return msgObj;
  });

  void onlyActiveFindings; // retained on the turn input for session persistence / UI

  const pack = buildConsultationPack({
    askText: text,
    askImages: askMessage?.images,
    selectedSample,
    generatedReport,
    selectedPacks,
    contextMode,
    consultationMode,
    userProfile,
    reproductiveContext,
    personalSafetyContext,
    systemInstructions: systemInstructions || DEFAULT_INSTRUCTIONS,
    laypersonMap: LAYPERSON_MAP,
    qdrantHits,
    vectorSearchMeta: {
      query: text,
      enabled: useVectorResearch,
      error: vectorSearchError || undefined,
      indexBrief: indexBrief || undefined,
    },
    history: priorHistory,
    provider: chatProvider,
    contextWindow,
    summary,
  });
  const budgetNotice = formatBudgetNotice(pack.report);
  callbacks.onContextBudget?.({
    report: pack.report,
    notice: budgetNotice,
    inspectorText: pack.inspectorText,
  });
  if (pack.report.notices.length) {
    console.info("[consultation context]", budgetNotice);
  }

  const payloadMessages: ChatMessage[] = toProviderMessages(pack);
  let currentMessages = [...messages];

  const mainStreamId = newOllamaStreamId();
  let stopMain: (() => void) | null = null;

  const limit = outputTokenLimit(selectedModel, contextWindow, maxTokens, extendedThinking);

  try {
    stopMain = await subscribeOllamaStream(mainStreamId, {
      onChunk: (chunk) => {
        currentMessages[assistantIndex].content += chunk;
        currentMessages = [...currentMessages];
        callbacks.onMessages(currentMessages);
      },
      onDone: (payload: OllamaDonePayload | null) => {
        if (payload?.prompt_eval_count) callbacks.onTokenUsage(payload.prompt_eval_count, 0);
        if (payload?.eval_count) callbacks.onTokenUsage(0, payload.eval_count);
      },
    });
    callbacks.registerMainListeners(() => {
      stopMain?.();
      stopMain = null;
    });

    await streamChatCompletion(
      chatProvider,
      mainStreamId,
      { url: ollamaUrl, token: ollamaToken || undefined },
      selectedModel,
      payloadMessages,
      temperature,
      limit,
    );
  } finally {
    stopMain?.();
    stopMain = null;
  }

  if (!twoModelReview || !reviewModel) {
    callbacks.onChattingDone();
    return;
  }

  currentMessages[assistantIndex].safetyReview = "Reviewing response safety...";
  callbacks.onMessages([...currentMessages]);

  const reviewPrompt = renderPromptTemplate(aiPromptPolicy.safety_review_prompt.template, {
    draft_text: stripThinkingTokens(currentMessages[assistantIndex].content),
  });

  const reviewStreamId = newOllamaStreamId();
  let stopReview: (() => void) | null = null;

  try {
    const reviewDetails =
      chatProvider === "ollama"
        ? await showOllamaModel(ollamaUrl, ollamaToken || undefined, reviewModel).catch(() => null)
        : null;
    const reviewCtx = reviewDetails ? getContextWindow(reviewDetails.model_info) : 4096;
    const reviewLimit = outputTokenLimit(reviewModel, reviewCtx, maxTokens, false);

    stopReview = await subscribeOllamaStream(reviewStreamId, {
      onChunk: (chunk) => {
        if (currentMessages[assistantIndex].safetyReview === "Reviewing response safety...") {
          currentMessages[assistantIndex].safetyReview = "";
        }
        currentMessages[assistantIndex].safetyReview =
          (currentMessages[assistantIndex].safetyReview || "") + chunk;
        currentMessages = [...currentMessages];
        callbacks.onMessages(currentMessages);
      },
      onDone: (payload: OllamaDonePayload | null) => {
        if (payload?.prompt_eval_count) callbacks.onTokenUsage(payload.prompt_eval_count, 0);
        if (payload?.eval_count) callbacks.onTokenUsage(0, payload.eval_count);
      },
    });
    callbacks.registerReviewListeners(() => {
      stopReview?.();
      stopReview = null;
    });

    let reviewTimeoutId: ReturnType<typeof setTimeout> | null = null;
    const reviewPromise = streamChatCompletion(
      chatProvider,
      reviewStreamId,
      { url: ollamaUrl, token: ollamaToken || undefined },
      reviewModel,
      [{ role: "user", content: reviewPrompt }],
      0.0,
      reviewLimit,
    );
    const timeoutPromise = new Promise<never>((_, reject) => {
      reviewTimeoutId = setTimeout(
        () => reject(new Error("Safety review timed out (server busy or loading review model)")),
        60_000,
      );
    });

    try {
      await Promise.race([reviewPromise, timeoutPromise]);
    } finally {
      if (reviewTimeoutId) clearTimeout(reviewTimeoutId);
    }

    callbacks.onChattingDone();
  } catch (revError: unknown) {
    currentMessages[assistantIndex].safetyReview = `⚠️ Safety Review Failed: ${
      revError instanceof Error ? revError.message : String(revError)
    }`;
    callbacks.onMessages([...currentMessages]);
    callbacks.onChattingDone();
  } finally {
    stopReview?.();
    stopReview = null;
  }
}
