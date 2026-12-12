# Synthetic Readers Panel (`painel-criticos`)

> **Multi-persona adversarial text & valuation review powered by Gemini and Claude — with deterministic output validation, quote grounding, and provider benchmarking.**

🔗 **Live App**: https://painel.dgo.fi · **Benchmark Dashboard**: `/benchmark`

## Why This Project Exists

Generic LLM critiques tend to be polite and vague. **Synthetic Readers Panel** forces four distinct, skeptical personas to review a document in a single structured pass — citing verbatim passages that weakened conviction, assigning calibrated 0–10 scores, and proposing concrete revisions.

### AI Engineering Highlights

1. **Deterministic Response Validation & Auto-Retry (`lib/response-validator.js`)**
   - Enforces full schema coverage (exact persona IDs, integer scores `0–10`, non-empty sections, zero forbidden dashes).
   - Computes **quote grounding rate**: extracts every quoted passage in `oQueMePerdeu` and verifies it exists verbatim (or near-verbatim normalized) in the user's source text.
   - Performs **1 automatic repair retry** in `app/api/analyze/route.js` with explicit validation feedback before failing closed (`HTTP 502`).
2. **Observability: Quality, Latency & Cost Telemetry (`lib/metrics.js`)**
   - Extracts token usage from `@google/genai` (`usageMetadata`) and `@anthropic-ai/sdk` (`usage`), measures request latency, and computes reference cost estimates (`gemini-3.6-flash` vs `claude-sonnet-5`).
3. **Gemini vs Claude Benchmark Harness (`benchmarks/`)**
   - Evaluates bilingual test cases (`benchmarks/dataset.json`) across schema pass rate, quality score, quote grounding, p50/p95 latency, and estimated cost per 1,000 runs.
   - Run `node benchmarks/run-benchmark.mjs --mode dry-run` locally without keys, or `node benchmarks/run-benchmark.mjs --mode live` with `GEMINI_API_KEY` and `ANTHROPIC_API_KEY` set.
4. **English Valuation Memo Demo (`locale: "en"`)**
   - Built-in **English Valuation Demo** (`Meridian Cloud Systems — FY2026 DCF & Comps Memo`) showcasing buy-side skepticism, SBC accounting audit, peer-group comparability, and bear-case stress-testing with 100% grounded quotes.

## Running Locally

```bash
pnpm install
cp .env.example .env.local
# Add GEMINI_API_KEY and/or ANTHROPIC_API_KEY
pnpm dev
```

Run tests, benchmark dry-run, and build:

```bash
node --test tests/validator-and-metrics.test.mjs
node benchmarks/run-benchmark.mjs --mode dry-run
pnpm run build
```

## Privacy

Submitted text is sent only to the configured model provider (`GEMINI_API_KEY` or `ANTHROPIC_API_KEY`) to generate the review and is not persisted by the application. Public rate limiting uses Upstash Redis with IP keys expiring within 48 hours.

## License

MIT — see [LICENSE](./LICENSE).
