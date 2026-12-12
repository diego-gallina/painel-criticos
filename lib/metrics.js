// Extração de uso de tokens, estimativa de custo de referência e agregação de benchmark.

export const MODEL_PRICING_USD_PER_1M = {
  "gemini-3.6-flash": {
    inputUsdPer1M: 0.15,
    outputUsdPer1M: 0.6,
    pricingAsOf: "2026-12-12",
  },
  "claude-sonnet-5": {
    inputUsdPer1M: 3.0,
    outputUsdPer1M: 15.0,
    pricingAsOf: "2026-12-12",
  },
};

export function extractGeminiUsage(resposta) {
  const meta = resposta?.usageMetadata || {};
  const inputTokens = Number(meta.promptTokenCount) || 0;
  const outputTokens = Number(meta.candidatesTokenCount) || 0;
  const totalTokens = Number(meta.totalTokenCount) || inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

export function extractClaudeUsage(mensagem) {
  const meta = mensagem?.usage || {};
  const inputTokens = Number(meta.input_tokens) || 0;
  const outputTokens = Number(meta.output_tokens) || 0;
  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens };
}

export function estimateCostUsd(model, usage) {
  const pricing = MODEL_PRICING_USD_PER_1M[model];
  const inputTokens = Number(usage?.inputTokens) || 0;
  const outputTokens = Number(usage?.outputTokens) || 0;
  if (!pricing) {
    return {
      inputUsd: null,
      outputUsd: null,
      totalUsd: null,
      pricingModel: model,
      isReferenceRate: true,
    };
  }
  const inputUsd = (inputTokens / 1_000_000) * pricing.inputUsdPer1M;
  const outputUsd = (outputTokens / 1_000_000) * pricing.outputUsdPer1M;
  return {
    inputUsd: Number(inputUsd.toFixed(6)),
    outputUsd: Number(outputUsd.toFixed(6)),
    totalUsd: Number((inputUsd + outputUsd).toFixed(6)),
    pricingModel: model,
    pricingAsOf: pricing.pricingAsOf,
    isReferenceRate: true,
  };
}

export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function summarizeBenchmarkRun(records) {
  const count = records.length;
  if (!count) {
    return {
      cases: 0,
      schemaPassRate: 0,
      avgQualityScore: 0,
      avgQuoteGroundingRate: 0,
      dashComplianceRate: 0,
      latencyP50Ms: 0,
      latencyP95Ms: 0,
      avgCostUsd: 0,
      costPer1kAnalysesUsd: 0,
    };
  }

  const latencies = records.map((r) => Number(r.latencyMs) || 0);
  const validCount = records.filter((r) => r.validation?.valid).length;
  const dashCount = records.filter((r) => r.validation?.metrics?.dashCompliance).length;
  const avgScore = records.reduce((s, r) => s + (Number(r.validation?.score) || 0), 0) / count;
  const avgGround =
    records.reduce((s, r) => s + (Number(r.validation?.metrics?.quoteGroundingRate) || 0), 0) / count;
  const costs = records.map((r) => Number(r.estimatedCostUsd?.totalUsd) || 0);
  const avgCost = costs.reduce((s, c) => s + c, 0) / count;

  return {
    cases: count,
    schemaPassRate: Number((validCount / count).toFixed(3)),
    avgQualityScore: Number(avgScore.toFixed(1)),
    avgQuoteGroundingRate: Number(avgGround.toFixed(3)),
    dashComplianceRate: Number((dashCount / count).toFixed(3)),
    latencyP50Ms: Math.round(percentile(latencies, 50)),
    latencyP95Ms: Math.round(percentile(latencies, 95)),
    avgCostUsd: Number(avgCost.toFixed(6)),
    costPer1kAnalysesUsd: Number((avgCost * 1000).toFixed(2)),
  };
}
