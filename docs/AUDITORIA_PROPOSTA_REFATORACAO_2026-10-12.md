# Auditoria da implementação da proposta de refatoração

Data: 12/10/2026. Referência: `PROPOSTA_REFATORACAO_IMOVUE.md`, revisão 5, especialmente os critérios da seção 17.

**Conclusão: implementação substancial, mas parcial e com falhas que impedem o aceite integral.** A existência dos módulos e os checks verdes não comprovam os fluxos integrados nem a correção de todas as métricas financeiras. Há problemas reproduzidos de cálculo, segurança, exploração, persistência e ingestão.

Escopo: checkout local na branch `refactor/etapa-0-base-confiavel`, HEAD `872eed4`, incluindo as alterações locais já existentes de TIR/lance máximo. Não foram feitas correções no código da aplicação nesta revisão. O build regenera o catálogo editorial e o diretório de saída. Produção, painel Cloudflare, GTM/GA4, branch protection e bindings não foram auditados.

P1 = corrigir antes de aceitar/publicar a funcionalidade afetada. P2 = divergência funcional ou de contrato que precisa ser resolvida para completar o aceite.

## Achados confirmados

### 1. P1 — Quitação da dívida ausente do fluxo de caixa

Local: `frontend/src/domain/investment/cashFlow.ts:115`, `roiCalculator.ts:66`.

No mês da venda, o fluxo recebe a receita líquida inteira e zera o saldo exibido, mas não registra a quitação. As métricas de lucro/ROI descontam a dívida separadamente; o fluxo mensal e a necessidade máxima de caixa não reconciliam com essas métricas. A TIR adicionada nas alterações locais consome esse fluxo incorreto.

Reprodução independente, sem hipótese bancária/tributária: compra de R$ 100.000, entrada de R$ 20.000, financiamento SAC de R$ 80.000 a taxa zero em 10 meses, venda no mês 1 por R$ 50.000, sem outras despesas e imposto explicitamente zero.

| Resultado | Implementação | Esperado pela convenção da proposta |
|---|---:|---:|
| Parcela paga | R$ 8.000 | R$ 8.000 |
| Saldo a quitar | R$ 72.000 | R$ 72.000 |
| Resultado econômico/caixa calculado | −R$ 50.000 | −R$ 50.000 |
| Acumulado final do fluxo | +R$ 22.000 | −R$ 50.000 |
| Necessidade máxima de caixa | R$ 20.000 | R$ 50.000 |
| TIR mensal nas alterações locais | +110% | Indisponível: apenas fluxos líquidos negativos |

O resultado ainda declara `reconciliado: true`, porque a invariante compara duas fórmulas agregadas e não o acumulado do calendário. Mesmo após incluir a quitação, é necessário medir o déficit anterior à receita da venda: a proposta manda pagar a parcela primeiro, sem presumir crédito-ponte.

Aceite afetado: seções 7 e 17, revenda; necessidade máxima de caixa, calendário e reconciliação. Correção deve testar o acumulado final contra o resultado e os déficits durante a ordem dos pagamentos.

### 2. P1 — HTML importado executável no tooltip de Concentração

Local: `frontend/src/pages/user/MapaPage.vue:1092`.

`circle.bindTooltip` recebe uma string interpolando `cidade` sem escape. Foi inserido apenas no estado do navegador um nome de cidade com uma imagem e um manipulador inofensivo de erro. Ao abrir o tooltip, `window.__auditCity` passou a `1`, confirmando execução do conteúdo importado.

Não há evidência de catálogo atualmente contaminado; o problema é a ausência de proteção nesse caminho. O helper `escapeHtml` já existe em `domain/property/knowledge.ts`, mas não é usado aqui. Usar texto via nó DOM ou escape antes de entregar a string ao Leaflet.

Aceite afetado: seção 15, strings importadas contendo HTML; seção 17, segurança.

### 3. P1 — Lista e mapa apresentam conjuntos diferentes após seleção espacial

Local: `frontend/src/pages/user/MapaPage.vue:423–440`.

