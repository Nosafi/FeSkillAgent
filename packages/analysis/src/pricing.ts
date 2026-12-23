export interface AnalysisPricing {
  inputPerMillionUsd?: number;
  outputPerMillionUsd?: number;
}

export function estimateModelCost(
  inputTokens: number | undefined,
  outputTokens: number | undefined,
  pricing: AnalysisPricing,
): number | undefined {
  if (
    pricing.inputPerMillionUsd === undefined ||
    pricing.outputPerMillionUsd === undefined ||
    inputTokens === undefined ||
    outputTokens === undefined
  ) {
    return undefined;
  }
  return (
    (inputTokens / 1_000_000) * pricing.inputPerMillionUsd +
    (outputTokens / 1_000_000) * pricing.outputPerMillionUsd
  );
}
