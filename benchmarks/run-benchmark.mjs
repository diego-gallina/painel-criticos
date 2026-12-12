// Benchmark comparativo Gemini vs Claude para o Painel de Leitores Sintéticos.
// Uso:
//   node benchmarks/run-benchmark.mjs --mode dry-run
//   node benchmarks/run-benchmark.mjs --mode live

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { getPersonas, EXEMPLO_DEMO, DEMO_VALUATION_EN } from "../lib/personas.js";
import { validatePanelResponse } from "../lib/response-validator.js";
import {
  estimateCostUsd,
  extractClaudeUsage,
  extractGeminiUsage,
  summarizeBenchmarkRun,
} from "../lib/metrics.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const CLAUDE_MODEL = "claude-sonnet-5";
const GEMINI_MODEL = "gemini-3.6-flash";

function buildPrompt(texto, personas, locale = "pt") {
  const personaList = personas
    .map((p, i) => `${i + 1}. id="${p.id}" | ${p.nome}, ${p.apelido} — ${p.vozDescricao}`)
    .join("\n");

  if (locale === "en") {
    return `Simulate four distinct readers evaluating the text below in English. Return ONLY valid JSON with keys "veredito" and "personas" (each with id, nota 0-10 integer, reacao, oQueMePerdeu array quoting verbatim passages in double quotes, sugestao). Do not use em-dashes (—) or en-dashes (–).\n\nPERSONAS:\n${personaList}\n\nTEXT:\n"""\n${texto}\n"""`;
  }

  return `Você vai simular a leitura de um texto por quatro leitores fictícios. Responda APENAS com JSON válido contendo "veredito" e "personas" (id, nota inteira 0-10, reacao, oQueMePerdeu citando trechos literais entre aspas, sugestao). Não use travessões (— ou –).\n\nPERSONAS:\n${personaList}\n\nTEXTO:\n"""\n${texto}\n"""`;
}

function cleanJson(raw) {
  return String(raw || "")
    .replace(/^```(json)?/i, "")
    .replace(/```$/, "")
    .trim();
}

async function runGeminiCase(item) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const personas = getPersonas(item.contentType, item.locale);
  const prompt = buildPrompt(item.text, personas, item.locale);
  const start = performance.now();
  const res = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: { responseMimeType: "application/json", maxOutputTokens: 3000 },
  });
  const latencyMs = Math.round(performance.now() - start);
  const usage = extractGeminiUsage(res);
  const estimatedCostUsd = estimateCostUsd(GEMINI_MODEL, usage);
  let parsed = null;
  try {
    parsed = JSON.parse(cleanJson(res.text));
  } catch {
    parsed = null;
  }
  const validation = validatePanelResponse(parsed, personas, item.text);
  return {
    caseId: item.id,
    locale: item.locale,
    provider: "gemini",
    model: GEMINI_MODEL,
    latencyMs,
    usage,
    estimatedCostUsd,
    validation,
  };
}

async function runClaudeCase(item) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const personas = getPersonas(item.contentType, item.locale);
  const prompt = buildPrompt(item.text, personas, item.locale);
  const start = performance.now();
  const msg = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });
  const latencyMs = Math.round(performance.now() - start);
  const usage = extractClaudeUsage(msg);
  const estimatedCostUsd = estimateCostUsd(CLAUDE_MODEL, usage);
  const text = (msg.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  let parsed = null;
  try {
    parsed = JSON.parse(cleanJson(text));
  } catch {
    parsed = null;
  }
  const validation = validatePanelResponse(parsed, personas, item.text);
  return {
    caseId: item.id,
    locale: item.locale,
    provider: "claude",
    model: CLAUDE_MODEL,
    latencyMs,
    usage,
    estimatedCostUsd,
    validation,
  };
}

function runDryRunValidation(dataset) {
  const demoMap = {
    "pt-tcc-ia-municipios": EXEMPLO_DEMO.resultado,
    "en-saas-valuation-dcf": DEMO_VALUATION_EN.resultado,
  };

  return dataset.map((item) => {
    const personas = getPersonas(item.contentType, item.locale);
    const prompt = buildPrompt(item.text, personas, item.locale);
    const sample = demoMap[item.id];
    const validation = sample
      ? validatePanelResponse(sample, personas, item.text)
      : {
          valid: null,
          score: null,
          structuralErrors: [],
          qualityWarnings: ["Fixture sem resposta pré-gravada; aguardando execução --mode live."],
          metrics: { personaCoverage: 0, quoteGroundingRate: 0, dashCompliance: true },
        };
    return {
      caseId: item.id,
      locale: item.locale,
      contentType: item.contentType,
      promptChars: prompt.length,
      expectedPersonaIds: personas.map((p) => p.id),
      fixtureValidation: validation,
    };
  });
}

