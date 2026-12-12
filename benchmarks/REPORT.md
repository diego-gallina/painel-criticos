# Benchmark Report — Gemini vs Claude

- **Generated at**: `2026-12-12T15:26:03.935Z`
- **Mode**: `dry-run`
- **Dataset cases**: 4

## Dry-Run Harness Verification

Live API benchmark was not executed because API keys were not provided in the environment.
Run `node benchmarks/run-benchmark.mjs --mode live` with `GEMINI_API_KEY` and `ANTHROPIC_API_KEY` set to populate live latency, cost, and quality comparisons.

| Case ID | Locale | Prompt Chars | Fixture Validation |
| --- | --- | ---: | --- |
| `pt-tcc-ia-municipios` | pt | 2100 | PASS (100/100, grounding 100%) |
| `en-saas-valuation-dcf` | en | 1922 | PASS (100/100, grounding 100%) |
| `pt-opiniao-produtividade` | pt | 1803 | Prompt & schema ready (awaiting live API run) |
| `en-technical-memo-latency` | en | 1729 | Prompt & schema ready (awaiting live API run) |