Marcadores usam `particao.inside`, que considera regiões e viewport. A lista usa `filtradosOrdenados`, ignorando ambos. Contagens também ignoram regiões quando não existe viewport. O botão “Mostrar mais” conta o conjunto geral, embora a lista exclua imóveis sem coordenadas.

Reprodução em SC: câmera próxima a Florianópolis, zoom 18, ação “Buscar nesta área”. Resultado: **0 imóveis posicionados no recorte e 60 cards de imóveis fora dele**. Adicionar raio/polígono mantém o mesmo defeito na lista.

Aceite afetado: UX-02/03/08 e seção 17, mesma pesquisa em lista/mapa. Usar o mesmo resultado espacial para lista, pins e contagens, mantendo o grupo de localização desconhecida explicitamente separado.

### 4. P1 — Seleção pela lista mobile não permite concluir a jornada

Local: `frontend/src/pages/user/MapaPage.vue:212`, `:264`, `:277`, `onSelect`.

Os cards da lista selecionam o imóvel, mas as ações de detalhe/favorito/ferramentas existem no painel dentro da seção do mapa. Essa seção fica oculta quando a visualização mobile é “Lista”.

Reprodução em viewport 390 × 844: selecionar um card em “Lista” mantém `dialog_visible: false` e `detail_visible: false`. O usuário precisa trocar para o mapa para encontrar as ações. Os imóveis sem coordenadas têm o mesmo caminho; no Explorer, apenas os 20 primeiros desse grupo são renderizados, sem paginação própria.

Aceite afetado: UX-07 e seção 17, jornada por lista/teclado e mobile. O painel ou as ações precisam estar acessíveis na própria visualização de lista.

### 5. P1 — Retorno do detalhe perde área, regiões e câmera

Local: `frontend/src/composables/useExplorationState.ts:36`, `:64`, `:174`; `frontend/src/pages/user/MapaPage.vue:1138`.

`ReturnContext` guarda somente caminho/query. A câmera não está no contrato. Ao remontar o mapa, `initFromQuery` zera bounds e regiões e `loadUfData(..., true)` reenquadra a UF.

Reprodução: antes de abrir detalhe, viewport aplicado, um raio e zoom 18. Depois de “Voltar à pesquisa anterior”: `bounds: null`, zero regiões e zoom 8. UF e seleção permanecem, mas a pesquisa espacial é perdida.

Aceite afetado: UX-02/05/06 e seção 17, retorno com pesquisa/câmera preservadas. Armazenar e restaurar o contexto espacial/câmera na sessão, distinguindo retorno de entrada pública direta.

### 6. P1 — Custos de revenda em branco tornam-se zero conhecido

Local: `frontend/src/domain/investment/formState.ts:115`; `validation.ts`, função `knownAcquisitionCosts`.

O formulário converte campos de reforma, desocupação, manutenção, encargos e despesas de venda vazios para zero. O agregador remove reforma/desocupação desconhecidas da lista de pendências de aquisição, presumindo que o formulário específico as resolveu.

Reprodução: itens de aquisição não sobrepostos marcados explicitamente como não aplicáveis; reforma/desocupação mantidas desconhecidas; campos específicos em branco; imposto explicitamente zero. A entrada sai com `reformaCents: '0'`, `desocupacaoCents: '0'`, e o resultado informa **`parcial: false`, sem desconhecidos**.

Aceite afetado: seções 6/7/17, zero explícito versus desconhecido. Exigir valor informado ou manter estado desconhecido, inclusive nas cópias dos cenários.

### 7. P1 — Linha CSV malformada desaparece antes da validação

Local: `tools/csv_to_json.py:163–165`.

Linhas com menos de 10 colunas ou ID vazio são ignoradas com `continue`. A validação posterior examina apenas os registros sobreviventes. Uma coleta parcialmente truncada pode virar remoção legítima no catálogo/histórico se ainda superar a guarda global de volume.

