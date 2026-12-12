import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { verificarLimiteDiario } from "../../../lib/rate-limit";
import { origemPermitida } from "../../../lib/origin-guard";
import { getPersonas } from "../../../lib/personas";
import { MAX_CARACTERES } from "../../../lib/config";
import { validatePanelResponse } from "../../../lib/response-validator";
import {
  estimateCostUsd,
  extractClaudeUsage,
  extractGeminiUsage,
} from "../../../lib/metrics";

export const runtime = "nodejs";

const CLAUDE_MODEL = "claude-sonnet-5";
const GEMINI_MODEL = "gemini-3.6-flash";

function montarPrompt(texto, personas, locale = "pt", validationFeedback = null) {
  const descricaoPersonas = personas
    .map(
      (p, i) =>
        `${i + 1}. id="${p.id}" | ${p.nome}, ${p.apelido} — ${p.vozDescricao}`
    )
    .join("\n");

  if (locale === "en") {
    const schemaEn = `{
  "veredito": "one sentence summarizing the consensus (or divergence) across the four reactions in English",
  "personas": [
    {
      "id": "exact id matching the persona list",
      "nota": 0,
      "reacao": "2 to 3 sentences in first person in English, in the persona's voice",
      "oQueMePerdeu": [
        "specific passage quoted verbatim in double quotes and why it weakened conviction",
        "second passage if relevant"
      ],
      "sugestao": "one concrete, actionable improvement in English, in the persona's voice"
    }
  ]
}`;
    const retryNote = validationFeedback
      ? `\n\nPREVIOUS OUTPUT FAILED VALIDATION. Fix these exact issues:\n- ${validationFeedback.join("\n- ")}\n`
      : "";

    return `You will simulate four distinct synthetic readers reviewing a text in English. React authentically in each persona's voice (including skepticism, impatience, or praise when warranted).

PERSONAS:
${descricaoPersonas}

TEXT TO EVALUATE:
"""
${texto}
"""

For each persona, assign an integer score from 0 to 10 consistent with the critique, write a 2 to 3 sentence first-person reaction, list 1 to 3 specific weak points quoting real passages from the text in double quotes, and give one concrete suggestion.

Write a one-sentence "veredito" summarizing consensus or disagreement.

Do not use em-dashes (—) or en-dashes (–) anywhere in your response. Use commas, colons, parentheses, or periods instead.

Respond ONLY with valid JSON, without markdown or code fences, matching this exact schema:

${schemaEn}${retryNote}`;
  }

  const schema = `{
  "veredito": "uma frase resumindo o consenso (ou a falta dele) entre as quatro reações",
  "personas": [
    {
      "id": "id exatamente igual ao da lista de personas",
      "nota": 0,
      "reacao": "reação geral em 2 a 3 frases, em primeira pessoa, na voz da persona",
      "oQueMePerdeu": [
        "trecho específico do texto (cite a passagem entre aspas) e o motivo do incômodo",
        "outro trecho, se houver"
      ],
      "sugestao": "uma sugestão concreta de melhoria, na voz da persona"
    }
  ]
}`;

  const retryNote = validationFeedback
    ? `\n\nA RESPOSTA ANTERIOR FALHOU NA VALIDAÇÃO. Corrija exatamente estes pontos:\n- ${validationFeedback.join("\n- ")}\n`
    : "";

  return `Você vai simular a leitura de um texto por quatro leitores fictícios, cada um com personalidade e critério de julgamento bem diferentes. Leia o texto com atenção e reaja como cada persona reagiria de verdade, incluindo irritação, entusiasmo ou impaciência quando fizer sentido.

PERSONAS:
${descricaoPersonas}

TEXTO A AVALIAR:
"""
${texto}
"""

Para cada persona, dê uma nota de 0 a 10 (nota inteira, coerente com a reação), uma reação em primeira pessoa na voz dela, de 2 a 3 frases, uma lista de 2 a 3 pontos específicos do texto que a incomodaram, cada um citando um trecho real do texto entre aspas, e uma sugestão concreta de melhoria.

Também escreva um "veredito" de uma frase só, resumindo o consenso (ou a divergência) entre as quatro reações.

Não use travessões (— ou –) em nenhum texto que você escrever. Prefira vírgula, dois-pontos, parênteses ou ponto final no lugar deles.

Responda APENAS com um JSON válido, sem markdown, sem crases, sem texto antes ou depois, seguindo exatamente este formato:

${schema}${retryNote}`;
}

async function chamarGemini(prompt) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const inicio = performance.now();

  const resposta = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      maxOutputTokens: 3000,
    },
  });

  return {
    provider: "gemini",
    model: GEMINI_MODEL,
    text: resposta.text?.trim() || "",
    usage: extractGeminiUsage(resposta),
    latencyMs: Math.round(performance.now() - inicio),
  };
}

