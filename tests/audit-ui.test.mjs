import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Script } from 'node:vm'
import { auditHtml } from '../benchmarks/claims/audit.mjs'

const corpus = JSON.parse(readFileSync(new URL('../benchmarks/claims/corpus.json', import.meta.url), 'utf8'))
// Exercise rendering and data isolation with corpus text only. No reviewer labels or model outputs.
const items = corpus.flatMap(group => group.items.map(item => ({
  id: createHash('sha256').update(JSON.stringify([group.locale, group.id, item.id])).digest('hex'),
  locale: group.locale, source: group.sentences.join('\n'),
  question: item.question, claim: item.options[0], quote: group.sentences[0]
})))

test('only blind review fields reach the offline page, with no executable input', () => {
  const probe = '</script><script>alert(1)</script>&\u2028\u2029'
  const html = auditHtml(items.map(row => ({ ...row, model: 'private-metadata', support: [1], source: row.source + probe })), probe)
  assert.doesNotMatch(html, /private-metadata|<script>alert|<script [^>]*src=|\.innerHTML/)
  assert.match(html, /connect-src 'none'/)
  const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  assert.equal(blocks.length, 2)
  const parsed = JSON.parse(blocks[0][1])
  assert.equal(parsed.runId, probe)
  assert.deepEqual(parsed.items, items.map(row => ({ ...row, source: row.source + probe })))
  assert.doesNotThrow(() => new Script(blocks[1][1]))
})

test('audit refuses duplicate identifiers and invalid input', () => {
  assert.throws(() => auditHtml([], 'batch'), TypeError)
  assert.throws(() => auditHtml(items, ''), TypeError)
  assert.throws(() => auditHtml([items[0], items[0]], 'batch'), TypeError)
  assert.throws(() => auditHtml([{ ...items[0], locale: null }], 'batch'), TypeError)
})
