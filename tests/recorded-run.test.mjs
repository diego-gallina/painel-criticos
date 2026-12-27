import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hash, evaluate, stats, sample } from '../benchmarks/claims/protocol.mjs'
import { models } from '../benchmarks/claims/cpu-prompts.mjs'
const get = file => readFileSync(new URL('../benchmarks/claims/'+file,import.meta.url),'utf8')
test('public CPU results can be reconstructed from the saved text and letter logits',()=>{
  const run=JSON.parse(get('open/raw.json'))
  assert.equal(run.kind,'open')
  assert.deepEqual(run.models,models)
  const observed=JSON.parse(get('open/summary.json'))
  assert.equal(run.spec,observed.spec)
  for(const r of run.records){
    assert.match(r.revision,/^[a-f0-9]{40}$/)
    assert.equal(r.environment.device,'cpu')
    assert.equal(r.outputs.length,4)
    const rebuilt=r.outputs.map(item=>{
      assert.equal(item.abc.length,3)
      assert.ok(item.abc.every(Number.isFinite))
      assert.ok(item.tokens.length<=r.environment.maxNewTokens)
      return {id:item.id,choice:'ABC'[item.abc.indexOf(Math.max(...item.abc))],quote:item.text.trim()}
    })
    assert.deepEqual(rebuilt, JSON.parse(r.raw))
  }
  const rows=evaluate(run)
  assert.equal(rows.length,128)
  assert.equal(new Set(rows.map(r=>r.id)).size,128)
  assert.deepEqual(stats(rows),observed.overall)
  for(const {model,locale,...expected} of observed.results){
    assert.deepEqual(stats(rows.filter(r=>r.model===model && r.locale===locale)),expected)
  }
  assert.equal(hash(rows.map(({source,...row})=>row)),hash(get('open/claims.jsonl').trim().split('\n').map(s=>JSON.parse(s))))
  assert.equal(observed.human,null)
  const review=sample(rows,run.kind)
  assert.equal(review.length,96)
  assert.equal(review.length,rows.length-observed.overall.abstained-observed.overall.invalid)
  assert.equal(review.filter(r=>r.label==='misused').length,12)
  assert.equal(review.filter(r=>r.label==='supported').length,8)
  assert.equal(review.filter(r=>r.label==='not_found').length,76)
})
