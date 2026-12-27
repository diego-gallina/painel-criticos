import test from 'node:test'
import assert from 'node:assert/strict'
import { data,blind,validate,score,evaluate,stats,sample,compare,hash,prompt,decode } from '../benchmarks/claims/protocol.mjs'
import { tasks } from '../benchmarks/claims/cpu-prompts.mjs'
import { localRun } from '../benchmarks/claims/run.mjs'
import { baseline } from '../benchmarks/claims/baselines.mjs'
const run=localRun()
const doc=data[0],q=doc.items[0],ix=q.support.findIndex(Boolean)
const option='ABC'[ix], quote=doc.sentences[q.support[ix]-1]
test('keys have paired documents, a single gold option and an unambiguous full sentence',()=>{
  validate(data)
  for(const f of [
    c=>{c[0].items[0].support=[1,1,null]},
    c=>{c[0].items[0].support=[1,null,null]},
    c=>{c[0].sentences[0]=c[0].sentences[1]},
    c=>{c.push(c[0])}
  ]) {
    const bad=structuredClone(data)
    f(bad)
    assert.throws(()=>validate(bad))
  }
  for(const d of blind) {
    assert.ok(d.items.every(q=>!('support' in q)))
    assert.equal(tasks(d).length,4)
    assert.deepEqual(tasks(d),tasks(data.find(t=>t.id===d.id && t.locale===d.locale)))
    assert.doesNotMatch(prompt(d),/"support":/)
  }
})
test('distinguish fabricated, exact but misused, partial, abstention and missing',()=>{
  const judge=(quote,choice=option)=>score(doc,q,{choice,quote}).label
  assert.equal(judge(quote),'supported')
  assert.equal(judge(quote,'ABC'[(ix+1)%3]),'misused')
  assert.equal(judge(doc.sentences[q.support[ix]%4]),'misused')
  assert.equal(judge('fabricated '+quote),'not_found')
  assert.equal(judge(quote.slice(0,-1)),'uncertain')
  assert.equal(judge('SEM EVIDÊNCIA'),'abstained')
  assert.equal(judge(''),'invalid')
  assert.equal(judge(quote,'D'),'invalid')
  assert.equal(judge(quote.toUpperCase()),'not_found')
})
test('all 64 positive controls, 64 swaps, 128 distortions, and 64 fabricated quotes behave as specified',()=>{
  for(const d of data) for(const q of d.items){
    const sentence=q.support.find(Boolean)
    for(const [i,key] of q.support.entries()){
      const ans={choice:'ABC'[i],quote:d.sentences[sentence-1]}
      assert.equal(score(d,q,ans).label,key?'supported':'misused')
      if(key){
        assert.equal(score(d,q,{...ans,quote:d.sentences[sentence%4]}).label,'misused')
        assert.equal(score(d,q,{...ans,quote:ans.quote+'XYZ'}).label,'not_found')
      }
    }
  }
})
test('malformed responses and duplicates count against the fixed denominator',()=>{
  const f=structuredClone(run)
  f.records[0].raw='no response'
  assert.equal(stats(evaluate(f)).invalid,4)
  assert.equal(stats(evaluate(f)).n,128)
  const dup=JSON.parse(run.records[0].raw)
  dup[1].id=dup[0].id
  assert.deepEqual(decode(doc,JSON.stringify(dup)),[])
  const old=structuredClone(run);old.spec='obsolete'
  assert.throws(()=>evaluate(old))
  const dupe=structuredClone(run);dupe.records[0]=dupe.records[1]
  assert.throws(()=>evaluate(dupe))
  const incomplete=structuredClone(run);incomplete.records.pop()
  assert.throws(()=>evaluate(incomplete))
})
test('controls use no labels, do not mix languages, and can be rerun exactly',()=>{
  assert.deepEqual(localRun(),run)
  for(const m of run.models) for(const d of blind) {
    const same=blind.filter(x=>x.locale===d.locale).reverse()
    assert.deepEqual(baseline(same,d,m),baseline(blind,d,m))
  }
})
test('rerandomisation is stable; review accepts only complete, matching, unique records',()=>{
  const all=evaluate(run), audit=sample(all),runId=hash(run)
  assert.equal(audit.length,64)
  assert.deepEqual(sample(all.slice().reverse()),audit)
  for(const model of run.models) for(const locale of ['pt','en'])
    assert.equal(audit.filter(x=>x.model===model && x.locale===locale).length,16)
  const labels=audit.map(({id,label})=>({id,label}))
  assert.equal(compare(audit,runId,{runId,labels}).errors,0)
  labels[0].label='not_found'
  labels[1].label='uncertain'
  const result=compare(audit,runId,{runId,labels})
  assert.deepEqual([result.errors,result.certain,result.uncertain],[1,63,1])
  for(const bad of [{runId:'wrong',labels},{runId,labels:labels.slice(1)},{runId,labels:[...labels,labels[0]]}])
    assert.throws(()=>compare(audit,runId,bad))
})
import { extract } from '../benchmarks/claims/extract.mjs'
test('secondary extraction handles punctuation and wrappers without searching the source',()=>{
  assert.equal(extract('Sem Evidência.').quote,'SEM EVIDÊNCIA')
  assert.equal(extract('no evidence!').quote,'NO EVIDENCE')
  assert.equal(extract('The total was 4.5 million. More words.').quote,'The total was 4.5 million.')
  assert.equal(extract('Here you go:\n“An invented sentence.”\nOther text.').quote,'An invented sentence.')
  assert.equal(extract('"Sentence." "Second."').rule,'unchanged')
})