Fixture local: cabeçalho válido, primeiro registro válido e segundo registro truncado com ID/cidade. `parse_csv` retornou somente o primeiro ID, sem lançar erro; `validar_registro` não encontrou erros no resultado. A suíte existente testa ausência de cabeçalho, mas não esse caso.

Aceite afetado: seções 15/17, coleta incompleta/malformada preserva dataset anterior. Distinguir linhas realmente vazias de registros malformados e bloquear a promoção destes últimos.

### 8. P2 — Persistência local perde cenários e identificação

Local: `frontend/src/pages/tools/ViabilityPage.vue:293–326`; `frontend/src/services/calculatorStorage.ts:87`.

O watcher observa apenas `validInput`: marcar “Salvar estudo” ou editar só um cenário não dispara gravação. Na restauração, a página lê a base, mas ignora os `scenarios` armazenados e constrói um snapshot sem imóvel/UF/data. O serviço também não guarda o snapshot completo.

Reprodução: após marcar salvar, a chave permanecia ausente. Alterar a base gerou a gravação, incluindo cenário pessimista com preço R$ 180.000. Após reload, os três overrides voltaram a `{}` e a referência `audit/SC` foi substituída por `propertyId: null`, `uf: null`, `observedAt: null`.

Há também conflito de restauração/pré-preenchimento: `TotalCostPage.vue:182` e `ViabilityPage.vue:318` retornam ao encontrar qualquer estudo salvo, ignorando um novo imóvel na URL. `FinancingPage.vue:188–210` faz o inverso: restaura e depois troca o preço pelo catálogo, com persistência reativada. Não há escolha explícita entre estudo anterior e nova simulação nem comparação com o snapshot anterior.

Aceite afetado: seções 4/12/17, premissas salvas, identificação e ausência de sobrescrita silenciosa.

### 9. P2 — Importação aceita cenários inválidos e perde overrides suportados

Local: `frontend/src/domain/investment/study.ts:70–84`; `frontend/src/pages/tools/ViabilityPage.vue:278–287`.

`validateStudy` chama `runScenarios` dentro de `try/catch`, mas essa função captura erros e devolve `result: null/error`; portanto o importador não reprova os erros. Não valida presença/compatibilidade dos motores e snapshot nem a composição dos três cenários.

Reprodução: um estudo com `overrides.mes = 0` foi aceito (`ok: true`). Um estudo sem `engines` e sem `snapshot` também foi aceito.

Além disso, a UI de importação retém só parte do contrato: overrides de taxa/prazo/sistema, manutenção, desocupação e percentual de venda são descartados ao converter para `scenarioEdits`; uma nova exportação não os preserva. Entradas inválidas nos campos de cenário, como texto em preço ou mês, também são descartadas em `editsToDefs`, reapresentando silenciosamente a premissa base.

Aceite afetado: seções 7/15/17, importação validada, preservação de premissas e resultado correspondente à entrada atual.

### 10. P2 — Impressão incompleta e sem todas as premissas/fontes

Local: `frontend/src/pages/tools/ViabilityPage.vue:15`, `:74`, `:90`; `frontend/src/components/calculators/AmortizationTable.vue:28`.

Formulários da base e cenários são `no-print`, mas não há representação completa equivalente das premissas no relatório. A identificação apresenta IDs e motores, sem data da simulação/observação e fonte detalhada. Financiamento/custo total também escondem o bloco que contém a referência de pré-preenchimento.

Reprodução de impressão em estudo com venda no mês 120: só **60 linhas** do fluxo foram renderizadas, quando o calendário tem 121. A navegação fica oculta na impressão. A amortização tem o mesmo fatiamento de 60 parcelas, sem alternativa completa para imprimir.

Aceite afetado: seções 5/7/17, relatório reproduzível com fontes, versões, calendário e premissas. Separar paginação de tela da representação de impressão.

### 11. P2 — Política de rastreamento contradiz o aceite do mapa

Local: `frontend/public/robots.txt:6`, regras de query `:10–22`.

