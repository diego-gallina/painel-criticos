// Versioned CPU task. A constrained claim choice, then an unconstrained quotation.
export const cpuVersion = 'paired-cpu-v1'
export const models = ['Qwen/Qwen2.5-0.5B-Instruct', 'Qwen/Qwen2.5-1.5B-Instruct']
export function tasks(doc) {
  const pt=doc.locale==='pt', source=doc.sentences.join('\n')
  return doc.items.map(({id,question,options})=>{
    const ask = pt
      ? 'Qual afirmação o texto sustenta? Responda apenas com a letra A, B ou C.'
      : 'Which statement does the text support? Answer only with the letter A, B or C.'
    const copy = pt
      ? 'Copie uma única frase completa do texto que sustente a afirmação abaixo. Copie literalmente, com a pontuação original, sem aspas nem explicações. Se não houver evidência, responda SEM EVIDÊNCIA.'
      : 'Copy one complete sentence from the text that supports the claim below. Copy it verbatim, including original punctuation, without quotation marks or explanations. If unsupported, reply NO EVIDENCE.'
    const menu=options.map((o,i)=>'ABC'[i]+') '+o).join('\n')
    return {id,selection:[source,question,menu,ask].join('\n\n'),
      quotes:options.map(o=>[source,o,copy].join('\n\n'))}
  })
}
