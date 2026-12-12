// Validador estrutural e de qualidade semântica para respostas do painel.

const FORBIDDEN_DASH_RE = /[—–]/;
const QUOTE_SEGMENT_RE = /["“]([^"”]{6,220})["”]/g;

function normalizeForMatch(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”"']/g, "")
    .replace(/[^a-zA-Z0-9%$.,/+-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function extractQuotedSegments(text) {
  const matches = [];
  const raw = String(text || "");
  let match;
  QUOTE_SEGMENT_RE.lastIndex = 0;
  while ((match = QUOTE_SEGMENT_RE.exec(raw)) !== null) {
    const segment = match[1].trim();
    if (segment.length >= 6) {
      matches.push(segment);
    }
  }
  return matches;
}

export function isQuoteGrounded(quote, sourceText) {
  const normQuote = normalizeForMatch(quote);
  const normSource = normalizeForMatch(sourceText);
  if (!normQuote || !normSource) return false;
  if (normSource.includes(normQuote)) return true;

  // Fallback por janela de palavras para tolerar pequenas variações de pontuação.
  const words = normQuote.split(" ").filter((w) => w.length >= 3);
  if (words.length < 3) return false;
  let hits = 0;
  for (const w of words) {
    if (normSource.includes(w)) hits += 1;
  }
  return hits / words.length >= 0.85;
}

export function validatePanelResponse(dados, expectedPersonas, sourceText = "") {
  const structuralErrors = [];
  const qualityWarnings = [];

  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    structuralErrors.push("Resposta raiz não é um objeto JSON.");
    return {
      valid: false,
      structuralErrors,
      qualityWarnings,
      score: 0,
      metrics: {
        personaCoverage: 0,
        quoteGroundingRate: 0,
        dashCompliance: false,
        avgReactionLength: 0,
        scoreSpread: 0,
      },
    };
  }

  const veredito = typeof dados.veredito === "string" ? dados.veredito.trim() : "";
  if (veredito.length < 15 || veredito.length > 700) {
    structuralErrors.push("Campo 'veredito' ausente ou fora do tamanho esperado (15-700 chars).");
  }
  if (FORBIDDEN_DASH_RE.test(veredito)) {
    qualityWarnings.push("Veredito contém travessão proibido (— ou –).");
  }

  if (!Array.isArray(dados.personas)) {
    structuralErrors.push("Campo 'personas' não é uma lista.");
    return {
      valid: false,
      structuralErrors,
      qualityWarnings,
      score: 0,
      metrics: {
        personaCoverage: 0,
        quoteGroundingRate: 0,
        dashCompliance: false,
        avgReactionLength: 0,
        scoreSpread: 0,
      },
    };
  }

  const expectedIds = expectedPersonas.map((p) => p.id);
  const expectedSet = new Set(expectedIds);
  const seenIds = new Set();

  let dashViolations = FORBIDDEN_DASH_RE.test(veredito) ? 1 : 0;
  let totalQuotes = 0;
  let groundedQuotes = 0;
  let totalReactionLen = 0;
  const notas = [];

  for (const entry of dados.personas) {
    if (!entry || typeof entry !== "object") {
      structuralErrors.push("Entrada inválida em 'personas'.");
      continue;
    }

    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!expectedSet.has(id)) {
      structuralErrors.push(`Persona inesperada ou desconhecida: '${id || "vazio"}'.`);
      continue;
    }
    if (seenIds.has(id)) {
      structuralErrors.push(`Persona duplicada: '${id}'.`);
      continue;
    }
    seenIds.add(id);

    if (!Number.isInteger(entry.nota) || entry.nota < 0 || entry.nota > 10) {
      structuralErrors.push(`Nota inválida para '${id}': deve ser inteiro entre 0 e 10.`);
    } else {
      notas.push(entry.nota);
    }

    const reacao = typeof entry.reacao === "string" ? entry.reacao.trim() : "";
    if (reacao.length < 25) {
      structuralErrors.push(`Reação muito curta ou ausente para '${id}'.`);
    }
    totalReactionLen += reacao.length;
    if (FORBIDDEN_DASH_RE.test(reacao)) {
      dashViolations += 1;
      qualityWarnings.push(`Reação de '${id}' contém travessão proibido.`);
    }

    if (!Array.isArray(entry.oQueMePerdeu) || entry.oQueMePerdeu.length === 0 || entry.oQueMePerdeu.length > 5) {
      structuralErrors.push(`'oQueMePerdeu' de '${id}' deve ter entre 1 e 5 itens.`);
    } else {
      for (const item of entry.oQueMePerdeu) {
        if (typeof item !== "string" || item.trim().length < 10) {
          structuralErrors.push(`Item inválido em 'oQueMePerdeu' de '${id}'.`);
          continue;
        }
        if (FORBIDDEN_DASH_RE.test(item)) {
          dashViolations += 1;
          qualityWarnings.push(`Ponto de '${id}' contém travessão proibido.`);
        }
        const quotes = extractQuotedSegments(item);
        for (const q of quotes) {
          totalQuotes += 1;
          if (isQuoteGrounded(q, sourceText)) {
            groundedQuotes += 1;
          } else {
            qualityWarnings.push(`Citação de '${id}' não localizada no texto-fonte: "${q.slice(0, 60)}"`);
          }
        }
      }
    }

    const sugestao = typeof entry.sugestao === "string" ? entry.sugestao.trim() : "";
    if (sugestao.length < 15) {
      structuralErrors.push(`Sugestão muito curta ou ausente para '${id}'.`);
    }
    if (FORBIDDEN_DASH_RE.test(sugestao)) {
      dashViolations += 1;
      qualityWarnings.push(`Sugestão de '${id}' contém travessão proibido.`);
    }
  }

  for (const reqId of expectedIds) {
    if (!seenIds.has(reqId)) {
      structuralErrors.push(`Persona obrigatória ausente: '${reqId}'.`);
    }
  }

  if (sourceText.trim().length > 40 && totalQuotes === 0) {
    qualityWarnings.push("Nenhuma citação literal entre aspas foi incluída em 'oQueMePerdeu'.");
  }

  const personaCoverage = expectedIds.length > 0 ? seenIds.size / expectedIds.length : 0;
  const quoteGroundingRate = totalQuotes > 0 ? groundedQuotes / totalQuotes : sourceText.trim().length > 40 ? 0 : 1;
  const dashCompliance = dashViolations === 0;
  const avgReactionLength = seenIds.size > 0 ? Math.round(totalReactionLen / seenIds.size) : 0;
  const scoreSpread = notas.length > 1 ? Math.max(...notas) - Math.min(...notas) : 0;

  let qualityScore = 100;
  qualityScore -= structuralErrors.length * 25;
  qualityScore -= dashViolations * 5;
  if (sourceText.trim().length > 40) {
    if (totalQuotes === 0) {
      qualityScore -= 15;
    } else {
      qualityScore -= Math.round((1 - quoteGroundingRate) * 25);
    }
  }
  qualityScore = Math.max(0, Math.min(100, qualityScore));

  return {
    valid: structuralErrors.length === 0,
    structuralErrors,
    qualityWarnings,
    score: qualityScore,
    metrics: {
      personaCoverage: Number(personaCoverage.toFixed(2)),
      quoteGroundingRate: Number(quoteGroundingRate.toFixed(2)),
      dashCompliance,
      avgReactionLength,
      scoreSpread,
      quotedCount: totalQuotes,
      groundedCount: groundedQuotes,
    },
  };
}