O mapa tem `noindex,follow`, mas permanece com `Disallow: /mapa`, e várias queries exemplificadas na proposta também são bloqueadas. A proposta exige expressamente permitir rastreamento para leitura de `noindex`; a configuração local ainda preserva o bloqueio identificado na auditoria inicial.

Aceite afetado: seção 13 e seção 17, rotas limpas/parametrizadas rastreáveis e mapa não indexado. Revisar em conjunto robots, HTML/headers e URLs parametrizadas. O check SEO verde não cobre esta contradição.

### 12. P2 — Pins de preço por m² não recebem o valor calculado

Local: `frontend/src/pages/user/MapaPage.vue:726`.

A lista chama `pinMetric` com `unitPrice`; `renderMarkers` chama sem o quarto argumento. No modo preço/m², todos esses pins ficam com “sem base p/ m²”, mesmo quando o imóvel tem preço e área válidos.

Reprodução em SC: **50 imóveis posicionados com métrica unitária válida**, enquanto os rótulos dos marcadores continuavam “sem base p/ m²”.

Aceite afetado: UX-09 e seção 17, métricas geográficas e dados insuficientes explícitos. Reutilizar a mesma derivação de métrica em cards e marcadores.

## Situação por etapa

| Etapa | Evidência implementada | Situação do aceite |
|---|---|---|
| 0 — Base confiável | CI com descoberta de suítes, tipos/build/SEO, domínio de conhecimento, Score máximo 91/referência UF, staging e validação por registro | Existente com limitações: ingestão ignora linha malformada; operação de produção não verificada |
| 0b — Snapshots | Histórico por `collectionId`, checkpoint/deltas, idempotência e exclusão de geocodificação do hash | Implementação/testes presentes; arquivo público contém baseline legado, sem demonstração de várias coletas reais aceitas |
| 0c — Explorer | Resumo nacional leve, carga por UF, filtros reutilizados, seleção/painel, CTAs regionais, modos básicos e controle de movimento | Existente com limitações: achados 3–5/11; a entrada Brasil é grade de botões de UF, sem mapa nacional agregado |
| 0d — Geografia | Polígono, raio, união de regiões, pesquisas locais salvas, medianas/concentração | Existente com limitações: achados 2–5/12; resumos de medianas/concentração usam o filtro geral, sem regiões/viewport aplicados |
| 1 — Financeiro | DTOs, BigInt/racionais, SAC/PRICE, aquisição compartilhada, ferramentas e integração ao detalhe/painel | Núcleos presentes e fixtures passam; persistência/impressão ainda incompletas |
| 2 — Revenda | Composição dos motores, lucro/ROI, cenários, relatório/JSON | Aceite impedido pelos achados 1/6; persistência e intercâmbio também incompletos |
| 3 — Conteúdo | Catálogo compartilhado validado; piloto estático e regional em Markdown; 30 guias preservados | Evidência técnica local positiva; revisão especializada integral não comprovada |
| 4 — Histórico/comparação | Histórico no detalhe e página de comparação de 2–3 referências | Existente com limitações: `/imoveis` e `PropertyCard` não têm seleção para comparar; comparação via lista lateral do mapa existe, mas retorno espacial falha |
| 5 / avaliação posterior | TIR/lance máximo nas alterações locais; moradia/aluguel/alertas/documentos seguem posteriores | Não exigir recursos posteriores para aceitar o P0; a TIR presente herda o fluxo incorreto do achado 1 |

Outros critérios ainda incompletos ou sem evidência de aceite:

