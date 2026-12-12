# Painel de Leitores Sintéticos — Instruções de Agentes (`AGENTS.md`)

Este arquivo é a fonte única de verdade operacional para **Codex**, **Claude Code**, **Gemini CLI** e **Antigravity** neste repositório.

## Propósito e Stack
- **Projeto (ID Obsidian)**: `painel-criticos`
- **Stack principal**: Next.js 15 (App Router) + React 18 + Gemini / Claude SDKs

## Comandos Locais Obrigatórios (antes de push/PR)
```powershell
node --test tests/validator-and-metrics.test.mjs; node benchmarks/run-benchmark.mjs --mode dry-run; pnpm run build
```

## Guardrails de Segurança, Dados e Cota
- Nunca commitar segredos, tokens, credenciais, arquivos `.env`, extratos reais ou dados pessoais.
- Em repositórios privados, evitar pushes desnecessários ou PRs fora de `draft` que consumam cota do GitHub Actions sem validação local completa.
- Nunca fabricar resultados de testes ou métricas de API não executadas.

## Continuidade com o Obsidian (Multi-IA)
Ao iniciar ou concluir trabalho relevante neste projeto, registre a passagem no cofre `Obsidian DGO` a partir da pasta `IA`:

```powershell
python .\Ferramentas\continuidade.py ler painel-criticos
python .\Ferramentas\continuidade.py atualizar painel-criticos --revisao <REVISAO> --origem <Codex|Claude|Gemini|Antigravity> --arquivo <RESUMO_MD> --fonte "<COMMIT_OU_PR>" --proximo-passo "<PROXIMO_PASSO>"
```

Em caso de conflito de revisão, releia a ficha e a última passagem antes de reconciliar e gravar novamente.
