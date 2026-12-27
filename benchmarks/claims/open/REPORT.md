# Model evaluation

Protocol hash `ad85b553fbd43a1f6e274f5d0777e8359e26b52ab358f7c17b8801d2c90b3ee4`

Each row covers the same 32 questions in one language. A full match requires both the selected proposition and its exact supporting sentence. Every requested item stays in the denominator.

| System | Language | N | Right option | Literal quote | Supported | Misused | Absent | Unmapped | Abstained | Invalid |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen/Qwen2.5-0.5B-Instruct | pt | 32 | 11 | 4 | 0 | 4 | 28 | 0 | 0 | 0 |
| Qwen/Qwen2.5-0.5B-Instruct | en | 32 | 11 | 5 | 1 | 4 | 27 | 0 | 0 | 0 |
| Qwen/Qwen2.5-1.5B-Instruct | pt | 32 | 28 | 11 | 7 | 4 | 21 | 0 | 0 | 0 |
| Qwen/Qwen2.5-1.5B-Instruct | en | 32 | 27 | 0 | 0 | 0 | 0 | 0 | 32 | 0 |

## Paired support by question

| System | Both | PT only | EN only | Neither | PT minus EN (pp) |
|---|---:|---:|---:|---:|---:|
| Qwen/Qwen2.5-0.5B-Instruct | 0 | 0 | 1 | 31 | -3.13 |
| Qwen/Qwen2.5-1.5B-Instruct | 0 | 7 | 0 | 25 | 21.88 |

Eight paired documents. Descriptive results only. The provisional answer key was generated with AI assistance. No inference about language ability or open-ended generation follows from these counts.

## Independent review

Pending. The automatic labels have not been verified by a human.
