# Lexical retrieval controls (no LLM calls)

Protocol hash `ae6a0fa3842b788a16b76542a3c89c6709ccf7deaa7ab1b6ebce5ec10732797c`

Each row covers the same 32 questions in one language. A full match requires both the selected proposition and its exact supporting sentence. Every requested item stays in the denominator.

| System | Language | N | Right option | Literal quote | Supported | Misused | Absent | Unmapped | Abstained | Invalid |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tfidf | pt | 32 | 16 | 32 | 16 | 16 | 0 | 0 | 0 | 0 |
| tfidf | en | 32 | 18 | 32 | 18 | 14 | 0 | 0 | 0 | 0 |
| bm25 | pt | 32 | 17 | 32 | 16 | 16 | 0 | 0 | 0 | 0 |
| bm25 | en | 32 | 19 | 32 | 18 | 14 | 0 | 0 | 0 | 0 |

## Paired support by question

| System | Both | PT only | EN only | Neither | PT minus EN (pp) |
|---|---:|---:|---:|---:|---:|
| tfidf | 15 | 1 | 3 | 13 | -6.25 |
| bm25 | 15 | 1 | 3 | 13 | -6.25 |

Eight paired documents. Descriptive results only. The provisional answer key was generated with AI assistance. No inference about language ability or open-ended generation follows from these counts.

## Independent review

Pending. The automatic labels have not been verified by a human.
