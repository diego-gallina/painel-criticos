# Synthetic Readers Panel

[Reading panel](https://painel.dgo.fi) · [Benchmark](https://painel.dgo.fi/benchmark) · [Reproduction guide](benchmarks/claims/README.md)

A critique may quote a document word for word and still misrepresent it. The reading panel checks whether quotations occur in a source. This separate bilingual experiment asks the next question. Does the selected passage actually justify the accompanying claim?

## Claim and evidence study

Eight fictional documents have matched Portuguese and English versions. Each contains four questions. Two Qwen2.5 Instruct checkpoints chose among three claims, then generated a passage in a separate pass. The code scored the pair against a keyed sentence, without a language model judging its own output. The task tests a fixed set of claims. It does not evaluate all statements in an open-ended critique.

**First CPU run**
Of 128 attempted pairs, 20 contained a literal passage under the strict whole-output check. Of these, 8 supported the selected claim and 12 paired a genuine sentence with an unsupported claim.

| Checkpoint | Language | N | Correct claim | Literal | Supported | Misused | Absent | Abstentions | Other |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen2.5 0.5B | PT | 32 | 11 | 4 | 0 | 4 | 28 | 0 | 0 |
| Qwen2.5 0.5B | EN | 32 | 11 | 5 | 1 | 4 | 27 | 0 | 0 |
| Qwen2.5 1.5B | PT | 32 | 28 | 11 | 7 | 4 | 21 | 0 | 0 |
| Qwen2.5 1.5B | EN | 32 | 27 | 0 | 0 | 0 | 0 | 32 | 0 |

The larger model selected 27 of 32 English claims correctly, then returned “NO EVIDENCE” in all 32 English quotation requests. Each quotation request saw the selected claim and source, without the question. The result is specific to this prompt and checkpoint. It cannot establish a general language gap.

**How to read this.** Literal passages include supported, misused and unmapped matches. Other includes unmapped and malformed responses. An absent string can reflect extra commentary, punctuation, multiple sentences, paraphrase or truncation. It is not necessarily a fabricated quotation. A [post hoc parsing check](benchmarks/claims/open/sensitivity.md), added after inspecting the smaller model, yielded 14/128 supported pairs. Both analyses use the same saved completions.

**Why the extra check matters.** TF-IDF and BM25 retrieved exact source sentences in all 128 lexical control trials. The answer key credited only 68 complete pairs. For example, a passage about 30% of self-employed workers cannot justify the same percentage for all survey respondents.

**Limitations.** The corpus and provisional answer key were created with AI assistance. Human review is pending for the 96 outputs outside the exact abstention category. The sample contains only eight document pairs, in two languages, and two sizes of one model family. This is CPU inference with PyTorch. No model weights were updated.

[Workflow run](https://github.com/diego-gallina/painel-criticos/actions/runs/52034488918) · [Paired counts](benchmarks/claims/open/REPORT.md) · [Raw outputs](benchmarks/claims/open/raw.json) · [Scored pairs](benchmarks/claims/open/claims.jsonl) · [Lexical controls](benchmarks/claims/controls/REPORT.md) · [Blind audit instructions](benchmarks/claims/README.md#blind-review)

Run locally with Node 22 or newer to replay stored results without keys or model downloads.

```sh
node benchmarks/claims/run.mjs replay benchmarks/claims/open
node benchmarks/claims/run.mjs baseline
node --test tests/*.test.mjs
```

## How the reading panel works

Generic LLM critiques tend to be polite and vague. **Synthetic Readers Panel** forces four distinct, skeptical personas to review a document in a single structured pass — citing verbatim passages that weakened conviction, assigning calibrated 0–10 scores, and proposing concrete revisions.

### AI Engineering Highlights

1. **Deterministic Response Validation & Auto-Retry (`lib/response-validator.js`)**
   - Enforces full schema coverage (exact persona IDs, integer scores `0–10`, non-empty sections, zero forbidden dashes).
   - Computes **quote grounding rate**: extracts every quoted passage in `oQueMePerdeu` and verifies it exists verbatim (or near-verbatim normalized) in the user's source text.
   - Performs **1 automatic repair retry** in `app/api/analyze/route.js` with explicit validation feedback before failing closed (`HTTP 502`).
2. **Observability: Quality, Latency & Cost Telemetry (`lib/metrics.js`)**
   - Extracts token usage from `@google/genai` (`usageMetadata`) and `@anthropic-ai/sdk` (`usage`), measures request latency, and computes reference cost estimates for the configured providers.
3. **Gemini vs Claude Benchmark Harness (`benchmarks/`)**
   - Evaluates bilingual test cases (`benchmarks/dataset.json`) across schema pass rate, quality score, quote grounding, p50/p95 latency, and estimated cost per 1,000 runs.
   - Run `node benchmarks/run-benchmark.mjs --mode dry-run` locally without keys, or `node benchmarks/run-benchmark.mjs --mode live` with `GEMINI_API_KEY` and `ANTHROPIC_API_KEY` set.
4. **English Valuation Memo Demo (`locale: "en"`)**
   - Built-in **English Valuation Demo** (`Meridian Cloud Systems — FY2026 DCF & Comps Memo`) showcasing buy-side skepticism, SBC accounting audit, peer-group comparability, and bear-case stress-testing with a quotation presence test.

## Running Locally

```bash
pnpm install
cp .env.example .env.local
# Add GEMINI_API_KEY and/or ANTHROPIC_API_KEY
pnpm dev
```

Run tests, benchmark dry-run, and build:

```bash
node --test tests/*.test.mjs
node benchmarks/run-benchmark.mjs --mode dry-run
pnpm run build
```

## Privacy

The benchmark uses synthetic texts and saves public experimental outputs separately. Text submitted through the reading panel is sent only to the configured model provider (`GEMINI_API_KEY` or `ANTHROPIC_API_KEY`) to generate the review and is not persisted by the application. Public rate limiting uses Upstash Redis with IP keys expiring within 48 hours.

## License

MIT — see [LICENSE](./LICENSE).