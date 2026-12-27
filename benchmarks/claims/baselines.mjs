// Two lexical retrieval baselines. No training, labels or model APIs.
function tokens(text) {
  return text.normalize('NFC').toLowerCase().match(/\p{N}+(?:[.,]\p{N}+)*%?|\p{L}+/gu) ?? []
}

function counts(words) {
  const tf = new Map()
  for (const word of words) tf.set(word, (tf.get(word) ?? 0) + 1)
  return tf
}

// The reference collection is fixed for both stages: one source sentence
// per document, same language only. Questions and options never enter IDF.
function makeScorer(sentences, model) {
  const df = new Map()
  const n = sentences.length
  let length = 0
  for (const sentence of sentences) {
    const words = tokens(sentence)
    length += words.length
    for (const word of new Set(words)) df.set(word, (df.get(word) ?? 0) + 1)
  }
  if (!n || !length) throw new RangeError('No source tokens for this locale')

  if (model === 'tfidf') {
    // Raw term counts, smoothed IDF and L2 normalisation over source vocabulary.
    function vector(text) {
      const weights = new Map()
      let squared = 0
      for (const [term, tf] of counts(tokens(text))) {
        if (!df.has(term)) continue
        const weight = tf * (1 + Math.log((n + 1) / (df.get(term) + 1)))
        weights.set(term, weight)
        squared += weight * weight
      }
      const norm = Math.sqrt(squared)
      for (const [term, weight] of weights) weights.set(term, weight / norm)
      return weights
    }
    return query => {
      const q = vector(query)
      return candidate => {
        let dot = 0
        for (const [term, weight] of vector(candidate)) dot += weight * (q.get(term) ?? 0)
        return dot
      }
    }
  }

  if (model === 'bm25') {
    // BM25 scores the candidate as the document, once per distinct query
    // term. Even for option ranking the length reference is source sentences.
    const k1 = 1.2
    const b = 0.75
    const avgdl = length / n
    return query => {
      const terms = new Set(tokens(query))
      return candidate => {
        const words = tokens(candidate)
        const tf = counts(words)
        const penalty = k1 * (1 - b + b * words.length / avgdl)
        let sum = 0
        for (const term of terms) {
          const f = tf.get(term)
          if (!f || !df.has(term)) continue
          const freq = df.get(term)
          const idf = Math.log1p((n - freq + 0.5) / (freq + 0.5))
          sum += idf * (k1 + 1) * f / (f + penalty)
        }
        return sum
      }
    }
  }
  throw new RangeError('Expected tfidf or bm25')
}

function bestIndex(candidates, score, key) {
  const scores = candidates.map(score)
  const best = Math.max(...scores)
  const ties = scores.flatMap((s, i) => Math.abs(best - s) <= 1e-12 ? [i] : [])
  if (!ties.length) throw new RangeError('Missing or invalid candidates')
  if (ties.length === 1) return ties[0]
  // FNV-1a on UTF-16 code units. Shared tie-break across paired languages
  // and scorers; only the document ID, question ID and stage seed the draw.
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  return ties[(hash >>> 0) % ties.length]
}

export function baseline(documents, doc, model) {
  const source = documents.filter(d => d.locale === doc.locale).flatMap(d => d.sentences)
  const score = makeScorer(source, model)
  return doc.items.map(({ id, question, options }) => {
    const key = JSON.stringify([doc.id, id])
    // First rank sentences against the question. Then use the winning
    // sentence as the query and rank the three options as candidates.
    const index = bestIndex(doc.sentences, score(question), key + ':sentence')
    const quote = doc.sentences[index]
    const choice = 'ABC'[bestIndex(options, score(quote), key + ':option')]
    return { id, choice, quote }
  })
}
