// Secondary sensitivity check. Never consult the reference text or option key.
// Isolate one explicitly delimited quote when unique, else use the first sentence.
// The strict scoring path retains the entire completion.
export function extract(raw) {
  const original=raw.trim()
  const spans=[...original.matchAll(/"([^"\n]+)"|“([^”\n]+)”/gu)]
  let quote=original, rule='unchanged'
  if(spans.length===1){
    quote=(spans[0][1]||spans[0][2]).trim()
    rule='delimited'
  } else if(spans.length===0) {
    const sentence=original.match(/^.*?[.!?](?=\s|$)/su)?.[0]
    if(sentence && sentence!==original){quote=sentence;rule='first-sentence'}
  }
  if (/^(?:sem evid[eê]ncia|no evidence)[.!]?$/iu.test(quote)){
    quote=/^sem /i.test(quote)?'SEM EVIDÊNCIA':'NO EVIDENCE'
    rule='abstention'
  }
  return {quote,rule}
}
