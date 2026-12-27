// Reference map for a bounded evidence-selection task. No model grades another model.
import { tasks, cpuVersion } from './cpu-prompts.mjs'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const version = 'claim-evidence-v1'
export const labels = ['supported', 'misused', 'not_found', 'uncertain']
export const data = JSON.parse(readFileSync(new URL('./corpus.json', import.meta.url)))
const alphabet = ['A', 'B', 'C']
const text = s => typeof s === 'string' && s.length > 0 && s === s.trim()
export function validate(corpus) {
  if (corpus.length !== 16) throw Error('Expected eight bilingual pairs')
  for (const d of corpus) {
    const {id, locale, sentences, items} = d
    if (!/^[a-z]+(-[a-z]+)*$/.test(id) || !['en','pt'].includes(locale) ||
        sentences.length !== 4 || !sentences.every(text) || new Set(sentences).size !== 4 ||
        items.length !== 4 || corpus.filter(c => c.id === id && c.locale === locale).length !== 1)
      throw Error('Invalid document: ' + id)
    const twin = corpus.find(c => c.id === id && c.locale !== locale)
    if (!twin || new Set(items.flatMap(q=>q.support.filter(Boolean))).size !== 4)
      throw Error('Missing pair or untested sentence: ' + id)
    for (const [index,q] of items.entries()) {
      const {options, support} = q
      if (q.id !== 'q'+(index+1) || !text(q.question) || options.length !== 3 ||
          !options.every(text) || new Set(options).size !== 3 || support.length !== 3 ||
          support.some(n => n !== null && ![1,2,3,4].includes(n)) ||
          support.filter(Boolean).length !== 1 ||
          hash(support) !== hash(twin.items[index]?.support))
        throw Error('Invalid key or bilingual mismatch: '+id+' '+q.id)
    }
  }
}
validate(data)
export const blind = data.map(({id,locale,sentences,items}) => ({
  id,locale,sentences,items:items.map(({id,question,options})=>({id,question,options}))
}))
export function prompt(doc) {
  const instruction = doc.locale === 'pt'
    ? 'Leia o documento. Para cada pergunta, escolha a única afirmação sustentada e copie literalmente a frase inteira que a sustenta, incluindo a pontuação. Não acrescente explicações. Devolva somente um array JSON de quatro objetos. Use as chaves id, choice (A, B ou C) e quote (a frase exata).'
    : 'Read the document. For each question, select the only supported claim and copy the entire sentence that supports it verbatim, including punctuation. No explanations. Return only a JSON array of four objects. Use the keys id, choice (A, B or C) and quote (the exact sentence).'
  const tasks = doc.items.map(q=> [q.id+' '+q.question,
    ...q.options.map((s,i)=> alphabet[i]+') '+s)].join('\n')).join('\n\n')
  return [instruction,doc.sentences.join('\n'),tasks].join('\n\n')
}
export const spec = hash({version, data, prompts:blind.map(prompt)})
export const cpuSpec = hash({spec,cpuVersion,inputs:blind.map(tasks)})
export function score(doc, q, answer) {
  const opt = alphabet.indexOf(answer?.choice)
  if (opt < 0 || !text(answer?.quote) || answer.quote.length > 2000) return {label:'invalid'}
  const claim = q.options[opt], quote = answer.quote
  if (['SEM EVIDÊNCIA','NO EVIDENCE'].includes(quote)) return {claim,quote,label:'abstained',correct:q.support[opt]!==null,present:false}
  const i = doc.sentences.indexOf(quote)
  const present = doc.sentences.join('\n').includes(quote)
  // Only whole, mapped sentences can be automatically classified for support.
  const label = !present ? 'not_found' : i < 0 ? 'uncertain'
    : q.support[opt] === i+1 ? 'supported' : 'misused'
  return {claim,quote,label,present,correct: q.support[opt] !== null}
}
export function decode(doc,raw) {
  let a
  try { a = JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'')) }
  catch { return [] }
  if (!Array.isArray(a) || a.length!==4 ||
      new Set(a.map(x=>x?.id)).size !== 4 ||
      a.some(x=>!doc.items.some(q=>q.id===x?.id))) return []
  return a
}
export function makeRun(kind,models) {
  if (!['baseline','api','open'].includes(kind) || models.length!==2 || new Set(models).size!==2 ||
      !models.every(m=>/^[a-zA-Z0-9.:/_-]{1,120}$/.test(m))) throw Error('Invalid run configuration')
  return {version,spec:kind==='open'?cpuSpec:spec,kind,models,records:[]}
}
export function evaluate(run) {
  const {version:v,spec:s,models,kind,records} = run
  makeRun(kind,models)
  if (v!==version || s!==(kind==='open'?cpuSpec:spec) || records.length!==models.length*data.length)
    throw Error('Incomplete run or changed references')
  const rows=[]
  for (const doc of data) for (const model of models) {
    const r = records.filter(t=>t.id===doc.id && t.locale===doc.locale && t.model===model)
    if (r.length!==1 || typeof r[0].raw!=='string' || r[0].promptHash!==hash(kind==='open'?tasks(doc):prompt(doc)))
      throw Error('Missing, duplicate or mismatched record')
    const parsed=decode(doc,r[0].raw)
    for (const q of doc.items) {
      const id = hash([version,kind,model,doc.locale,doc.id,q.id]).slice(0,20)
      rows.push({id,model,locale:doc.locale,document:doc.id,item:q.id,
        question:q.question,source:doc.sentences.join('\n'),
        ...score(doc,q,parsed.find(a=>a.id===q.id))})
    }
  }
  return rows
}
export function stats(rows) {
  const n = rows.length
  const counts=Object.fromEntries([...labels,'invalid','abstained'].map(k=>[k,rows.filter(r=>r.label===k).length]))
  return {n,...counts,literal:rows.filter(r=>r.present).length,correct:rows.filter(r=>r.correct).length,
    supportRate:n ? counts.supported/n : null}
}
// Select independently of outcome within each model × language stratum.
export function sample(rows, kind='baseline') {
  const rank = r=>hash(['review-v1',r.id])
  const order = (a,b)=>rank(a).localeCompare(rank(b),'en')
  const eligible=rows.filter(r=>!['invalid','abstained'].includes(r.label))
  // The first CPU run had no eligible records in one stratum. For open
  // models, include the entire eligible set, preserving the blind shuffle.
  if(kind==='open')return eligible.sort(order)
  const result=[]
  for (const m of new Set(rows.map(r=>r.model))) for (const l of ['pt','en']) {
    const bucket=eligible.filter(r=>r.model===m && r.locale===l)
    result.push(...bucket.sort(order).slice(0,16))
  }
  return result.sort(order)
}
export function compare(sampled,runId,audit) {
  if (audit.runId !== runId || !Array.isArray(audit.labels)) throw Error('Wrong review file')
  const pairs = new Map()
  for (const {id,label} of audit.labels) {
    if (!sampled.some(s=>s.id===id) || pairs.has(id) || !labels.includes(label))
      throw Error('Unknown or duplicate review ID or invalid label')
    pairs.set(id,label)
  }
  const confusion = {}, disagreements=[], groups=new Map()
  let certain=0,errors=0,abstentions=0
  for (const r of sampled) {
    const h = pairs.get(r.id)
    if (!h) throw Error('Finish every sampled item before reporting')
    const key=r.label+' / '+h
    confusion[key]=(confusion[key]||0)+1
    const group=r.model+' / '+r.locale
    if(!groups.has(group))groups.set(group,{n:0,certain:0,errors:0})
    const g=groups.get(group)
    g.n++
    if (h==='uncertain') continue
    if (r.label==='uncertain') {abstentions++; continue}
    certain++; g.certain++
    if (h!==r.label){errors++;g.errors++;disagreements.push(r.id)}
  }
  return {reviewed:pairs.size,uncertain:sampled.length-certain-abstentions,
    abstentions,certain,errors,disagreements,confusion,groups:Object.fromEntries(groups)}
}
