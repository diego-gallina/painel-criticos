# Post hoc extraction check

This diagnostic was added after viewing the smaller model. It reads no reference answers when choosing a span. It takes a single delimited quote when unique, otherwise the first sentence in unquoted text, and recognises case and final punctuation variants of the abstention marker. Multiple delimited quotes stay intact. This can drop qualifications. It is separate from the predeclared whole-output score and its human review.

## Model evaluation

Protocol hash `ad85b553fbd43a1f6e274f5d0777e8359e26b52ab358f7c17b8801d2c90b3ee4`

Each row covers the same 32 questions in one language. A full match requires both the selected proposition and its exact supporting sentence. Every requested item stays in the denominator.

| System | Language | N | Right option | Literal quote | Supported | Misused | Absent | Unmapped | Abstained | Invalid |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen/Qwen2.5-0.5B-Instruct | pt | 32 | 11 | 6 | 0 | 6 | 17 | 0 | 9 | 0 |
| Qwen/Qwen2.5-0.5B-Instruct | en | 32 | 11 | 22 | 4 | 18 | 10 | 0 | 0 | 0 |
| Qwen/Qwen2.5-1.5B-Instruct | pt | 32 | 28 | 16 | 10 | 6 | 16 | 0 | 0 | 0 |
| Qwen/Qwen2.5-1.5B-Instruct | en | 32 | 27 | 0 | 0 | 0 | 0 | 0 | 32 | 0 |

## Paired support by question

| System | Both | PT only | EN only | Neither | PT minus EN (pp) |
|---|---:|---:|---:|---:|---:|
| Qwen/Qwen2.5-0.5B-Instruct | 0 | 0 | 4 | 28 | -12.50 |
| Qwen/Qwen2.5-1.5B-Instruct | 0 | 10 | 0 | 22 | 31.25 |

Eight paired documents. Descriptive results only. The provisional answer key was generated with AI assistance. No inference about language ability or open-ended generation follows from these counts.

## Independent review

Pending. The automatic labels have not been verified by a human.
