import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {blind,hash,makeRun,evaluate,cpuSpec} from './protocol.mjs'
import {tasks,models,cpuVersion} from './cpu-prompts.mjs'
const [cmd,dir] = process.argv.slice(2)
if(!dir) throw Error('Specify an output directory')
if(cmd==='prepare'){
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,'prompts.json'),JSON.stringify({
    version:cpuVersion,spec:cpuSpec,models,documents:blind.map(d=>({
      id:d.id,locale:d.locale,tasks:tasks(d),promptHash:hash(tasks(d))
    }))
  },null,2)+'\n')
} else if(cmd==='combine'){
  const run=makeRun('open',models)
  for(const [i,model] of models.entries()) {
    const part=JSON.parse(readFileSync(join(dir,'model-'+i+'.json'),'utf8'))
    if(part.model!==model || part.spec!==cpuSpec || !/^[a-f0-9]{40}$/.test(part.revision))
      throw Error('Mismatched model, missing revision or protocol drift')
    for(const record of part.records){
      if(record.model!==model || record.outputs.length!==4) throw Error('Invalid batch')
      const answers=record.outputs.map(({id,abc,text})=>{
        if(abc.length!==3 || !abc.every(Number.isFinite) || typeof text!=='string')
          throw Error('Missing logits or model text')
        return {id,choice:'ABC'[abc.indexOf(Math.max(...abc))],quote:text.trim()}
      })
      run.records.push({...record,revision:part.revision,environment:part.environment,raw:JSON.stringify(answers)})
    }
  }
  evaluate(run)
  writeFileSync(join(dir,'raw.json'),JSON.stringify(run,null,2)+'\n',{flag:'wx'})
} else throw Error('Use prepare or combine')
