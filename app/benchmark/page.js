import Evidence from './evidence';
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";

function loadBenchmarkResults() {
  const filePath = path.join(process.cwd(), "benchmarks", "results.json");
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

export default function BenchmarkPage() {
  const results = loadBenchmarkResults();
  const providers = Object.entries(results?.summaryByProvider || {});

  return (
    <div className="pagina">
      <header className="cabecalho">
        <h1>A citação sustenta a afirmação?</h1>
        <p>
          Um teste em português e inglês sobre a diferença entre copiar uma frase e interpretar o que ela diz.
        </p>
        <div className="acoes-topo">
          <Link href="/" className="botao-exemplo">
            ← Voltar ao painel
          </Link>
        </div>
      </header>

      <Evidence />
      <details>
      <summary style={{cursor: "pointer", marginBottom: 16}}>Teste separado do formato do painel com Gemini e Claude</summary>
      <section className="painel-entrada">
        <h2>Estrutura e presença de citações</h2>
        <p>
          O script em <code>benchmarks/run-benchmark.mjs</code> executa o mesmo conjunto de textos bilíngues (
          <code>benchmarks/dataset.json</code>, incluindo artigo científico, memorando de valuation em inglês, opinião e nota técnica)
          nos modelos configurados (<code>gemini-3.6-flash</code> e <code>claude-sonnet-5</code>) e submete cada saída ao{" "}
          <code>validatePanelResponse</code>.
        </p>
        <ul>
          <li><strong>Schema Pass Rate</strong>: cobertura exata das 4 personas, notas inteiras 0–10 e JSON válido.</li>
          <li><strong>Quote Grounding</strong>: percentual de citações entre aspas realmente presentes no texto-fonte.</li>
          <li><strong>Dash Compliance</strong>: conformidade com a proibição de travessões (— / –).</li>
          <li><strong>Latency (p50 / p95) &amp; Est. Cost / 1k</strong>: em modo live, telemetria de tempo e tokens multiplicada pela tabela de referência em <code>lib/metrics.js</code>.</li>
        </ul>
      </section>

      {!results && (
        <div className="aviso">
          Nenhum arquivo <code>benchmarks/results.json</code> encontrado. Execute <code>node benchmarks/run-benchmark.mjs --mode dry-run</code> ou <code>--mode live</code>.
        </div>
      )}

      {results && results.mode === "live" && providers.length > 0 && (
        <section className="painel-entrada">
          <h2>Resultados Live ({results.generatedAt})</h2>
          <div className="tabela-scroll">
            <table className="tabela-benchmark">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Model</th>
                  <th>Schema Pass</th>
                  <th>Quality Score</th>
                  <th>Quote Grounding</th>
                  <th>Latency p50 / p95</th>
                  <th>Est. Cost / 1k</th>
                </tr>
              </thead>
              <tbody>
                {providers.map(([name, s]) => (
                  <tr key={name}>
                    <td><strong>{name}</strong></td>
                    <td><code>{s.model}</code></td>
                    <td>{(s.schemaPassRate * 100).toFixed(0)}%</td>
                    <td>{s.avgQualityScore}/100</td>
                    <td>{(s.avgQuoteGroundingRate * 100).toFixed(0)}%</td>
                    <td>{s.latencyP50Ms} ms / {s.latencyP95Ms} ms</td>
                    <td>${s.costPer1kAnalysesUsd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {results && results.mode !== "live" && (
        <section className="painel-entrada">
          <h2>Verificação local (Modo <code>{results.mode}</code>)</h2>
          <div className="aviso">
            Execução em modo <strong>dry-run</strong> (sem chamadas às APIs). Para gerar medições reais de latência e custo de API, execute{" "}
            <code>node benchmarks/run-benchmark.mjs --mode live</code> com <code>GEMINI_API_KEY</code> e <code>ANTHROPIC_API_KEY</code> definidos.
          </div>
          <div className="tabela-scroll">
            <table className="tabela-benchmark">
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>Locale</th>
                  <th>Prompt Chars</th>
                  <th>Fixture Validation</th>
                </tr>
              </thead>
              <tbody>
                {(results.dryRunChecks || []).map((c) => (
                  <tr key={c.caseId}>
                    <td><code>{c.caseId}</code></td>
                    <td>{c.locale.toUpperCase()}</td>
                    <td>{c.promptChars}</td>
                    <td>
                      {c.fixtureValidation?.valid === true
                        ? `PASS (${c.fixtureValidation.score}/100, grounding ${(c.fixtureValidation.metrics.quoteGroundingRate * 100).toFixed(0)}%)`
                        : "Prompt & schema prontos (aguardando execução --mode live)"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      </details>
    </div>
  );
}