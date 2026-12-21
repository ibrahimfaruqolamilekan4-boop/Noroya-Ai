/**
 * modelConfig.ts
 *
 * Single source of truth for the Gemini model strings used by the serverless
 * API routes. Previously the model names were duplicated in analyze-chart,
 * chat-bot and debrief-trade, so updating a model meant editing three files.
 */

/** Primary model used for chart analysis, coaching and trade debriefs. */
export const GEMINI_PRIMARY_MODEL = "gemini-4-hydrogen";

/** Ordered fallbacks used if the primary model call fails. */
export const GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;

/** Returns a de-duplicated list of model names to try, primary first. */
export function getGeminiModelList(primaryOverride?: string): string[] {
  return Array.from(
    new Set<string>([
      ...(primaryOverride ? [primaryOverride] : []),
      GEMINI_PRIMARY_MODEL,
      ...GEMINI_FALLBACK_MODELS,
    ])
  );
}

/** Models in the "gemini-4-*" family reject sampling parameters. */
export function isGemini4Model(modelName: string): boolean {
  return modelName.startsWith("gemini-4");
}

/** Returns a config object with unsupported sampling params removed for gemini-4. */
export function sanitizeModelConfig<T extends Record<string, any>>(modelName: string, config: T): T {
  if (!isGemini4Model(modelName)) return config;
  const next: Record<string, any> = { ...config };
  delete next.temperature;
  delete next.topP;
  delete next.topK;
  delete next.candidateCount;
  return next as T;
}
