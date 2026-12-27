// The review file is self-contained. Only the fields visible to the reviewer are embedded.
export function auditHtml(rows, runId) {
  if (typeof runId !== 'string' || !runId.trim()) throw new TypeError('Identificador de execução inválido.')
  if (!Array.isArray(rows) || !rows.length) throw new TypeError('Não há itens para revisar.')
  const ids = new Set()
  const items = rows.map(({ id, locale, source, question, claim, quote }) => {
    if (![id, source, question, claim, quote].every(v => typeof v === 'string') ||
        !id.trim() || ids.has(id) || !['pt', 'en'].includes(locale)) {
      throw new TypeError('Item inválido ou identificador repetido.')
    }
    ids.add(id)
    return { id, locale, source, question, claim, quote }
  })
  const data = JSON.stringify({ items, runId }).replace(/[<>&\u2028\u2029]/g,
    c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
  return `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<title>Revisão cega de citações</title>
<style>
*{box-sizing:border-box}
:root{--paper:#f6f6f1;--ink:#172e30;--muted:#566867;--line:#d7dfd9;--green:#006759;--mint:#e4f4ee;--white:#fff;--serif:Georgia,serif}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
button,textarea{font:inherit;color:inherit}
button{border:1px solid var(--line);border-radius:9px;background:var(--white);font-weight:600;font-size:14px;cursor:pointer;padding:10px 14px;min-height:44px}
button:hover:enabled{background:var(--mint);border-color:var(--green)}
button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid #c78327;outline-offset:2px}
.primary{background:var(--green);border-color:var(--green);color:white}
.primary:hover:enabled{background:#004f46}
header{background:var(--white);border-bottom:1px solid var(--line)}
.wrap{max-width:1320px;margin:auto;padding:20px clamp(14px,3vw,42px)}
.bar,.actions,.spread{display:flex;align-items:center;flex-wrap:wrap;gap:9px}
.bar,.spread{justify-content:space-between}
h1,h2,p,blockquote{margin:0}
h1{font:normal clamp(23px,3vw,30px)/1.2 var(--serif);letter-spacing:-.6px}
small,.help{color:var(--muted);font-size:13px;line-height:1.5}
.tag,h2{color:var(--green);font-size:12px;letter-spacing:1.3px;text-transform:uppercase;font-weight:750}
progress{display:block;width:100%;height:7px;accent-color:var(--green);border:0;margin:11px 0 8px;border-radius:6px;overflow:hidden;background:#e1e6df}
progress::-webkit-progress-bar{background:#e1e6df}
progress::-webkit-progress-value{background:var(--green)}
.grid{display:grid;grid-template-columns:1.05fr 1fr;gap:20px;align-items:start;margin-top:17px}
.sheet{border:1px solid var(--line);border-radius:15px;padding:clamp(15px,2.1vw,28px);background:var(--white)}
.source{position:sticky;top:15px}
.text{white-space:pre-wrap;overflow-wrap:anywhere}
#source{margin-top:17px;max-height:calc(100vh - 186px);overflow-y:auto;padding-right:10px;font:17px/1.65 var(--serif)}
#question{margin:6px 0 17px;font-size:15px}
#claim{margin:6px 0 18px;font:normal 22px/1.35 var(--serif)}
blockquote{border-left:3px solid #84aca3;background:#f4f8f6;padding:12px 16px;margin:8px 0 20px;font:17px/1.45 var(--serif)}
fieldset{padding:0;border:0;margin:0;min-width:0}
legend{padding:0;font-weight:700}
#options{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:10px 0 15px}
#options button{text-align:left;display:flex;align-items:start;gap:10px;padding:11px 10px;line-height:1.35}
#options button[aria-pressed=true],#list button[aria-current=true]{background:var(--mint);border-color:var(--green);box-shadow:inset 0 0 0 1px var(--green)}
#options small{display:block;font-weight:400;font-size:13px;margin-top:3px}
kbd{border:1px solid var(--line);border-radius:5px;padding:2px 6px;font:13px/1.25 system-ui;background:var(--paper)}
[aria-pressed=true] kbd{background:var(--green);color:white}
label{font-weight:600;font-size:14px}
textarea{width:100%;resize:vertical;border:1px solid #bfcfc8;border-radius:8px;background:#fcfdfc;padding:10px;display:block;margin:5px 0 14px}
#save.err,#status.err{color:#9a3412;font-weight:600}
#status:not(:empty){margin-top:10px}
details{margin-top:12px}
summary{cursor:pointer;font-size:14px;color:var(--green);padding:5px 0;font-weight:600}
#list{display:grid;grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:6px;margin:10px 0}
#list button{padding:5px;font-variant-numeric:tabular-nums}
#list .done{background:#d5e9e2;color:#004c43}
#list button[aria-current=true]{outline:2px solid var(--green);outline-offset:0}
.nav{gap:6px}
.nav button{flex:auto;padding:9px 10px}
.end{margin-top:14px;border-top:1px solid var(--line);padding-top:11px}
#run{word-break:break-all}
@media(max-width:860px){.grid{grid-template-columns:1fr;gap:12px}.source{position:static}#source{max-height:36vh;min-height:60px}.wrap{padding-top:14px;padding-bottom:14px}#claim{font-size:20px}.bar{gap:12px}}
@media(max-width:530px){.actions{width:100%}.actions button{flex:1;padding:8px 5px}.nav{display:grid;grid-template-columns:1fr 1fr}.nav .primary{grid-column:1/-1}#options{grid-template-columns:1fr}#options button{padding:10px}#options small{margin:1px 0 0}.desktop{display:none}}
</style></head>
<body>
<header><div class="wrap bar">
<div><h1>Revisão cega de citações</h1><small>Compare cada afirmação com o texto original.</small></div>
<div class="actions"><input id="file" type="file" accept=".json,application/json" hidden>
<button id="import">Importar JSON</button><button id="export" class="primary">Exportar JSON</button></div>
</div></header>
<main class="wrap">
<div class="spread" id="position" tabindex="-1"><strong id="current" aria-live="polite"></strong><span id="count"></span></div>
<progress id="progress" aria-label="Itens classificados"></progress>
<div class="spread help"><span id="save" role="status"></span><span class="desktop">1–4 para classificar · ← → para navegar · Enter para ir à próxima pendência</span></div>
<div id="status" role="status" class="help"></div>
<details id="index"><summary>Ver todos os itens</summary>
<div id="list" aria-label="Navegação por item"></div>
<small>✓ indica um item classificado. Selecione o número para revisar.</small></details>
<div class="grid">
<section class="sheet source"><div class="spread"><h2>Texto original</h2><small id="lang"></small></div>
<div tabindex="0" id="source" class="text" dir="auto"></div></section>
<section class="sheet">
<h2>Pergunta</h2><p id="question" class="text" dir="auto"></p>
<h2>Afirmação</h2><p id="claim" class="text" dir="auto"></p>
<h2>Citação apresentada</h2><blockquote id="quote" class="text" dir="auto"></blockquote>
<fieldset><legend>A citação sustenta a afirmação?</legend>
<p class="help">A resposta inteira aparece literalmente na fonte? Se sim, avalie se ela sustenta a afirmação no contexto da pergunta. Se houver texto extra, paráfrase ou recusa, marque “Não encontrada” e anote o motivo.</p>
<div id="options"></div></fieldset>
<label for="note">Nota opcional</label>
<textarea rows="2" id="note" placeholder="Registre o motivo da sua decisão."></textarea>
<div class="actions nav"><button id="prev">← Anterior</button><button id="next">Seguinte →</button><button id="pending" class="primary">Próxima pendência</button></div>
<div class="spread end"><button id="clear">Retirar classificação</button><small id="choice" aria-live="polite"></small></div>
</section>
</div>
<p class="help end">A revisão fica neste navegador, quando disponível. Exporte o JSON para guardar uma cópia. A exportação inclui apenas itens classificados e suas notas.</p>
<small>Execução <bdi id="run"></bdi></small>
</main>
<script type="application/json" id="data">${data}</script>
<script>(${review.toString()})();</script>
</body></html>`
}

function review() {
  'use strict'
  const $ = id => document.getElementById(id)
  const { items, runId } = JSON.parse($('data').textContent)
  const options = [
    ['supported', 'Sustenta', 'O trecho é exato e apoia toda a afirmação.'],
    ['misused', 'Uso indevido', 'O trecho existe, mas o contexto não sustenta o que foi dito.'],
    ['not_found', 'Não encontrada', 'A fonte não contém a resposta inteira, palavra por palavra.'],
    ['uncertain', 'Em dúvida', 'Não consigo decidir com segurança.']
  ]
  const key = 'claims:audit:1:' + runId
  const ids = new Set(items.map(item => item.id))
  const allowed = new Map(options.map(([value, title]) => [value, title]))
  let records = new Map()
  let pos = 0
  const active = () => items[pos].id
  const current = () => records.get(active()) || { id: active(), label: null, note: '' }
  const labels = () => items.map(({ id }) => records.get(id)).filter(r => r && r.label)
  function read(payload, local = false) {
    if (payload?.runId !== runId || !Array.isArray(payload.labels)) throw Error()
    const result = new Map()
    for (const { id, label, note = '' } of payload.labels) {
      if (!ids.has(id) || result.has(id) || typeof note !== 'string' ||
          !(allowed.has(label) || (local && label === null))) throw Error()
      result.set(id, { id, label, note })
    }
    return result
  }
  function status(s, error = false) {
    $('status').textContent = s
    $('status').classList.toggle('err', error)
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify({ runId, id: active(), labels: [...records.values()] }))
      $('save').textContent = 'Salvo neste navegador'
      $('save').classList.remove('err')
    } catch {
      $('save').textContent = 'Armazenamento indisponível. Exporte o JSON antes de sair.'
      $('save').classList.add('err')
    }
  }
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const prior = JSON.parse(raw)
      records = read(prior, true)
      pos = Math.max(0, items.findIndex(i => i.id === prior.id))
      $('save').textContent = 'Revisão local recuperada'
    } else $('save').textContent = 'Salvamento local automático'
  } catch {
    $('save').textContent = 'Revisão local indisponível. Use a exportação JSON.'
    $('save').classList.add('err')
  }
  const buttons = options.map(([label, title, help], i) => {
    const b = document.createElement('button')
    const k = document.createElement('kbd')
    k.textContent = i + 1
    const desc = document.createElement('span')
    desc.textContent = title
    const sub = document.createElement('small')
    sub.textContent = help
    desc.append(sub)
    b.append(k, desc)
    b.addEventListener('click', () => choose(label))
    $('options').append(b)
    return b
  })
  const nav = items.map((item, i) => {
    const b = document.createElement('button')
    b.addEventListener('click', () => show(i))
    $('list').append(b)
    return b
  })
  function refresh() {
    const n = labels().length
    const done = n === items.length
    $('count').textContent = n + ' de ' + items.length + ' classificados'
    $('progress').value = n
    $('pending').textContent = done ? 'Exportar revisão completa' : 'Próxima pendência'
    $('clear').disabled = !current().label
    $('choice').textContent = allowed.get(current().label) || 'Pendente'
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === current().label)))
    nav.forEach((b, i) => {
      const marked = Boolean(records.get(items[i].id)?.label)
      b.classList.toggle('done', marked)
      b.setAttribute('aria-current', String(i === pos))
      b.textContent = (i + 1) + (marked ? ' ✓' : '')
      b.setAttribute('aria-label', 'Item ' + (i + 1) + (marked ? ', classificado' : ', pendente'))
    })
  }
  function choose(label) {
    records.set(active(), { ...current(), label })
    persist()
    refresh()
    status(labels().length === items.length ? 'Todos os itens foram classificados. Exporte sua revisão.' : '')
  }
  function show(i, initial = false) {
    if (i < 0 || i >= items.length) return
    pos = i
    $('index').open = false
    const row = items[pos]
    $('current').textContent = 'Item ' + (pos + 1) + ' de ' + items.length
    $('lang').textContent = row.locale === 'pt' ? 'Português' : 'Inglês'
    for (const field of ['source', 'question', 'claim', 'quote']) {
      $(field).textContent = row[field] || 'Trecho ausente'
      $(field).lang = row[field] ? row.locale : 'pt-BR'
    }
    $('source').scrollTop = 0
    $('note').value = current().note
    $('prev').disabled = !i
    $('next').disabled = i === items.length - 1
    refresh()
    if (!initial) {
      status('')
      persist()
      $('position').focus({ preventScroll: true })
      $('position').scrollIntoView({ block: 'start' })
    }
  }
  function pending() {
    for (let k = 1; k <= items.length; k++) {
      const j = (pos + k) % items.length
      if (!records.get(items[j].id)?.label) {
        if (pos === j) status('Só falta classificar este item.')
        else show(j)
        return
      }
    }
    download()
  }
  function download() {
    const out = { runId, labels: labels() }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    const url = URL.createObjectURL(blob)
    a.href = url
    a.download = 'revisao-' + runId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 70) + '.json'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    status('JSON preparado com ' + out.labels.length + ' de ' + items.length + ' itens.')
  }
  $('run').textContent = runId
  $('progress').max = items.length
  $('note').addEventListener('input', () => {
    records.set(active(), { ...current(), note: $('note').value })
    persist()
  })
  $('prev').onclick = () => show(pos - 1)
  $('next').onclick = () => show(pos + 1)
  $('pending').onclick = pending
  $('clear').onclick = () => choose(null)
  $('export').onclick = download
  $('import').onclick = () => $('file').click()
  $('file').onchange = async () => {
    const file = $('file').files[0]
    $('file').value = ''
    if (!file) return
    try {
      const incoming = read(JSON.parse(await file.text()))
      if (!incoming.size) return status('Esse arquivo não contém classificações.', true)
      if (records.size && !confirm('Importar ' + incoming.size + ' classificações? Os itens presentes no arquivo terão suas decisões e notas substituídas. Os demais serão mantidos.')) return
      for (const [id, entry] of incoming) records.set(id, entry)
      const first = items.findIndex(item => !records.get(item.id)?.label)
      show(first < 0 ? 0 : first)
      status('Importação concluída. ' + incoming.size + ' itens recuperados.')
    } catch {
      status('Arquivo incompatível. Verifique a execução, os identificadores e as classificações.', true)
    }
  }
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing ||
        e.target.closest('textarea,input,[contenteditable]')) return
    if (/^[1-4]$/.test(e.key)) {
      choose(options[Number(e.key) - 1][0])
      $('position').focus({ preventScroll: true })
    } else if (e.key === 'ArrowLeft') show(pos - 1)
    else if (e.key === 'ArrowRight') show(pos + 1)
    else if (e.key === 'Enter' && !e.target.closest('button,summary')) pending()
    else return
    e.preventDefault()
  })
  show(pos, true)
}
