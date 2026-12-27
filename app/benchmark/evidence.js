import controls from '../../benchmarks/claims/controls/summary.json'
import cpu from '../../benchmarks/claims/open/summary.json'
import styles from './evidence.module.css'

function name(model) {
  return model === 'tfidf' ? 'TF-IDF' : model === 'bm25' ? 'BM25' : model.split('/').pop().replace('-Instruct', '')
}

function Comparison({ report, title, description }) {
  const { overall: o } = report
  return (
    <section className={'painel-entrada ' + styles.section}>
      <h2>{title}</h2>
      <p>{description}</p>
      <dl className={styles.stats}>
        <div><dt>Citações literais</dt><dd>{o.literal}/{o.n}</dd></div>
        <div><dt>Pares sustentados</dt><dd>{o.supported}/{o.n}</dd></div>
        <div><dt>Uso indevido</dt><dd>{o.misused}/{o.n}</dd></div>
      </dl>
      <div className="tabela-scroll">
        <table className={'tabela-benchmark '+styles.table}>
          <caption>Contagem por sistema e idioma. Cada linha inclui 32 perguntas.</caption>
          <thead><tr>
            <th scope="col">Sistema</th><th scope="col">Idioma</th><th scope="col">Literais</th>
            <th scope="col">Sustentam</th><th scope="col">Uso indevido</th><th scope="col">Ausentes</th><th scope="col">Abstenções</th>
          </tr></thead>
          <tbody>{report.results.map(r=>(
            <tr key={r.model+r.locale}>
              <th scope="row">{name(r.model)}</th><td>{r.locale.toUpperCase()}</td>
              <td>{r.literal}</td><td><strong>{r.supported}</strong></td><td>{r.misused}</td><td>{r.not_found}</td><td>{r.abstained}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className={styles.note}>As citações literais incluem as que sustentam a afirmação e as usadas indevidamente. A checagem exige a resposta inteira. Aspas extras e comentários também podem resultar em “ausente”.</p>
      {report.kind==='open' && <p>Em inglês, o modelo de 1,5B acertou 27 das 32 afirmações e respondeu “NO EVIDENCE” em todos os pedidos de citação. Nessa segunda etapa, recebeu o texto e a afirmação sem a pergunta original. O resultado depende desse formato.</p>}
      <details>
        <summary>O resultado mudou com o idioma?</summary>
        {report.gaps.map(g=><p key={g.model}><b>{name(g.model)}</b> acertou o par completo nos dois idiomas em {g.both} questões, só em português em {g.onlyPT}, só em inglês em {g.onlyEN} e em nenhum dos dois em {g.neither}. A diferença PT menos EN foi de {g.ptMinusEnPP.toLocaleString('pt-BR',{maximumFractionDigits:2})} pontos percentuais.</p>)}
      </details>
    </section>
  )
}
export default function Evidence(){
  return <>
    <Comparison report={cpu} title="Dois tamanhos do Qwen2.5 Instruct"
      description="Em oito textos sintéticos bilíngues, cada modelo escolheu uma de três afirmações e tentou citar a frase que a justifica. A checagem compara a resposta com uma chave de evidências, sem usar um modelo como juiz."/>
    <section className={'painel-entrada '+styles.section}>
      <h2>Uma citação verdadeira pode sustentar uma conclusão errada?</h2>
      <blockquote>“Entre os autônomos entrevistados, 30% usavam um assistente digital toda semana.”</blockquote>
      <p>Se a afirmação atribuir os 30% a todos os entrevistados, a citação é literal, mas troca o grupo de referência. O teste registra esse caso como uso indevido. Um trecho que não aparece no texto entra na coluna de ausentes.</p>
      <p className={styles.note}>Exemplo didático do conjunto de teste. Os textos e o gabarito foram preparados com IA. A revisão humana está pendente. As comparações descrevem apenas esta amostra.</p>
    </section>
    <Comparison report={controls} title="Controles de busca por palavras"
      description="TF-IDF e BM25 sempre copiam uma frase da fonte. Aqui o desafio é escolher a frase e a afirmação corretas em conjunto."/>
  </>
}