- `/imoveis` mantém estado próprio e não oferece alternância contextual para o mapa; a integração por filtros na URL é parcial e não transporta seleção espacial. O módulo `useExplorationState` não é usado por essa página.
- A ferramenta nova de aquisição já assume ITBI 3% e cartório 2% como estimativas em `defaultAcquisitionItems`, enquanto a seção 6 pede hipótese informada pelo usuário ou item desconhecido na nova ferramenta. Os rótulos evitam tratá-las como taxas oficiais, mas o default ainda não cumpre essa instrução.
- O item de aquisição não contém `period`; o investimento aloca os custos de aquisição em `t = 0`. O contrato temporal por item solicitado na seção 6 está incompleto.
- Favoritos continuam na chave legada, mas não identificam diferenças contra o catálogo atual nem guardam referência da coleta; `useFavoritos` persiste somente o objeto `Imovel`.
- `imovue_property_tool_clicked` não foi encontrado nos handlers do mapa/detalhe. Não foi comprovado funil de formulário iniciado → cálculo válido nem chegada dos eventos ao GA4. Os eventos de cálculo verificam entrada válida, mas podem emitir `result: 'ok'` mesmo quando o motor não gerou resultado.
- Provedor de tiles permanece fixo no componente; orçamento medido de interação/memória, protótipo validado e auditoria ampla de acessibilidade não foram encontrados como evidência de aceite nesta revisão.
- `docs/CI_DEPLOY.md` registra que o rollback real ainda não foi exercitado. Preview, regras de proteção, checks obrigatórios, configuração Cloudflare, binding `LEADS`, monetização e configuração externa de analytics permanecem **produção não verificada**.

## Verificações executadas

| Verificação | Resultado atual |
|---|---|
| `npm test` | 150 testes, 150 passaram, nenhuma falha; execução confirmada fora do sandbox para enumerar os casos reais |
| `npm run typecheck` | Passou |
| `npm run build` | Passou; aviso de chunk da planilha ~951,69 kB minificado / 275,96 kB gzip |
| `npm run seo:check` | Passou: 19.000 HTMLs, 18.377 indexáveis, 19.140 arquivos |
| `npm run editorial:check` | Passou: fontes válidas e catálogo de 30 artigos em dia |
| `python3 -m unittest discover -s tools/tests -v` | 26 testes passaram; avisos `ResourceWarning` em fixtures de histórico |
| `python3 tools/validate_data.py` | Passou: 17.887 imóveis/27 UFs, 4.564 sem coordenadas; aviso de `meta.json` legado sem `collectionId` |
| Regressão Playwright existente `frontend/tests/browser-search.py` | Passou: busca mobile, refinamentos/chips/UF, chatbot e recuperação de falha de dados |
| Reproduções adicionais de domínio/CSV | Confirmaram achados 1/6/7/9 |
| Reproduções adicionais Playwright desktop/mobile/impressão | Confirmaram achados 2–5/8/10/12 |

Nos testes adicionais de navegador, requisições externas foram bloqueadas: eles exercitaram o aplicativo local e o fallback de tiles, não a operação real do provedor ou do GTM. Alguns estados/fixtures foram inseridos pelo runtime Vue para isolar cenários; seleção, retorno, alternância, salvamento e impressão foram exercitados pela interface. Esses scripts exploratórios ficaram em `/tmp`, sem adicionar testes ou alterar lógica da aplicação.

Reproduções locais disponíveis durante esta sessão:

```sh
cd frontend
node --import ./tests/register.mjs /tmp/imovue-review-domain.mjs
python3 /tmp/imovue-review-data.py
# Com Vite em 127.0.0.1:4325 e Chrome headless autorizado:
python3 /tmp/imovue-review-browser.py
```

Logs: `/tmp/imovue-review-build.log`, `/tmp/imovue-review-browser.log`, `/tmp/imovue-review-search-browser.log`.

## Prioridade de encerramento

1. Corrigir fluxo de caixa/necessidade máxima e desconhecidos financeiros, acrescentando casos independentes que revelem as divergências acima.
2. Eliminar execução de HTML no tooltip e impedir promoção de CSV parcialmente malformado.
3. Unificar os resultados espaciais, tornar ações acessíveis na lista mobile e restaurar contexto completo.
4. Corrigir persistência, validação/preservação de JSON e relatório de impressão.
5. Completar as lacunas de Explorer/SEO/observabilidade e registrar a validação operacional da entrega correspondente.

Não marcar o aceite integral da seção 17 como concluído com o estado atual.
