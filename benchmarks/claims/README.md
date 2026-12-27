# Does the quotation support the claim?

A source search can confirm a string while missing a change of denominator. In one fictional survey, 30% **of self-employed respondents** use a digital assistant weekly. A statement about 30% **of all respondents** changes the group, even if a perfectly copied sentence appears next to it.

This is a controlled, closed-set experiment next to the panel's free-text reviews. It tests evidence selection separately from the production validator. Its scores do not measure the factual accuracy of arbitrary panel reviews.

## Design

* [Eight paired sources](corpus.json), each with four sentences in Brazilian Portuguese and English, yield 32 paired questions. The two language versions share the same option order and evidence positions. One of three candidate claims is intended to be supported by one complete sentence. The provisional keys were constructed with AI assistance. No human labels are implied.
* The prompt exporter removes the support map. A model picks a claim, then produces a quotation. A predeclared key maps each complete source sentence to the claims it supports. No LLM judges these responses. Questions are part of the interpretation context.
* [CPU protocol](cpu-prompts.mjs). For each model and question the first pass selects the largest next-token logit among A, B and C. In a separate pass the model sees the document and the selected claim and freely generates up to 64 tokens, greedily, with an explicit abstention option. The second pass cannot see the key or the question. It receives the document, the selected claim and the copying instruction. Some claims contain pronouns that rely on the original question. The missing context is a limitation of this design. Each batch contains the four questions from a single source. The answer options constrain the claim, not the quotation.
* The two checkpoints are instruction-tuned Qwen2.5 variants in the same family. The comparison is descriptive. Languages differ in wording and tokenization. Four tasks share each document. With eight documents, effects of language, model size or general reasoning ability cannot be isolated.
* [Lexical controls](baselines.mjs). TF-IDF cosine similarity and BM25 first retrieve a sentence for the question, then match that sentence to a candidate claim. Their vocabulary statistics come only from the 32 sentences in the respective language. Literal quotation is guaranteed by construction. Their results are separate from neural inference.
* A different, optional API protocol asks for a batch of four JSON answers in one call. Do not pool API and CPU protocol scores. Neither the lexical controls nor the CPU mode consumes a paid API.

## Scoring

The unit is a question, model and language. Every requested unit stays in the denominator. We count the selected claim independently of quotation quality. After trimming outer whitespace in the CPU output, matching preserves case, accents, punctuation and line breaks.

| Classification | Rule |
|---|---|
| supported | The chosen claim and its exact supporting sentence match the key. |
| misused | The sentence exists but the key does not support the chosen claim with it. |
| not_found | The quotation is absent as a literal substring. Includes formatting errors and paraphrases. This does not establish deliberate invention. |
| uncertain | A literal substring exists but does not equal one mapped sentence. |
| abstained | The model used the specified no-evidence answer. |
| invalid | Missing or malformed answer. A malformed API batch invalidates its four slots. |

Literal counts include supported, misused and uncertain items. A greater literal rate need not imply more grounded claims. PT minus EN is the difference in paired support rates in percentage points. Each report includes the full two-by-two counts. The baseline and CPU programs retain different raw output formats and share the scorer.

## Reproduce

From the repository root, using Node 22 or later, no provider keys are needed to check existing outputs.

```sh
node --test tests/*.test.mjs
node benchmarks/claims/run.mjs baseline
node benchmarks/claims/run.mjs replay benchmarks/claims/open
```

The last command recomputes the report, the per-item JSON Lines and a standalone review page from recorded outputs. The input hash covers the corpus, prompts and protocol version. The CPU raw record contains the saved letter logits, generated token IDs, decoded strings, model revisions, software versions and timings. The normalised choice is derived from those three logits. The original model text remains available in each record.

A fresh CPU run uses two public checkpoints, Python 3.11 and a clean environment. The [workflow](../../.github/workflows/claim-cpu.yml) runs each checkpoint on a separate CPU machine. For local inference run the following commands once per new directory.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.8.0
python -m pip install -r benchmarks/claims/cpu-requirements.txt
node benchmarks/claims/cpu.mjs prepare .claims-run
python benchmarks/claims/cpu.py .claims-run 0
python benchmarks/claims/cpu.py .claims-run 1
node benchmarks/claims/cpu.mjs combine .claims-run
node benchmarks/claims/run.mjs replay .claims-run
```

To replay the same weights, pass `--revision SHA` to each Python invocation using the corresponding SHA in the recorded run. Otherwise the runner resolves the current revision and pins it for that execution. Floating-point differences may remain across CPU types. The script uses safetensors and disables remote model code. This is inference, without any adjustment to model weights.

For the optional paid provider run, explicitly set GEMINI_API_KEY, ANTHROPIC_API_KEY, GEMINI_MODEL and CLAUDE_MODEL in the local environment. Then run `node benchmarks/claims/run.mjs live .claims-api` after installing project dependencies. It makes 16 logical requests per provider with a maximum of 1,200 output tokens each. An interrupted run retains partial records and produces no comparative report. Inspect output before sharing. Never commit credentials, user documents, personal information or reviewer notes.

## Blind review

1. Before inspecting predictions, open the generated audit.html locally. No network is required. This page omits model names, keys, scores and automatic labels. Use the question to resolve references in a claim. If the quoted passage is absent choose “Não encontrada”. If present, decide whether it supports the entire claim in context. Use “Em dúvida” when the evidence is ambiguous.
2. The initial workflow sampled up to 16 eligible items per model and language. The larger model abstained on every English item, so the first artifact had just 48 eligible sampled items. After the run, we expanded the repository’s CPU review to **all 96 non-abstaining outputs**, including nonliteral responses. This changes which outputs a human checks, not the 128 scored results. Use the current review page, not the initial workflow artifact. Review order is fixed by a hash. The same question can appear twice. The non-CPU protocols still sample up to 16 valid, non-abstaining items per stratum.
3. Export the JSON, including any optional notes, and keep it private. Partial progress can be imported back. The reporting script requires every sampled ID exactly once for the same run.
4. Run `node benchmarks/claims/run.mjs replay benchmarks/claims/open /path/to/review.json`. It produces reviewed-REPORT.md and reviewed-summary.json separately. The reviewer is responsible for the labels. Do not substitute generated annotations for a person's review.
5. Report disagreements divided by jointly decidable items with counts for uncertain human labels and automatic abstentions. The result measures disagreement with this reviewer on the sampled outputs. It does not estimate all errors in the corpus. Inspect discrepancies and identify ambiguous references or verifier limitations before publishing any review findings.

### Answer extraction and robustness

The primary CPU score treats the full non-padding decoded answer, after outer whitespace trimming, as the attempted quotation. Instructions ask for exactly one sentence. An introduction, a quotation wrapped in punctuation, a different case for the abstention phrase, multiple sentences or a clipped output can therefore register as absent. This is a strict instruction-following and evidence-pair test. Do not call its absence rate a hallucination rate.

The separate [extraction check](extract.mjs) was designed **after seeing the smaller model's outputs**. Without reading a document or a key it takes a single uniquely delimited quotation, otherwise the first sentence of unquoted output. It recognises punctuation and case variants of the abstention markers. Multiple quoted spans remain unchanged. This rule can remove material qualifications or pick explanatory text. The sensitivity report preserves the primary denominator and is not the main score.

For an offline audit use the source, question and full attempted quotation. Record a note if the literal rule flags a wrapper, an informal abstention or a paraphrase. No model sees the candidate key. The reviewer can still infer style or see the same question twice. The review file does not name the model or reveal the automatic verdict.
