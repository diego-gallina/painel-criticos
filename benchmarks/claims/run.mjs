import { extract } from './extract.mjs'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { baseline } from './baselines.mjs'
import { auditHtml } from './audit.mjs'
import { blind, spec, prompt, hash, makeRun, evaluate, stats, sample, compare } from './protocol.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const [command='baseline',arg,review] = process.argv.slice(2)
const json = path => JSON.parse(readFileSync(path,'utf8'))
function save(path, value) {
  writeFileSync(path+'.tmp', typeof value==='string'?value:JSON.stringify(value,null,2)+'\n')
  renameSync(path+'.tmp', path)
}
export function localRun() {
  const run=makeRun('baseline',['tfidf','bm25'])
  for (const doc of blind) for (const model of run.models) {
    const raw=JSON.stringify(baseline(blind,doc,model))
    run.records.push({model,id:doc.id,locale:doc.locale,promptHash:hash(prompt(doc)),raw})
  }
  return run
}
function summarize(rows,run,manual) {
  const results=[], gaps=[]
  for(const model of run.models) {
    const byLang = ['pt','en'].map(locale=>{
      const part=rows.filter(r=>r.model===model && r.locale===locale)
      const totals=stats(part)
      results.push({model,locale,...totals})
      return part
    })
    const pt=byLang[0], en=byLang[1]
    const counts={both:0,onlyPT:0,onlyEN:0,neither:0}
    for(const a of pt){
      const b=en.find(r=>r.document===a.document && r.item===a.item)
      const x=a.label==='supported',y=b.label==='supported'
      counts[x && y?'both':x?'onlyPT':y?'onlyEN':'neither']++
    }
    gaps.push({model,...counts,ptMinusEnPP:100*(counts.onlyPT-counts.onlyEN)/pt.length})
  }
  return {spec:run.spec,kind:run.kind,results,gaps,overall:stats(rows),human:manual??null}
}
function markdown(s) {
  const title=s.kind==='baseline'?'Lexical retrieval controls (no LLM calls)':'Model evaluation'
  const lines=['# '+title,'','Protocol hash `'+s.spec+'`','',
    'Each row covers the same 32 questions in one language. A full match requires both the selected proposition and its exact supporting sentence. Every requested item stays in the denominator.','',
    '| System | Language | N | Right option | Literal quote | Supported | Misused | Absent | Unmapped | Abstained | Invalid |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
  for(const r of s.results) lines.push('| '+[r.model,r.locale,r.n,r.correct,r.literal,r.supported,r.misused,r.not_found,r.uncertain,r.abstained,r.invalid].join(' | ')+' |')
  lines.push('','## Paired support by question','','| System | Both | PT only | EN only | Neither | PT minus EN (pp) |','|---|---:|---:|---:|---:|---:|')
  for (const g of s.gaps) lines.push('| '+[g.model,g.both,g.onlyPT,g.onlyEN,g.neither,g.ptMinusEnPP.toFixed(2)].join(' | ')+' |')
  lines.push('','Eight paired documents. Descriptive results only. The provisional answer key was generated with AI assistance. No inference about language ability or open-ended generation follows from these counts.','',
    '## Independent review','')
  const h=s.human
  if(!h) lines.push('Pending. The automatic labels have not been verified by a human.')
  else {
    lines.push('Reviewed '+h.reviewed+'. Reviewer uncertain '+h.uncertain+'. Automatic abstentions among the remaining items '+h.abstentions+'.',
      'Disagreements on jointly decidable cases: '+h.errors+'/'+h.certain+(h.certain?' ('+(100*h.errors/h.certain).toFixed(1)+'%)':' (rate unavailable)')+'.',
      '', '| Automatic / reviewer | Count |','|---|---:|')
    for(const [k,v] of Object.entries(h.confusion))lines.push('| '+k+' | '+v+' |')
    lines.push('', '| Model / language | Reviewed | Decidable | Disagreements |','|---|---:|---:|---:|')
    for(const [k,v] of Object.entries(h.groups))lines.push('| '+[k,v.n,v.certain,v.errors].join(' | ')+' |')
    lines.push('', 'Disagreement IDs: '+(h.disagreements.join(', ')||'none')+'.')
  }
  return lines.join('\n')+'\n'
}
function secondary(run,dir){
  const copy=structuredClone(run)
  const rules={}
  for(const record of copy.records){
    const answers=JSON.parse(record.raw)
    for (const a of answers){
      const result=extract(a.quote)
      rules[result.rule]=(rules[result.rule]||0)+1
      a.quote=result.quote
    }
    record.raw=JSON.stringify(answers)
  }
  const rows=evaluate(copy)
  const summary=summarize(rows,copy,null)
  summary.extraction=rules
  save(join(dir,'sensitivity.json'),summary)
  save(join(dir,'sensitivity.md'),'# Post hoc extraction check\n\nThis diagnostic was added after viewing the smaller model. It reads no reference answers when choosing a span. It takes a single delimited quote when unique, otherwise the first sentence in unquoted text, and recognises case and final punctuation variants of the abstention marker. Multiple delimited quotes stay intact. This can drop qualifications. It is separate from the predeclared whole-output score and its human review.\n\n'+markdown(summary).replace('# Model evaluation','## Model evaluation'))
}
function report(run,dir,auditFile){
  const rows=evaluate(run), selection=sample(rows,run.kind)
  const runId=run.kind+'-'+hash([run, selection.map(r=>r.id)]).slice(0,20)
  const manual=auditFile?compare(selection,runId,json(auditFile)):null
  const summary=summarize(rows,run,manual)
  const prefix=manual?'reviewed-':''
  save(join(dir,prefix+'summary.json'),summary)
  save(join(dir,prefix+'REPORT.md'),markdown(summary))
  if(!manual){
    if (run.kind==='open') secondary(run,dir)
    save(join(dir,'claims.jsonl'),rows.map(({source,...row})=>JSON.stringify(row)).join('\n')+'\n')
    if(selection.length)save(join(dir,'audit.html'),auditHtml(selection,runId))
  }
  console.log(markdown(summary))
  console.log('Review sample: '+selection.length+' / '+rows.length+' — '+runId)
}
async function live(dir){
  const {GEMINI_API_KEY,ANTHROPIC_API_KEY,GEMINI_MODEL,CLAUDE_MODEL}=process.env
  if(!(GEMINI_API_KEY && ANTHROPIC_API_KEY && GEMINI_MODEL && CLAUDE_MODEL))
    throw Error('Live comparison needs both provider keys and explicit GEMINI_MODEL and CLAUDE_MODEL. No requests sent.')
  const run=makeRun('api',[GEMINI_MODEL,CLAUDE_MODEL])
  if(existsSync(dir)) throw Error('Use a new output folder to avoid overwriting a run.')
  const {GoogleGenAI}=await import('@google/genai')
  const {default: Anthropic}=await import('@anthropic-ai/sdk')
  const google=new GoogleGenAI({apiKey:GEMINI_API_KEY,httpOptions:{timeout:90000,retryOptions:{attempts:1}}})
  const anthropic=new Anthropic({apiKey:ANTHROPIC_API_KEY,timeout:90000,maxRetries:0})
  mkdirSync(dir,{recursive:true})
  for(const [i,doc] of blind.entries()){
    // Counterbalance provider order. No response repair or filtering.
    for(const model of i%2?[...run.models].reverse():run.models) {
      const text=prompt(doc),startedAt=new Date().toISOString(),start=performance.now()
      const googleCall=model===GEMINI_MODEL
      const record={model,id:doc.id,locale:doc.locale,promptHash:hash(text),startedAt,
        provider:googleCall?'google':'anthropic',maxOutputTokens:1200}
      try {
        if(googleCall){
          const r=await google.models.generateContent({model,contents:text,
            config:{responseMimeType:'application/json',maxOutputTokens:1200}})
          record.raw=r.text??''
          record.servedModel=r.modelVersion??model
          record.stop=r.candidates?.[0]?.finishReason
          record.usage=r.usageMetadata
        }else{
          const r=await anthropic.messages.create({model,max_tokens:1200,messages:[{role:'user',content:text}]})
          record.raw=r.content.filter(x=>x.type==='text').map(x=>x.text).join('')
          record.servedModel=r.model
          record.stop=r.stop_reason
          record.usage=r.usage
        }
      }catch(e){
        throw Error('Provider request failed at '+doc.id+' ('+record.provider+', '+(Number(e.status)||'network')+'). Partial data only. No scores generated.')
      }
      record.ms=Math.round(performance.now()-start)
      run.records.push(record)
      save(join(dir,'partial.json'),run)
    }
  }
  renameSync(join(dir,'partial.json'),join(dir,'raw.json'))
  return run
}
async function main(){
  if(command==='baseline'){
    const dir=join(here,'controls')
    mkdirSync(dir,{recursive:true})
    const run=localRun()
    save(join(dir,'raw.json'),run)
    report(run,dir)
  } else if(command==='live'&&arg){
    const dir=resolve(arg)
    report(await live(dir),dir)
  } else if(command==='replay'&&arg){
    const dir=resolve(arg)
    report(json(join(dir,'raw.json')),dir,review)
  } else if(command==='prompts'&&arg){
    // Export no keys, gold labels, example answers or private app inputs.
    save(resolve(arg),{spec,items:blind.map(d=>({id:d.id,locale:d.locale,prompt:prompt(d),promptHash:hash(prompt(d))}))})
  } else throw Error('Use baseline, live <new-dir>, replay <dir> [review.json] or prompts <out.json>')
}
if(process.argv[1] && fileURLToPath(import.meta.url)===resolve(process.argv[1]))
  main().catch(err=>{console.error(err.message);process.exitCode=1})