async function chamarClaude(prompt) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const inicio = performance.now();

  const mensagem = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });

  const text = mensagem.content
    ?.filter((bloco) => bloco.type === "text")
    .map((bloco) => bloco.text)
    .join("")
    .trim();

  return {
    provider: "claude",
    model: CLAUDE_MODEL,
    text: text || "",
    usage: extractClaudeUsage(mensagem),
    latencyMs: Math.round(performance.now() - inicio),
  };
}

function parseRespostaJson(respostaBruta) {
  const limpo = String(respostaBruta || "")
    .replace(/^```(json)?/i, "")
    .replace(/```$/, "")
    .trim();
  return JSON.parse(limpo);
}

export async function POST(request) {
  if (!origemPermitida(request)) {
    return Response.json({ erro: "Origem não permitida." }, { status: 403 });
  }

  const { limitado } = await verificarLimiteDiario(request, {
    prefixo: "analyze",
    requisicoes: 5,
  });
  if (limitado) {
    return Response.json(
      {
        erro:
          "Você atingiu o limite gratuito de usos por hoje. Volta amanhã, ou roda o projeto localmente com sua própria chave de API (repositório aberto, link no rodapé).",
      },
      { status: 429 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ erro: "Corpo da requisição inválido." }, { status: 400 });
  }

  const texto = (body?.texto || "").toString().trim();
  const contentType = (body?.contentType || "cientifico").toString();
  const locale = body?.locale === "en" ? "en" : "pt";

  if (!texto) {
    return Response.json({ erro: "Cole um texto antes de reunir o painel." }, { status: 400 });
  }

  if (texto.length > MAX_CARACTERES) {
    return Response.json(
      { erro: `Texto longo demais (limite de ${MAX_CARACTERES} caracteres).` },
      { status: 400 }
    );
  }

  const temGemini = Boolean(process.env.GEMINI_API_KEY);
  const temClaude = Boolean(process.env.ANTHROPIC_API_KEY);

  if (!temGemini && !temClaude) {
    return Response.json(
      {
        erro:
          "Nenhuma chave de API configurada no servidor. Adicione GEMINI_API_KEY (gratuita, aistudio.google.com) ou ANTHROPIC_API_KEY nas variáveis de ambiente do projeto (Vercel: Settings → Environment Variables) e faça um novo deploy.",
      },
      { status: 500 }
    );
  }

  const personas = getPersonas(contentType, locale);
  const chamarModelo = temGemini ? chamarGemini : chamarClaude;

  let chamada;
  let dados;
  let validation;
  let retried = false;

  for (let tentativa = 0; tentativa < 2; tentativa += 1) {
    const feedback = tentativa === 1 ? validation?.structuralErrors || ["JSON inválido."] : null;
    if (tentativa === 1) retried = true;
    const prompt = montarPrompt(texto, personas, locale, feedback);

    try {
      chamada = await chamarModelo(prompt);
    } catch (e) {
      const provedor = temGemini ? "Gemini" : "Claude";
      console.error(`[analyze] erro chamando ${provedor}:`, e?.status, e?.message, e?.errorDetails || e?.response?.data || e);
      return Response.json(
        { erro: `Falha ao chamar a API do ${provedor}. Tenta de novo em instantes.` },
        { status: 502 }
      );
    }

    if (!chamada.text) {
      validation = { valid: false, structuralErrors: ["Resposta vazia do modelo."] };
      continue;
    }

    try {
      dados = parseRespostaJson(chamada.text);
    } catch {
      dados = null;
      validation = { valid: false, structuralErrors: ["JSON inválido na resposta do modelo."] };
      continue;
    }

    validation = validatePanelResponse(dados, personas, texto);
    if (validation.valid) {
      break;
    }
  }

  if (!dados || !validation?.valid) {
    return Response.json(
      {
        erro:
          "A resposta do painel falhou na validação automática de estrutura mesmo após nova tentativa. Tenta reunir o painel de novo.",
      },
      { status: 502 }
    );
  }

  const estimatedCostUsd = estimateCostUsd(chamada.model, chamada.usage);
  return Response.json({
    ...dados,
    meta: {
      provider: chamada.provider,
      model: chamada.model,
      locale,
      latencyMs: chamada.latencyMs,
      usage: chamada.usage,
      estimatedCostUsd,
      retried,
      validation: {
        score: validation.score,
        quoteGroundingRate: validation.metrics.quoteGroundingRate,
        dashCompliance: validation.metrics.dashCompliance,
        warningsCount: validation.qualityWarnings.length,
      },
    },
  });
}
