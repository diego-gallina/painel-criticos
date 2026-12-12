import test from "node:test";
import assert from "node:assert/strict";
import { EXEMPLO_DEMO, DEMO_VALUATION_EN, getPersonas } from "../lib/personas.js";
import { validatePanelResponse } from "../lib/response-validator.js";
import { estimateCostUsd, summarizeBenchmarkRun } from "../lib/metrics.js";

test("EXEMPLO_DEMO PT-BR passes structural and quality validation", () => {
  const personas = getPersonas(EXEMPLO_DEMO.contentType, "pt");
  const result = validatePanelResponse(EXEMPLO_DEMO.resultado, personas, EXEMPLO_DEMO.texto);
  assert.equal(result.valid, true);
  assert.deepEqual(result.structuralErrors, []);
  assert.ok(result.score >= 85, `Expected score >= 85, got ${result.score}`);
  assert.ok(result.metrics.quoteGroundingRate >= 0.8);
  assert.equal(result.metrics.dashCompliance, true);
});

test("DEMO_VALUATION_EN passes structural and grounding validation with 100%", () => {
  const personas = getPersonas(DEMO_VALUATION_EN.contentType, "en");
  const result = validatePanelResponse(DEMO_VALUATION_EN.resultado, personas, DEMO_VALUATION_EN.texto);
  assert.equal(result.valid, true);
  assert.deepEqual(result.structuralErrors, []);
  assert.equal(result.score, 100);
  assert.equal(result.metrics.quoteGroundingRate, 1);
  assert.equal(result.metrics.dashCompliance, true);
});

test("rejects missing persona, duplicate persona, and out-of-range score", () => {
  const personas = getPersonas("valuation", "en");
  const broken = {
    veredito: "Short verdict that meets length.",
    personas: [
      {
        id: personas[0].id,
        nota: 12,
        reacao: "This reaction has sufficient length to test other errors.",
        oQueMePerdeu: ['"Meridian Cloud Systems" is not enough'],
        sugestao: "Provide sensitivity table.",
      },
      {
        id: personas[0].id,
        nota: 5.5,
        reacao: "Duplicate persona entry with fractional score.",
        oQueMePerdeu: ['"8.2% WACC" needs justification'],
        sugestao: "Adjust WACC upward.",
      },
    ],
  };
  const result = validatePanelResponse(broken, personas, DEMO_VALUATION_EN.texto);
  assert.equal(result.valid, false);
  assert.ok(result.structuralErrors.some((e) => e.includes("Nota inválida")));
  assert.ok(result.structuralErrors.some((e) => e.includes("duplicada")));
  assert.ok(result.structuralErrors.some((e) => e.includes("ausente")));
});

test("penalizes forbidden em-dash and ungrounded quotes", () => {
  const personas = getPersonas("valuation", "en");
  const fabricated = {
    veredito: "Clear analytical verdict — with forbidden dash.",
    personas: personas.map((p) => ({
      id: p.id,
      nota: 5,
      reacao: "Solid draft overall, though key assumptions remain unverified.",
      oQueMePerdeu: ['"this exact sentence never appeared in the source memo" lacks proof.'],
      sugestao: "Ground every assumption in historical financials.",
    })),
  };
  const result = validatePanelResponse(fabricated, personas, DEMO_VALUATION_EN.texto);
  assert.equal(result.valid, true);
  assert.equal(result.metrics.dashCompliance, false);
  assert.equal(result.metrics.quoteGroundingRate, 0);
  assert.ok(result.score < 80);
});

test("estimateCostUsd and summarizeBenchmarkRun compute accurate telemetry", () => {
  const cost = estimateCostUsd("gemini-3.6-flash", { inputTokens: 1000, outputTokens: 500 });
  assert.ok(cost.totalUsd > 0);
  const summary = summarizeBenchmarkRun([
    {
      latencyMs: 1200,
      estimatedCostUsd: cost,
      validation: { valid: true, score: 95, metrics: { quoteGroundingRate: 1, dashCompliance: true } },
    },
    {
      latencyMs: 2400,
      estimatedCostUsd: cost,
      validation: { valid: false, score: 60, metrics: { quoteGroundingRate: 0.5, dashCompliance: true } },
    },
  ]);
  assert.equal(summary.cases, 2);
  assert.equal(summary.schemaPassRate, 0.5);
  assert.equal(summary.latencyP50Ms, 1200);
  assert.equal(summary.latencyP95Ms, 2400);
});
