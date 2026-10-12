# Conteúdo editorial — fonte validada e migração

Etapa 3 · PRs 15–16. Fonte normativa: `docs/PROPOSTA_REFATORACAO_IMOVUE.md` (seção 8).

## Fontes e pipeline

- Legado: metadados em `frontend/src/data/articles.ts` + corpo em
  `frontend/src/pages/guia/conteudo/*.vue` (28 artigos).
- Migrado: `frontend/src/content/articles/*.md` (frontmatter + Markdown).
- `frontend/scripts/editorial/` (frontmatter, Markdown, catálogo) é o dono
  único da extração/validação/renderização. Gera
  `frontend/src/generated/editorial-catalog.json` no `prebuild` — única fonte
  consumida por frontend, prerender e sitemap (regex duplicada eliminada).
- `npm run editorial:check` (CI): valida estrutura, slugs, datas, relacionados,
  ferramentas, fontes e frescor do gerado. Falha em erro estrutural.

## Migração (piloto: 2 de 30)

| Artigo | Formato | Notas |
|---|---|---|
| `como-funciona-financiamento` | Markdown | Revisado para Etapa 1 (condições como típicas-a-confirmar, simulador vinculado) |
| `imoveis-caixa-florianopolis` | Markdown + ilhas regionais | Estatísticas via diretivas; Vue monta `RegionStats`, prerender embute tabela estática |

Regras: URLs, datas, FAQs e relacionados preservados; migração não apaga
conteúdo dinâmico; `relatedTools` só aponta para rotas publicadas
(`/ferramentas/*`, `/mapa`, `/imoveis`, `/dashboard`, `/guias`);
revisado exige `sourceUrls` (https) e vínculos válidos; legado sem fontes
gera aviso. Markdown suportado: títulos, listas, tabelas, links (http(s)/…),
`:::tip` e `:::region uf block`; sem HTML arbitrário (escapado).

## Conversão (PR16)

Artigo → ferramenta (`relatedTools` + cards na página do guia), regional →
mapa (CTA com UF pré-selecionada via diretivas), ferramenta → guia (seção em
`/ferramentas`). Medir artigo → ferramenta → imóvel → saída oficial antes de
prometer ganho de conversão. CMS só com demanda editorial comprovada.
