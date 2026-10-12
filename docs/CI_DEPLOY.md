# CI, deploy e rollback — Imovue

Etapa 0 · PR 1 (`ci/frontend-baseline`). Fonte normativa de produto: `docs/PROPOSTA_REFATORACAO_IMOVUE.md`.

## Checks obrigatórios

O workflow `.github/workflows/frontend-ci.yml` executa em PRs/push que tocam
`frontend/**` ou `tools/**`:

| Check | Comando | O que garante |
|---|---|---|
| Testes | `npm test` (em `frontend/`) | Descoberta automática de **todas** as suítes `tests/*.test.mjs` via `node --test`. Nenhuma suíte nova precisa ser registrada manualmente — mas qualquer alteração na descoberta precisa provar que um teste novo é executado. |
| Tipos | `npm run typecheck` | `vue-tsc --noEmit` sobre `src/**/*.ts` e `src/**/*.vue`. |
| Build | `npm run build` | Vite + prerender + sitemap. |
| SEO | `npm run seo:check` | Metatags, canonical, robots e conteúdo das páginas pré-renderizadas. |
| Pipeline de dados | `python -m unittest discover -s tools/tests` | Regras de conversão/validação com fixtures locais, **sem** depender de download real da Caixa. |
| Dataset | `python tools/validate_data.py` | Schema, unicidade de IDs, consistência com o manifesto e guardas de volume. |

Requerer esses checks em PRs de código (branch protection no `main`).
O build do Cloudflare Pages **não** substitui testes/tipos/SEO: um build Vite
bem-sucedido não executa essas validações.

## Limites e orçamentos (baseline 11/10/2026)

- **Arquivos publicados:** baseline de **19.117 arquivos** no `dist`
  (auditoria de 11/10/2026; 19.118 após a Etapa 0 com `resumo-brasil.json`;
  19.130 após a Etapa 1 com as 3 páginas de ferramentas e seus bundles;
  19.134 após a Etapa 2 com a página de viabilidade;
  19.131 após a Etapa 3 (2 artigos migrados, sem rotas novas)).
  O limite documentado do plano Free do Cloudflare Pages é **20.000 arquivos**
  ([limites oficiais](https://developers.cloudflare.com/pages/platform/limits/)).
  Confirmar o plano real antes de ampliar prerender, histórico público ou
  relatórios. Não criar páginas/arquivos por combinação de filtros; filtros
  são estado da aplicação, não rotas.
- **Bundle:** há aviso de chunk grande na página de planilha (`exceljs`).
  Não introduzir bibliotecas grandes (mapas pagos, PDF, IA) sem medir o
  impacto no bundle e no tempo de interação.
- **Mapa:** medir tempo de interação, criação/atualização de marcadores e
  memória numa UF pequena e na de maior volume antes de publicar mudanças
  na exploração. Não carregar todas as UFs na entrada.

## Deploy

- **Hosting:** Cloudflare Pages — root `frontend`, build `npm run build`, output `dist`.
- **Deploy de código:** push no `main` (conforme configuração do Pages).
- **Dados:** `update-data.yml` (semanal) + `geocode.yml` (diário, 1 job por UF).
  Publicação de dados pelo bot consome somente resultados **previamente validados**:
  coleta incompleta ou inválida preserva o último dataset aceito e publica
  estado operacional de atraso/erro.
- **Social:** `facebook-daily.yml` (diária).

## Rollback

O mecanismo real de retorno ao deploy anterior **ainda não foi exercitado**
nesta etapa — confirmar e documentar durante a Etapa 0 (pendência da auditoria).

Procedimento previsto, por tipo de entrega:

- **Código/ferramentas:** liberar primeiro em preview (deploy preview do PR).
  Em problema, reverter o PR no `main` (revert commit) e republicar; para
  incidentes em produção, usar **Deployments → Rollback** no painel do
  Cloudflare Pages para o deployment anterior estável. Correções de fontes,
  desconhecidos e explicação do Score não dependem das calculadoras para
  permanecer válidas.
- **Dados:** o `csv_to_json.py` publica em staging e só promove após validação;
  dataset rejeitado nunca substitui o vigente. Reversão = republicar o último
  dataset aceito (manifest + JSONs + metadados juntos, nunca parciais).
- **Conteúdo:** preservar manifestos/rotas anteriores durante a migração;
  conferir canonical, redirects e sitemap no preview antes da promoção.
- **Exploração:** publicar o redesign em preview e por incrementos; manter
  rotas públicas e o contrato de filtros para que o retorno ao layout anterior
  não descarte pesquisas. Falha de mapa mantém acesso à lista e ao detalhe.

Antes de cada promoção: conferir preview, checks verdes e — para dados —
idade real da coleta aceita (não apenas a frequência agendada).