function formatMarkdownReport(output) {
  const lines = [
    "# Benchmark Report — Gemini vs Claude",
    "",
    `- **Generated at**: \`${output.generatedAt}\``,
    `- **Mode**: \`${output.mode}\``,
    `- **Dataset cases**: ${output.datasetSize}`,
    "",
  ];

  if (output.mode === "live") {
    lines.push(
      "## Provider Summary",
      "",
      "| Provider | Model | Schema Pass | Quality Score | Quote Grounding | Latency p50 | Latency p95 | Est. Cost / 1k |",
      "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |"
    );
    for (const [provider, summary] of Object.entries(output.summaryByProvider || {})) {
      lines.push(
        `| ${provider} | \`${summary.model}\` | ${(summary.schemaPassRate * 100).toFixed(0)}% | ${summary.avgQualityScore}/100 | ${(summary.avgQuoteGroundingRate * 100).toFixed(0)}% | ${summary.latencyP50Ms} ms | ${summary.latencyP95Ms} ms | $${summary.costPer1kAnalysesUsd} |`
      );
    }
  } else {
    lines.push(
      "## Dry-Run Harness Verification",
      "",
      "Live API benchmark was not executed because API keys were not provided in the environment.",
      "Run `node benchmarks/run-benchmark.mjs --mode live` with `GEMINI_API_KEY` and `ANTHROPIC_API_KEY` set to populate live latency, cost, and quality comparisons.",
      "",
      "| Case ID | Locale | Prompt Chars | Fixture Validation |",
      "| --- | --- | ---: | --- |"
    );
    for (const c of output.dryRunChecks || []) {
      const val =
        c.fixtureValidation?.valid === true
          ? `PASS (${c.fixtureValidation.score}/100, grounding ${(c.fixtureValidation.metrics.quoteGroundingRate * 100).toFixed(0)}%)`
          : "Prompt & schema ready (awaiting live API run)";
      lines.push(`| \`${c.caseId}\` | ${c.locale} | ${c.promptChars} | ${val} |`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

async function main() {
  const modeIdx = process.argv.indexOf("--mode");
  const mode = modeIdx >= 0 && process.argv[modeIdx + 1] ? process.argv[modeIdx + 1] : "dry-run";
  const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, "dataset.json"), "utf8"));

  let output;
  if (mode === "live") {
    const hasGemini = Boolean(process.env.GEMINI_API_KEY);
    const hasClaude = Boolean(process.env.ANTHROPIC_API_KEY);
    if (!hasGemini && !hasClaude) {
      throw new Error("Defina GEMINI_API_KEY e/ou ANTHROPIC_API_KEY para executar --mode live.");
    }
    const records = [];
    for (const item of dataset) {
      if (hasGemini) records.push(await runGeminiCase(item));
      if (hasClaude) records.push(await runClaudeCase(item));
    }
    const summaryByProvider = {};
    if (hasGemini) {
      summaryByProvider.gemini = {
        model: GEMINI_MODEL,
        ...summarizeBenchmarkRun(records.filter((r) => r.provider === "gemini")),
      };
    }
    if (hasClaude) {
      summaryByProvider.claude = {
        model: CLAUDE_MODEL,
        ...summarizeBenchmarkRun(records.filter((r) => r.provider === "claude")),
      };
    }
    output = {
      schemaVersion: "1.0.0",
      mode: "live",
      generatedAt: new Date().toISOString(),
      datasetSize: dataset.length,
      summaryByProvider,
      records,
    };
  } else {
    output = {
      schemaVersion: "1.0.0",
      mode: "dry-run",
      generatedAt: new Date().toISOString(),
      datasetSize: dataset.length,
      modelsConfigured: { gemini: GEMINI_MODEL, claude: CLAUDE_MODEL },
      summaryByProvider: {},
      dryRunChecks: runDryRunValidation(dataset),
    };
  }

  fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(output, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(__dirname, "REPORT.md"), formatMarkdownReport(output), "utf8");
  console.log(`Benchmark (${output.mode}) concluído: ${dataset.length} casos avaliados.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
