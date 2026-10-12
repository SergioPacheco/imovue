# Imovue — Proposta de refatoração incremental e evolução funcional

**Data:** 11/10/2026  
**Referência competitiva:** [Arremate Imóveis Online](https://www.arremateimoveisonline.com.br/index.html)  
**Projeto:** [Imovue](https://imovue.com.br/) · [Repositório](https://github.com/SergioPacheco/imovue)  
**Revisão:** 5 — descoberta nacional pelo mapa e contrato explícito de preservação das funcionalidades atuais.  
**Status:** documento de planejamento; a revisão não implementa as funcionalidades. Configuração de produção e regras bancárias, tributárias e jurídicas exigem validação antes de cada entrega correspondente.

## 1. Resumo executivo

Evoluir o Imovue de catálogo e radar de imóveis para uma **plataforma de apoio à decisão de compra**, conectando os dados dos imóveis a ferramentas financeiras, análise de riscos, conteúdo educativo e inteligência de mercado. **Não copiar o Arremate**: aproveitar os pontos fortes do concorrente e diferenciar o Imovue pela integração com seu Score, filtros, informações regionais, histórico de preços e simulações vinculadas ao imóvel.

**Princípio central:** fazer refatoração incremental, sem reescrever a aplicação ou introduzir infraestrutura não necessária. Preservar Vue/TypeScript, dados estáticos quando adequados, prerender, sitemap, GitHub Actions e URLs existentes. Não começar por novo backend, CMS ou IA paga.

**Direção de experiência:** o mapa passa a ser a principal ferramenta de descoberta. A jornada começa no Brasil, permite escolher estado/cidade e termina na seleção de imóveis; busca textual e lista continuam como caminhos complementares. Localização, dados do anúncio e custos acompanham o usuário até a simulação. O redesign abrange hierarquia visual, navegação, cards, seleção, estados e uso mobile, preservando as rotas existentes.

**Posicionamento proposto:** “Explore o Brasil pelo mapa e descubra oportunidades de imóveis da Caixa.” **Imovue Explorer** é o nome candidato para essa experiência, mantendo a marca Imovue. “Melhores oportunidades” deve significar priorização segundo critérios publicados de desconto/Score e dados disponíveis, sem promessa de rentabilidade, liquidez ou baixo risco jurídico.

### Recorte de entrega

- **Base confiável:** corrigir interpretações dos dados, alinhar a explicação do Score ao algoritmo, validar coleta/publicação e estabelecer CI. Mudanças de pesos ou escala do Score ficam em uma decisão própria.
- **Primeiro lançamento de produto — mapa:** visão nacional agregada, acessos por estado/cidade, pesquisa/lista sincronizadas, painel do imóvel e modos Oportunidades/Descontos básicos. Essa entrega antecede as novas calculadoras.
- **Ampliação integrada:** financiamento SAC/PRICE com taxa fixa e custo de aquisição editável, disponíveis pelo detalhe/painel do mapa sem login.
- **Evolução geográfica independente:** desenho de área, múltiplas regiões, raio e pesquisas locais salvas; não depender das ferramentas financeiras para implementar recursos espaciais que tenham uso comprovado.
- **Segunda entrega funcional:** viabilidade de revenda à vista e financiada, três cenários e relatório para impressão.
- **Evolução:** catálogo editorial compartilhado, histórico de preços visível e comparação de imóveis. A coleta de snapshots começa assim que a base estiver validada, sem esperar a interface do histórico.
- **Avaliação posterior:** orçamento de moradia, renda de aluguel, alertas enviados ao usuário, tabelas bancárias, TIR/XIRR, lance máximo e análise documental.

As seções de evolução descrevem direção de produto; seus recursos não fazem parte do aceite do primeiro lançamento.

As etapas financeira e geográfica têm dependências próprias. A prioridade comercial inicial é colocar a descoberta pelo mapa em uso e medir a jornada; ferramentas documentais permanecem posteriores. Nenhum resultado comercial é considerado comprovado pela existência das funcionalidades em outros portais.

### Objetivos mensuráveis

1. Usuário simula financiamento (SAC/PRICE) diretamente no detalhe de imóvel.
2. Usuário estima custo total de aquisição, despesas, riscos e viabilidade de revenda.
3. Usuário compara ao menos três cenários, com premissas, incertezas e memória de cálculo.
4. Blog existente evolui para conteúdo estruturado, pré-renderizado e conectado a ferramentas e imóveis.
5. Catálogo expõe proveniência, atualização e limitações dos dados.
6. CI valida cálculos, metadados e rotas antes do deploy.
7. Eventos de uso permitem medir conversão artigo → ferramenta → imóvel → saída para anúncio oficial.
8. Usuário alterna lista/mapa mantendo filtros e retorna do detalhe à região e seleção anteriores.
9. Seleção no mapa permite consultar dados, favoritar e abrir ferramentas disponíveis; lista continua acessível para imóveis sem coordenadas e usuários de teclado/leitor de tela.
10. Usuário parte da visão Brasil e alcança estado, cidade e imóvel sem baixar todos os detalhes nacionais na entrada; o resumo identifica cobertura e data dos dados.

## 2. Evidências e limites da auditoria

### Referência: Arremate

As páginas públicas anunciam busca de imóveis, simulação de financiamento Caixa (SAC/PRICE, seguros e custos), estudo de viabilidade, recursos sobre matrícula, conteúdo educativo e guias. Isso **não prova** que resultados numéricos sejam corretos, que a ferramenta cubra todas as regras contratuais, nem que a cadência anunciada de atualização seja efetivamente observada. Validar UX em dispositivos e casos reais antes de tomar decisões de design.

Referências para inspeção manual:

- https://www.arremateimoveisonline.com.br/index.html
- https://www.arremateimoveisonline.com.br/simulador-de-financiamento-caixa.html
- https://www.arremateimoveisonline.com.br/viabilidade.html
- https://www.arremateimoveisonline.com.br/matricula.html
- https://www.arremateimoveisonline.com.br/blog.html

### Referências de descoberta geográfica — fontes oficiais consultadas em 11/10/2026

| Portal | Capacidade documentada | Aplicação ao Imovue | Fonte primária |
|---|---|---|---|
| Zillow | Mapa, desenho de área, escolas e pesquisas salvas com notificações | Busca espacial, preço/seleção no mapa e pesquisas salvas por etapas | [Central de ajuda](https://zillow.zendesk.com/hc/en-us/articles/213395508-Saved-Searches-and-Saved-Homes) |
| Redfin | Filtros, mapa, desenho de contorno e pesquisa salva com frequência de alertas | Referência para organização de mapa/resultados e continuidade da pesquisa | [Criar pesquisa salva](https://support.redfin.com/hc/en-us/articles/360001432532-How-to-Create-a-Saved-Search) |
| Idealista | Desenho de zona e combinação de regiões não contíguas numa pesquisa | Selecionar bairros/regiões e permitir múltiplas áreas | [App e desenho](https://www.idealista.com/aplicaciones), [múltiplas zonas](https://www.idealista.com/tools/centrodeayuda/articulos/la-nueva-forma-de-buscar-casa-sin-limites-en-idealista/) |
| Immobiliare.it | Desenho de área, distância a um ponto e tempo de deslocamento por modalidade | Raio numa evolução intermediária; mobilidade somente após fonte/precisão/serviço validados | [Ajuda da pesquisa](https://assistenza.immobiliare.it/it/-BkEV12ap6) |
| ZAP Imóveis | Pesquisa por mapa e exploração de região | Entrada visível na jornada brasileira e navegação geográfica contextual | [Apresentação da busca por mapa](https://www.zapimoveis.com.br/blog/alugar/zap-imoveis-busca-por-mapa/) |
| QuintoAndar | Busca por região, navegação pelo mapa e alertas conforme características buscadas | Continuidade entre mapa, filtros e pesquisa salva | [Ajuda da busca](https://www.quintoandar.com.br/ajuda/artigo/como-funciona-a-busca-por-imovel-para-alugar-2PkMszVIrE8sDVDLxRO6zr) |

Documentação confirma a existência anunciada dos recursos, não sua performance, conversão ou equivalência entre desktop/mobile. Hover sincronizado, estilos de clusters, preços nos marcadores e limites de seleção devem ser inspecionados nos fluxos reais antes do protótipo; não marcar todos os detalhes como testados. Recursos do produto profissional `idealista/tools`, como análise de mercado, não devem ser atribuídos automaticamente à busca pública.

Prioridade de referência: Redfin para composição mapa/lista; Zillow para desenho/pesquisas; Idealista para múltiplas regiões; ZAP/QuintoAndar para adequação da experiência brasileira; Immobiliare.it para evoluções de proximidade. Prioridade e impacto no Imovue são decisões de produto a validar com usuários e métricas próprias.

### Inventário confirmado no checkout local em 11/10/2026

| Área | Evidência local | Estado e consequência |
|---|---|---|
| Catálogo e busca | `src/types/index.ts`, `services/dataService.ts`, `services/propertySearch.ts`, `composables/useSmartSearch.ts` | Existentes; adaptar os dados ao domínio financeiro sem mudar o contrato do catálogo de uma vez |
| Mapa | `pages/user/MapaPage.vue`, Leaflet/markercluster, `tools/geocode.py` | Mapa existente com preço, clusters e filtros próprios; coordenadas por bairro/cidade; integrar estado de exploração e explicar precisão |
| Experiência e navegação | `App.vue`, `HomePage.vue`, `ListagemPage.vue`, `components/PropertyCard.vue`, `assets/main.css` | Header desktop/mobile, busca inteligente, listagem e cards existentes; aplicar redesign nesses pontos de contato |
| Score e radar | `dataService.calcScore`, `dashboardGlobal`, `pages/user/DashboardPage.vue` | Existentes com divergências de escala, referência e explicação editorial |
| Aquisição | `pages/user/DetalhePage.vue`, computed `custoAquisicao` | Estimativa existente: preço + 3% de ITBI + 2% de escritura/registro; extrair e substituir pelo módulo B |
| Conteúdo | `data/articles.ts`, `pages/guia/GuiaPage.vue`, `pages/guia/conteudo/*.vue` | 30 componentes de artigos; metadados separados do conteúdo; URLs `/guias` e `/guias/:slug` |
| SEO e publicação | `seo/seo.js`, `scripts/prerender.js`, `scripts/generate-sitemap.js`, `scripts/seo-check.js`, `public/_redirects` | Existentes; compartilhar a fonte editorial e preservar redirects HTTP e Vue |
| SEO geográfico | Rotas `/estado/:uf`, `/estado/:uf/:cidade`; `public/robots.txt` e router | Páginas de estado/cidade já existem; `/mapa` tem `noindex` e também bloqueio de rastreamento; revisar a combinação sem criar novas rotas equivalentes |
| Favoritos | `composables/useFavoritos.ts`, `/favoritos` | Existentes em `localStorage`, com cópia do imóvel; sem sincronização de conta |
| Assistente de busca | `components/ChatBot.vue`, `composables/useChatBot.ts`, montagem global em `App.vue` | Chatbot existente com pesquisa/refinamento e estatísticas do catálogo; preservar no redesign e ajustar posição sem sobrepor o painel do mapa |
| Exportação e compartilhamento | `pages/user/BaixarPlanilhaPage.vue`, `utils/planilha.ts`, detalhe do imóvel | CSV/XLSX, links compartilháveis e canais de compartilhamento existentes; manter contratos e acesso |
| Monetização | `composables/useAdControl.ts`, `components/AffiliateCourseCard.vue` | Regras de anúncios e afiliados existentes; mapa já exclui anúncios, e mais tráfego nessa rota pode mudar exposição/receita |
| Autenticação e notificações | Router, páginas e serviços inspecionados | Login e envio de alertas não encontrados; os alertas do dashboard são contagens, não notificações |
| Leads | `functions/api/lead.ts`, `/baixar-planilha` | Endpoint existente com consentimento e binding KV `LEADS`; configuração/deploy em produção não verificados |
| Analytics | `services/analytics.ts`, `router/index.ts`, `docs/ANALYTICS.md` | Serviço e eventos `imovue_*` existentes; reutilizar e filtrar URLs antes de compartilhar cenários |
| Dados e operação | `tools/*.py`, `.github/workflows/*.yml`, `README.md` | Atualização semanal e geocodificação diária desacopladas; hosting documentado como Cloudflare Pages |
| Ranking social | `tools/social/ranking.py` | Critérios próprios; preservar separação do Score de produto e da análise financeira |

Os caminhos de frontend na tabela são relativos a `frontend/`; `tools/`, `.github/`, `functions/`, `docs/` e `README.md` são relativos à raiz do repositório. O catálogo local contém **17.887 imóveis em 27 UFs**, com **1.602 marcados como financiáveis**, sem IDs duplicados nem preços ausentes na contagem executada. Esses números descrevem o snapshot local, não garantem cobertura ou disponibilidade na fonte oficial.

Na contagem de localização, **13.323 imóveis têm coordenadas numéricas válidas e 4.564 não têm**. O JSON guarda apenas `lat`/`lng`, sem nível de precisão ou origem geográfica por registro. `geocode.py` consulta bairro+cidade e usa coordenada da cidade como fallback; coordenada válida não comprova endereço exato.

### Problemas que antecedem as novas ferramentas

1. **Score:** os máximos de `calcScore` somam 91 pontos, embora a apresentação anuncie 0–100. O guia `score-oportunidade-como-interpretamos.vue` descreve fatores e pesos diferentes do algoritmo. O detalhe usa preço médio da UF; o radar usa o conjunto filtrado, podendo mudar a nota do mesmo imóvel.
2. **Estados desconhecidos:** o detalhe trata financiamento diferente de `Sim` como negativa e infere FGTS a partir disso. O radar conta ocupação não comprovada como ocupada em uma de suas métricas. Reutilizar a interpretação explícita de ocupação já presente em `propertySearch.ts`, preservando `null` como desconhecido.
3. **Coleta:** o workflow permite continuar após erro de download, e o manifesto é reconstruído com os CSVs encontrados. A validação mínima de campos examina apenas o primeiro registro de cada UF; cobertura e completude da coleta não são comprovadas.
4. **Publicação editorial:** prerender e sitemap extraem o array TypeScript por expressão regular e executam o trecho. Os guias regionais dinâmicos recebem uma representação estática própria. Migrar conteúdo exige atualizar esse pipeline, não apenas mudar extensão de arquivo.
5. **Privacidade:** eventos de navegação incluem `fullPath`; premissas financeiras em query podem chegar à telemetria.
6. **Mapa isolado:** filtros próprios não reutilizam integralmente a busca/listagem; troca de UF limpa entradas, atualizações executam `fitBounds` e os popups apontam para a rota antiga `/imoveis/:numero`. O mapa precisa preservar contexto, usar links canônicos e distinguir carga, erro, vazio e ausência de coordenadas.
7. **Localização aproximada:** imóveis de um bairro/cidade podem compartilhar a mesma coordenada. Clusters e zoom não devem sugerir posição exata, visitas, distância ao endereço ou avaliação de vizinhança que os dados não sustentam.

### Baseline executado nesta auditoria

- `npm test`: **66 testes passaram**; o comando atual aponta explicitamente para `tests/search.test.mjs`.
- `npm run build`: passou, com aviso de chunk grande na página de planilha; 17.887 imóveis, 1.034 cidades e 30 guias pré-renderizados.
- `npm run seo:check`: passou; 18.994 HTMLs, 18.372 páginas indexáveis e 19.117 arquivos gerados.
- Checagem de tipos, testes financeiros, configuração do GTM/GA4, bindings e comportamento de produção não foram validados nesta auditoria.

**Pendências delimitadas:** confirmar configuração de deploy, branch protection e rollback; registrar versões/esquemas de dados; medir baseline de tipos, mobile e acessibilidade; inventariar afirmações editoriais que precisam de revisão especializada. Usar os estados **existente**, **existente com limitações**, **não encontrado no código inspecionado** e **produção não verificada** em futuras revisões.

## 3. Comparativo funcional e decisões

| Capacidade | Arremate (público) | Imovue (evidência) | Decisão |
|---|---|---|---|
| Busca e filtros | Sim | Busca inteligente, catálogo | Melhorar sem substituir |
| Exploração por mapa | Não auditada nesta revisão | Leaflet, clusters e preços; estado separado da lista | Tornar entrada principal e integrar pesquisa, seleção e ferramentas |
| Redesign de UX/UI | Não auditado nesta revisão | Home, navegação, cards e telas existentes | Redesenhar a jornada completa com foco na exploração por lista/mapa |
| Score | Ferramentas de risco | Algoritmo com máximo 91 e explicações divergentes | Alinhar contrato, referência e apresentação antes de mudar critérios |
| SAC e PRICE | Sim | Motor não encontrado no código inspecionado | Criar motor de taxa fixa com escopo explícito |
| Aquisição | Sim | Estimativa fixa existente no detalhe | Substituir pelo núcleo editável com estados de conhecimento |
| Viabilidade | Sim | Motor não encontrado no código inspecionado | Entregar revenda após financiamento e aquisição |
| Análise de matrícula | Anunciada | Link para PDF oficial; analisador não encontrado | Manter acesso à fonte; avaliação documental posterior |
| Conteúdo educativo | Sim | 30 artigos em `/guias` | Revisar e conectar às ferramentas; preservar URLs |
| SEO | Conteúdo público | Prerender/SEO/sitemap | Estender às novas rotas |
| Histórico de preços | Não confirmado | Persistência histórica dedicada não encontrada | Iniciar snapshots validados cedo; interface em entrega posterior |
| Favoritos | Sim | Armazenamento local existente | Reutilizar; identificar dados salvos que ficaram desatualizados |
| Alertas enviados | Não confirmado | Contagens no radar; envio não encontrado | Separar de comparação; avaliar infraestrutura e consentimento depois |
| Conta de usuário | Login anunciado | Autenticação não encontrada | Simulações anônimas no primeiro lançamento |

### Contrato de preservação: o Explorer acrescenta uma jornada

O redesign não autoriza remover capacidades atuais. A lista abaixo é condição de publicação dos PRs que tocam cada fluxo, incluindo o lançamento do Explorer; recursos financeiros posteriores não adiam essa verificação. Mudança de comportamento intencional deve ser identificada na revisão e validada separadamente da preservação do recurso.

| Funcionalidade atual | O que deve permanecer | Evidência de aceite |
|---|---|---|
| Catálogo/lista | Todos os imóveis continuam acessíveis, inclusive sem coordenadas; filtros, ordenação e paginação preservados | Mesmos IDs/resultados para o mesmo filtro; grupo sem localização acessível; nenhuma perda por limitar pins à área/página |
| Busca inteligente e chatbot | Pesquisa, negações, refinamentos, remoção de filtros, respostas/estatísticas e acesso ao assistente | Suíte de busca mais navegação pelo chat conferida no layout desktop/mobile; interface não bloqueia mapa/painéis |
| Favoritos existentes | Continuam legíveis no mesmo domínio/chave `imovue_favoritos`, associados a IDs estáveis | Fixture de armazenamento anterior lida após atualização; eventual migração não limpa nem sobrescreve dados em falha |
| Radar e Score | Radar, filtros e análise continuam disponíveis; nota segue o contrato corrigido e publicado | Comparação antes/depois identifica a mudança de referência/escala; filtros do radar não mudam nota indevidamente |
| Detalhe e fonte oficial | Dados do anúncio, análise, checklist, link Caixa, link de matrícula e compartilhamento | URLs diretas e links sociais/compartilhados abrem o mesmo imóvel; links oficiais permanecem acessíveis |
| Planilha e leads | Downloads CSV/XLSX por UF e fluxo existente de e-mail/consentimento | Arquivos abrem com colunas/IDs/links válidos; endpoint preserva validação/consentimento; binding em produção confirmado |
| Guias e SEO geográfico | Artigos, FAQs, relacionados, páginas UF/cidade, canonicals, sitemap e redirects | Rotas antigas e amostras de HTML preservadas; piloto editorial não apaga conteúdo dinâmico |
| Atualização, geocodificação e publicador social | Coleta/agendamento, enriquecimento e publicação continuam operacionais | Fixtures/schema compatíveis e dry-run social; IDs/URLs não mudam por redesign; dataset anterior permanece em falha |
| Analytics, anúncios e afiliados | Eventos atuais ou mapeamento compatível, políticas de exibição e CTAs existentes | GTM conferido, nomes/mudanças documentados; mapa mantém política sem anúncios e posições de monetização restantes funcionam |
| Institucional e legal | Contato, fontes, metodologia, política editorial, termos, privacidade e aviso legal | URLs e acesso pela navegação/rodapé conferidos |

**Mudanças intencionais previstas:** entrada inicial no Brasil em vez de UF arbitrária; mapa que mantém câmera e oferece atualização automática/manual; estados desconhecidos tratados como desconhecidos; Score com referência estável e máximo publicado; estimativa fixa de aquisição substituída por hipóteses editáveis. Esses ajustes podem mudar notas, contagens e valores exibidos, sem eliminar a capacidade de pesquisar/analisar.

### Limitações que condicionam recursos específicos

- **Precisão geográfica:** dados atuais permitem exploração aproximada; não permitem prometer endereço exato, rota de visita ou tempo até um serviço. Recursos de deslocamento dependem de dados adequados e roteamento; o Explorer básico não depende deles.
- **Arquivos publicados:** o baseline tem 19.117 arquivos; se o plano usado for Free, o limite documentado é 20.000. Reservar margem, manter filtros como estado de aplicação e evitar páginas/arquivos por combinação. Confirmar o plano real antes de ampliar prerender ou histórico público. [Limites oficiais do Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/).
- **Tiles e escala:** manter provedor configurável e uso compatível com os termos; visão nacional usa resumos, sem baixar todos os detalhes/tiles na entrada. Trocar provedor depende de necessidade/custo comprovados, não é pré-requisito do redesign.
- **Alertas:** guardar pesquisas no browser é viável sem serviço novo; envio recorrente exige canal, retenção, consentimento e operação. A captação de leads atual não comprova que notificações já funcionam.
- **Monetização:** o mapa já tem regra sem anúncios. Torná-lo principal pode reduzir exposição a anúncios em outras rotas mesmo preservando o código; medir tráfego/receita e manter acesso aos detalhes/CTAs, sem prometer ganho comercial automático.
- **Publicação:** conferir preview, checks e retorno ao deploy anterior antes de promover a nova jornada. A proposta define essas condições; não comprova, por si, ausência de regressões numa implementação futura.

## 4. Princípios de arquitetura

- **Domínio antes de interface:** motores financeiros em TypeScript puro, sem Vue, DOM, armazenamento ou HTTP.
- **Separação por contexto:** financiamento, aquisição, investimento, catálogo, conteúdo e documentos.
- **Valores monetários:** usar representação exata de centavos e operações decimais para taxas; definir precisão, limites e arredondamento antes do motor. Inteiros seguros em `number` são admissíveis dentro de limites documentados; operações monetárias fracionárias exigem política explícita.
- **Premissas explícitas e versionadas:** nenhuma taxa, imposto, seguro ou dívida desconhecida deve ser apresentado como fato.
- **Funções puras:** recebem entradas validadas e devolvem resultados e avisos; sem efeitos colaterais.
- **Sem infraestrutura por antecipação:** simulações anônimas rodam no browser; persistência local é opt-in e versionada. URLs das ferramentas financeiras transmitem apenas referência do imóvel/UF; premissas completas usam arquivo JSON exportado voluntariamente. URLs de exploração usam filtros públicos validados. Não criar autenticação para o primeiro lançamento.
- **Correção jurídica e financeira:** distinguir informação educativa de proposta bancária, parecer jurídico e aconselhamento de investimento.
- **Acessibilidade e SEO desde o começo.**
- **Uma pesquisa, duas visualizações:** lista/mapa compartilham filtros, resultado lógico, seleção e estado de retorno; câmera e recorte geográfico são estado de exploração separado dos dados financeiros.

### Estrutura-alvo sugerida

```text
frontend/src/
  domain/
    financing/
      types.ts
      rateConversion.ts
      sac.ts
      price.ts
      amortizationSchedule.ts
      financingCalculator.ts
      validation.ts
    acquisition/
      types.ts
      acquisitionCosts.ts
    investment/
      types.ts
      cashFlow.ts
      roiCalculator.ts
      saleScenarios.ts
    property/
      propertyAdapter.ts
      dataQuality.ts
  components/calculators/
    FinancingForm.vue
    FinancingResult.vue
    AmortizationTable.vue
    AcquisitionCosts.vue
    ViabilityForm.vue
    ViabilityResult.vue
    ScenarioComparison.vue
  components/exploration/     # wrappers de mapa, filtros e painel do imóvel
  composables/
    useExplorationState.ts    # reutilizar parsing de filtros já existente
  pages/tools/
    FinancingPage.vue
    TotalCostPage.vue
    ViabilityPage.vue
  pages/guia/                  # preservar índice, detalhe e URLs existentes
  content/                    # catálogo gerado; Markdown somente quando justificado
  services/
    calculatorStorage.ts
    analytics.ts
```

A estrutura representa a evolução até a revenda, não arquivos a criar de uma vez. `services/analytics.ts` e páginas de guias já existem e devem ser estendidos. Tabelas regionais/bancárias e cálculo tributário automático ficam fora do primeiro lançamento.

### Contratos entre módulos

- Um adaptador converte `Imovel` em referência do snapshot e preço em centavos; preserva a diferença entre anúncio, avaliação e hipótese do usuário.
- Financiamento calcula somente principal e juros. Aquisição organiza despesas de compra; investimento compõe esses resultados no fluxo de caixa, sem recalcular SAC/PRICE.
- Separar versão do formato de persistência (`schemaVersion`), motor (`engineVersion`), metodologia do Score e dataset (`collectionId`). O motor define sua própria versão; a entrada não escolhe arbitrariamente uma implementação.
- Fonte e instante do snapshot permanecem associados à simulação. Nova consulta ao catálogo não sobrescreve silenciosamente premissas salvas.
- Extrair estado de exploração compartilhado por lista/mapa, reutilizando `filterProperties`, `searchFromQuery` e `searchToQuery`. O estado inclui UF, filtros, modo de visualização, seleção e câmera/recorte opcionais; paginação pertence à lista e não limita os marcadores do conjunto filtrado.
- Evoluir esse contrato com `scoreMin`, `mapMode` e seleção espacial versionada (`viewport`, `regions`, `polygon` ou `radius`). Filtro espacial aplicado e câmera não são o mesmo estado; desenho/raio ativo não é sobrescrito quando a câmera se move.
- O adaptador Leaflet cuida de câmera, marcadores e eventos; o painel Vue cuida dos dados e ações do imóvel. Reutilizar apresentação do `PropertyCard` e helpers de formatação, sem duplicar calculadoras, Score ou regras de filtro no mapa.
- Gerar resumos leves de UF/cidade junto ao dataset aceito, identificados pelo mesmo `collectionId`. A visão nacional inicial usa esses resumos; detalhes continuam carregados por UF/região. Busca global com filtros arbitrários exige índice compacto ou agregações compatíveis, e não deve exibir estatísticas gerais como se fossem filtradas.

## 5. Módulo A — simulador de financiamento

### Escopo do primeiro motor

Principal e juros em SAC/PRICE, com taxa fixa, períodos mensais uniformes e primeira parcela ao final do primeiro mês. Sem carência, amortização extraordinária, despesas financiadas, correção monetária, seguros, tarifas ou elegibilidade bancária. Mostrar essas exclusões junto ao resultado; a parcela calculada é **parcela base**, não prestação contratual nem CET.

Seguros/tarifas informados manualmente poderão entrar como despesas separadas na viabilidade. Tabelas MIP/DFI, TR e análise de renda/idade exigem outra entrega e não bloqueiam o primeiro motor.

### Casos de uso

1. Abrir `/ferramentas/financiamento` sem imóvel selecionado.
2. Abrir a simulação pelo detalhe do imóvel, com preço e demais dados conhecidos pré-preenchidos.
3. Alterar entrada, taxa, prazo e SAC/PRICE e obter resultado em tempo real.
4. Comparar sistemas e visualizar a tabela de amortização e custo acumulado.
5. Imprimir premissas e resultados; compartilhar link do imóvel/ferramenta sem incluir valores financeiros na URL. Exportação/importação JSON completa entra junto ao relatório de revenda.

### Campos de entrada

| Campo | Tipo/regra | Fonte |
|---|---|---|
| Preço do imóvel | BRL > 0; até R$ 10 bilhões como limite técnico inicial | Catálogo/editável |
| Entrada | BRL entre 0 e preço | Usuário |
| Financiado | Preço − entrada; despesas não são financiadas neste motor | Derivado |
| Prazo | Inteiro de 1 a 600 meses; limite técnico, não prazo oferecido por banco | Usuário |
| Taxa | Efetiva mensal, efetiva anual ou nominal anual com capitalização mensal; decimal em fração | Usuário, sem taxa bancária automática |
| SAC/PRICE | Enum | Usuário |

Aceitar taxa anual entre 0 e 100% ou mensal entre 0 e 10%, como limites técnicos do simulador. A fração de entrada aceita até 12 casas decimais, sem notação científica. Recusar `NaN`, infinito, negativos e entradas fora dos limites com mensagem específica. A UI recebe percentuais e converte para fração decimal; o contrato nunca mistura as duas unidades. Esses limites não afirmam condições comerciais ou jurídicas.

### Cálculos base

Para **PRICE** com juros mensais fixos `i`, principal `PV` e número de parcelas `n`:

```text
PMT = PV * i / (1 - (1 + i)^(-n))
se i = 0: PMT = PV / n
```

Para **SAC**:

```text
Amortizacao = PV / n
Juros(t) = SaldoAnterior * i
Prestacao(t) = Amortizacao + Juros(t)
Saldo(t) = max(0, SaldoAnterior - Amortizacao)
```

Conversão de taxa **efetiva anual** para **efetiva mensal**:

```text
i_m = (1 + i_a)^(1/12) - 1
```

Para taxa **nominal anual com capitalização mensal**, `i_m = i_nominal_anual / 12`. Taxa efetiva mensal é utilizada diretamente. Outras convenções são rejeitadas até terem suporte explícito. Não reaproveitar valor nominal como efetivo.

**Atenção:** não tratar taxa nominal anual como efetiva automaticamente; não confundir parcela base com **CET**, não prometer elegibilidade, e não simular seguros/TR reais sem fontes contratuais verificadas.

### Contrato de intercâmbio e persistência

Os valores em centavos são strings inteiras no DTO JSON. O motor valida e converte para sua representação numérica interna; `bigint` não atravessa diretamente armazenamento, URL ou exportação. A estratégia interna será registrada na Etapa 0, com evidência de precisão e custo de bundle, antes da implementação do motor.

```ts
export type Cents = string; // inteiro não negativo, validado; ex.: '30000000'
export type AmortizationSystem = 'SAC' | 'PRICE';
export type RateInput =
  | { kind: 'effective-monthly'; value: string }
  | { kind: 'effective-annual'; value: string }
  | { kind: 'nominal-annual'; value: string; compoundsPerYear: 12 };

export interface FinancingInputDto {
  schemaVersion: 1;
  propertyPriceCents: Cents;
  downPaymentCents: Cents;
  rate: RateInput; // fração decimal; '0.12' representa 12%, valor ilustrativo
  termMonths: number;
  system: AmortizationSystem;
}
export interface InstallmentDto {
  number: number;
  interestCents: Cents;
  principalCents: Cents;
  basePaymentCents: Cents; // amortização + juros; sem encargos externos
  remainingBalanceCents: Cents;
}
export interface FinancingResultDto {
  engineVersion: string;
  roundingPolicy: 'half-up-per-installment-v1';
  principalCents: Cents;
  effectiveMonthlyRate: string;
  installments: InstallmentDto[];
  totalInterestCents: Cents;
  totalBasePaymentsCents: Cents;
  assumptions: string[];
  warnings: string[];
}
```

### Política numérica e temporal

- Taxas/potências: pelo menos 30 algarismos significativos na estratégia decimal escolhida; não arredondar a taxa convertida ao percentual mostrado na UI.
- Juros de cada mês: aplicar a taxa ao saldo anterior em centavos e arredondar ao centavo por `half-up`.
- SAC: dividir o principal pelo prazo, arredondar a amortização regular e limitar ao saldo restante; a última parcela liquida o residual. Em saldos muito pequenos, admite-se liquidação antecipada e parcelas posteriores zeradas, com aviso.
- PRICE: calcular a parcela base regular com precisão decimal, arredondar ao centavo e derivar a amortização pela diferença para os juros arredondados, limitada ao saldo restante. A última parcela ajusta o residual; liquidação antecipada por centavos gera parcelas posteriores zeradas e aviso. Se o arredondamento impedir amortização positiva com saldo aberto, retornar erro específico para a combinação de valor/taxa/prazo, sem saldo negativo ou amortização negativa oculta.
- Entrada de 100%: resultado válido com principal e totais zerados e cronograma vazio; nenhum encargo externo é presumido.
- O núcleo usa número do período, sem calendário bancário, dias úteis ou cálculo diário. Data da simulação e fonte são acrescentadas pela aplicação, preservando funções puras.

### Critérios de aceite

- SAC e PRICE reproduzem fixtures independentes com a mesma convenção, com diferença máxima de 1 centavo por componente/parcela; reconciliação interna é exata em centavos.
- Taxa zero, principal zero, limites de prazo, valores muito pequenos, entrada inválida e taxas inválidas têm resultado/erro documentado.
- Saldo final zerado; soma amortizações igual ao principal conforme política de centavos.
- Juros, amortização e total das parcelas base aparecem separados; seguros, tarifas e correção aparecem como excluídos, nunca como zero confirmado.
- Resultado mostra data/versão/premissas e exclusões; não se anuncia como CET bancário.
- Integração ao imóvel preserva edição manual.
- Uma alteração inválida retira o resultado atual ou o marca explicitamente como resultado anterior; nunca mantém uma conta antiga como se fosse válida para a nova entrada.

## 6. Módulo B — custo total da aquisição

### Substituição da estimativa existente

Extrair a responsabilidade do computed `custoAquisicao` de `DetalhePage.vue` para o núcleo compartilhado. O detalhe e `/ferramentas/custo-total` devem consumir o mesmo contrato. As hipóteses atuais de 3% e 2% não se tornam taxas oficiais: primeiro explicitá-las como hipóteses editáveis e, na nova ferramenta, exigir valor/hipótese informada ou manter o item desconhecido.

### Campos

Preço efetivo de compra, eventual comissão (aplicabilidade depende da modalidade), ITBI, emolumentos/cartório, registro, honorários, débitos de condomínio/IPTU, despesas com documentação, desocupação, reforma, deslocamento e contingência. Todo custo possui `valor`, `origem`, `confiança`, `competência` e `observações`.

### Contrato de um item de custo

- `id`, categoria, rótulo, fonte e data de referência identificam a premissa.
- `status`: `confirmed`, `estimated`, `unknown` ou `not-applicable`.
- `amountCents`: string inteira não negativa em valores confirmados/estimados; `null` em desconhecidos/não aplicáveis. Zero só é valor conhecido quando explicitamente informado.
- Se a entrada é percentual, registrar a taxa e a base escolhida, além do valor derivado; a base não é inferida de uma regra municipal inexistente.
- `period`: mês do desembolso ou recorrência mensal; `observations` e confiança qualitativa são opcionais. Confiança não altera o valor nem converte estimativa em confirmação.
- Um item pertence a uma única categoria econômica. Dívida anterior à compra e despesa mensal posterior são itens distintos; seguros do financiamento não se repetem nos custos de manutenção.

### Modelo

```text
SubtotalAquisição = PreçoCompra + SomaDosCustosConhecidosDeAquisição
CompletoNoEscopo = nenhum item aplicável está desconhecido
```

O subtotal inclui valores confirmados e estimados e expõe os dois grupos. Se houver desconhecidos, apresentar **subtotal informado — estimativa incompleta** e a lista de itens pendentes. Mesmo com todos os campos preenchidos, o resultado é **total estimado no escopo declarado**, não garantia de ausência de passivos.

Manutenção e juros pertencem ao horizonte de investimento, na seção 7; não ampliar o total de aquisição silenciosamente. Capital inicial de uma compra financiada usa entrada e despesas pagas na compra; o custo econômico do imóvel continua considerando o preço integral.

Verificar a base tributável e a alíquota de ITBI municipal, as regras da venda e a responsabilidade por débitos **caso a caso**. É incorreto aplicar alíquota universal como se fosse tributo confirmado.

### UX

Apresentar **Confirmado / Estimado / Desconhecido / Não aplicável** ao lado de cada custo. Campos desconhecidos não devem ser silenciosamente zerados; gerar aviso sobre possível subestimação do total.

### Critérios de aceite

- A página do imóvel e a ferramenta usam um único motor; a fórmula fixa anterior deixa de ser executada após a migração.
- Desconhecido, zero informado e não aplicável permanecem distintos após edição, impressão e serialização.
- Taxas e bases informadas são reproduzíveis; nenhum município recebe alíquota universal presumida.
- Mudanças de financiamento não duplicam preço, entrada ou despesas; custos recorrentes não entram na aquisição.

## 7. Módulo C — viabilidade e ROI

### Primeira estratégia: revenda

Entregar revenda à vista e financiada sobre os módulos A/B. Moradia (orçamento e capacidade de pagamento) e renda (aluguel, vacância e rendimento líquido) ficam em contratos posteriores. Não adaptar as métricas de revenda para essas estratégias apenas trocando rótulos.

### Calendário do cenário

- `t = 0`: compra, entrada ou preço à vista, e despesas alocadas ao momento da compra.
- `t = 1..k`: parcelas e despesas no fim de cada mês; `k` é inteiro de 1 a 600. Reforma e despesas extraordinárias podem ser alocadas em meses específicos.
- Itens com desembolso após a venda exigem ajuste explícito de prazo ou tratamento em outra versão do modelo; não ignorar despesas fora do horizonte silenciosamente.
- Em `t = k`, pagar primeiro a parcela daquele mês, se ainda existir; depois registrar a venda, despesas da venda, imposto e quitação do saldo remanescente. O saldo usado é o posterior à parcela `k`, ou zero se o prazo do financiamento terminou.
- Sem cálculo diário, amortização antecipada parcial, aluguel durante a obra ou refinanciamento nesta entrega. Registrar essa convenção no relatório; outras datas de quitação demandam modelo próprio.
- Seguros/tarifas mensais podem ser hipóteses constantes manuais, separadas dos juros e marcadas como estimadas. MIP/DFI contratuais não são calculados pelo motor básico.

### Definição das métricas

```text
ReceitaLiquidaVenda = PrecoVenda - DespesasVenda - ImpostoInformado
CustoEconomico = PrecoCompra + DespesasAquisicao + Reforma/Desocupacao
               + Manutencao + JurosPagosAteVenda + EncargosInformados
LucroLiquidoEstimado = ReceitaLiquidaVenda - CustoEconomico

SaidasCapitalProprio = EntradaOuPrecoAVista + DespesasAquisicao
                    + Reforma/Desocupacao + Manutencao
                    + ParcelasPagasAteVenda + EncargosInformados
RecebimentoFinal = ReceitaLiquidaVenda - SaldoDevedorNaVenda
ResultadoDeCaixa = RecebimentoFinal - SaidasCapitalProprio
ROI_no_periodo = ResultadoDeCaixa / SaidasCapitalProprio * 100
```

Nas fórmulas, `DespesasAquisicao` exclui preço, reforma/desocupação, manutenção e encargos financeiros, que aparecem em linhas próprias. O módulo B continua organizando todos os itens, mas o investimento os agrupa por categoria sem repetir valores.

Nessa convenção, despesas de venda e quitação reduzem o recebimento final; não entram novamente no denominador do ROI. Se o recebimento final for negativo, mostrar o aporte adicional de fechamento. O ROI é uma métrica sobre os desembolsos anteriores à saída, não sobre o capital máximo requerido nem retorno anualizado.

**Reconciliação obrigatória:** `LucroLiquidoEstimado = ResultadoDeCaixa`, em centavos, para o mesmo conjunto completo de premissas. Preço integral entra no custo econômico; entrada, parcelas e quitação representam a compra no caixa. Não somar preço integral e amortizações como custos econômicos independentes.

- **Desembolso inicial:** saída efetiva em `t = 0`.
- **Capital próprio desembolsado antes da saída:** denominador explicitado acima, com composição exibida.
- **Necessidade máxima de caixa:** maior déficit acumulado no calendário de entradas/saídas, incluindo aporte de fechamento quando necessário; ordenar a venda e a quitação conforme a convenção declarada, sem presumir crédito-ponte.
- **Margem líquida:** resultado líquido dividido pelo preço de venda bruto, quando este for positivo.
- **Ponto de equilíbrio:** preço de venda que zera o resultado nas premissas fixadas; considerar despesas percentuais de venda. Não retornar valor finito se a configuração não permitir solução. Com imposto informado fixo, declarar que o equilíbrio depende dessa hipótese tributária.
- Denominador zero gera métrica indisponível, não infinito. Custos desconhecidos geram resultados parciais identificados; não habilitar rótulo de investimento aprovado ou meta atingida.

**Exemplo didático de reconciliação, com valores agregados e sem regra tributária:** compra de R$ 100 mil, entrada de R$ 20 mil, despesas de aquisição de R$ 10 mil, manutenção de R$ 2 mil, juros pagos de R$ 5 mil e amortização paga de R$ 8 mil. O empréstimo inicial é R$ 80 mil, restando R$ 72 mil. Venda de R$ 150 mil e despesas de venda de R$ 9 mil, com imposto explicitamente informado como zero para este exemplo: lucro econômico = 150 − 9 − 100 − 10 − 2 − 5 = R$ 24 mil; caixa = (150 − 9 − 72) − (20 + 10 + 2 + 5 + 8) = R$ 24 mil. O denominador do ROI é R$ 45 mil, resultando em aproximadamente 53,33% no período. Isso testa a composição de caixa; não é fixture de taxa/prazo nem exemplo de rentabilidade esperada.

### Cenários

- Otimista, base e pessimista, definidos por parâmetros, não como garantias.
- Variar preço de revenda, meses até venda, valor de reforma, passivos, financiamento, ocupação e imposto.
- Exibir as métricas definidas acima e os parâmetros que levam a resultado negativo. O cenário base é copiado explicitamente para os demais; nenhum passivo desconhecido vira zero na cópia.
- Para comparações temporalmente diferentes, oferecer TIR/XIRR apenas após motor de fluxo de caixa validado; ROI simples não substitui custo de oportunidade nem rentabilidade anualizada.

### Imposto sobre ganho de capital

Separar `lucro econômico` de `ganho tributável`. Não fixar uma taxa geral sem considerar natureza do vendedor, legislação atual, custo fiscal, benfeitorias aceitas, despesas computáveis e hipóteses de isenção. Se não houver dados, deixar o imposto em campo parametrizável com aviso; encaminhar à orientação oficial da Receita Federal.

### Critérios de aceite

- Compras à vista e financiadas reconciliam resultado econômico, caixa e saldo devedor exatamente em centavos.
- Cobrir venda no primeiro mês, antes do fim do contrato, no último mês e após o financiamento terminar; imposto desconhecido torna o resultado parcial.
- Uma venda insuficiente para a quitação mostra aporte adicional e necessidade de caixa, sem mascarar o déficit.
- Cenários negativos são suportados sem mascarar prejuízos.
- Valores desconhecidos são destacados.
- Impressão e JSON exportado incluem premissas, estados desconhecidos, snapshot, limitações, data, versão do motor e versão do formato. PDF gerado por biblioteca é opcional posterior; impressão do navegador atende esta entrega.

## 8. Módulo D — blog, conteúdo educativo e GEO/SEO

### Estratégia

**Evoluir os guias existentes:** `frontend/src/data/articles.ts` contém metadados; `frontend/src/pages/guia/conteudo/*.vue` contém o corpo dos 30 artigos. Preservar `/guias` e `/guias/:slug`, datas, FAQs e relações. Adicionar fontes específicas e links para as ferramentas disponíveis; corrigir explicações incompatíveis com o produto antes de produzir novos artigos.

A revisão editorial dos artigos de Score, custos e financiamento acompanha as respectivas correções/funcionalidades. A migração do modelo editorial é uma entrega técnica separada: um catálogo validado deve servir ao frontend, ao prerender e ao sitemap, substituindo a extração por regex e a execução do array TypeScript. Migrar primeiro um artigo estático e um regional dinâmico; conferir conteúdo visível antes e depois do JavaScript.

Markdown com frontmatter pode ser adotado para artigos estáticos quando simplificar a edição. Preservar componentes Vue e blocos regionais quando necessários; não exigir a migração dos 30 artigos para liberar as ferramentas. Redirecionamentos 301 ficam no hosting, com correspondência no router, apenas para mudanças de URL deliberadas. CMS não entra sem demanda editorial comprovada.

### Metadados dos artigos

```ts
interface Article {
  slug: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  author: string;
  datePublished: string;
  dateModified: string;
  reviewedAt?: string;
  reviewer?: string;
  sourceUrls: string[];
  relatedTools: string[];
  related: string[];
  faq?: { question: string; answer: string }[];
  contentRef: string; // referência validada a conteúdo estático ou componente
}
```

Manter os nomes atuais de datas, relacionados e FAQ para reduzir a migração. Campos novos podem ser opcionais durante a transição; a publicação de conteúdo revisado exige fontes e vínculos válidos. O catálogo gerado falha no build se houver slug duplicado, referência inexistente, data inválida ou ferramenta relacionada ainda indisponível.

### Pilares editoriais

1. **Comprar da Caixa:** modalidades, elegibilidade, FGTS, financiamento, leilão e venda direta.
2. **Viabilidade:** SAC x PRICE, aquisição, ROI, cálculo de lance máximo e revenda.
3. **Riscos e documentos:** matrícula, edital, ocupação, débitos, tributação e golpes.
4. **Mercado regional:** análises baseadas em dados comprovados, com amostras, datas e metodologia.

### Plano de artigos prioritários

| Título | Conversão contextual |
|---|---|
| Como financiar imóvel da Caixa | Simulador de financiamento |
| SAC x PRICE: diferença real | Comparador de amortização |
| Custos além do preço anunciado | Custo total |
| Como calcular ROI de um imóvel | Viabilidade |
| Imóvel ocupado: custos e incertezas | Simulador de cenários |
| Como avaliar o desconto anunciado | Score e análise |
| Preço por m²: limitações e usos | Comparação regional |
| Como ler o edital | Checklist |
| O que consultar na matrícula | Análise documental futura |
| Quanto custa vender um imóvel | Cálculo de revenda |

**Antes de produzir conteúdo:** comparar a lista com artigos existentes e revisar primeiro o que já está publicado. Toda afirmação jurídica/financeira deve ter fontes oficiais atualizadas; conteúdo de IA passa por revisão humana.

### SEO e descoberta por assistentes

- Pré-renderizar páginas de artigos, ferramentas, localidades e imóveis selecionados.
- Titles/descriptions únicos; canonical; `Article`/`BlogPosting`, `BreadcrumbList`, `WebPage`, `Organization` e `FAQPage` apenas quando aplicáveis, com propriedades fiéis ao conteúdo visível.
- Sitemap com datas reais de alteração significativa do conteúdo, não a data de qualquer build; omitir `lastmod` quando a informação não for confiável. Seguir a [orientação do Google](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- Links internos artigo ↔ ferramenta ↔ imóvel; testes da fonte editorial compartilhada preservam FAQs e conteúdo regional.
- Robustez para robôs: HTML útil antes da montagem do Vue, links navegáveis e robots configurado conscientemente. O frontend atual usa `createApp`, não hidratação SSR; não prometer reutilização do DOM pré-renderizado.
- Mostrar origem dos dados, atualização, método do Score e limitações.
- Não tratar `llms.txt` ou dados estruturados como garantia de citação em respostas de IA.
- Monitorar Search Console, indexação, logs de bot e referências `chatgpt.com`/outros assistentes quando houver referrer.
- O build auditado gera 19.117 arquivos. Definir orçamento de arquivos, duração e tamanho de build; revisar a seleção de imóveis pré-renderizados antes de ampliar localidades, relatórios ou arquivos históricos públicos.

## 9. Módulo E — inteligência imobiliária diferenciadora

### Histórico de preços

Começar a captura após validar a coleta, independentemente da data de entrega da interface. Cada observação contém `collectionId`, `propertyId`, `uf`, `observedAt`, `price`, `catalogPresence`, `discount`, `source`, `sourceUpdatedAt` quando disponível e hash dos campos de negócio. `sourceUpdatedAt` desconhecido continua `null`; data de geocodificação ou build não equivale a atualização da fonte.

Inicialmente registrar mudanças compactas versionadas e checkpoints, com volume/retenção documentados antes da ativação. Hash de preço/modalidade não inclui lat/lng: enriquecimento geográfico não cria nova observação de preço. O histórico durável deve permitir reconstruir os snapshots referenciados pelas simulações; artefato temporário de CI não é a única cópia.

Só comparar observações de coletas completas e aceitas. Ausência em uma coleta válida é **não observado nesta coleta**, nunca **vendido**. Ausência em coleta falha não muda presença nem disponibilidade. A interface mostra período realmente observado, origem, lacunas e reaparecimentos; não inventar histórico anterior.

### Alertas e comparação

- Alertas enviados por UF/cidade/bairro, valor, modalidade, financiamento, área e desconto são avaliação posterior: definir canal, consentimento, frequência, descadastro e custo operacional. Favoritos locais e captação de leads não constituem serviço de notificações nem autenticação.
- Comparação de 2–3 imóveis por Score, preço/m², custos totais, capital requerido e risco desconhecido.
- Score explicável: extrair cálculo puro que retorne nota, máximo teórico, fatores e versão. Na base confiável, preservar os pontos atuais e declarar máximo 91; a escala normalizada 0–100 só pode entrar com mudança explícita de versão e avaliação dos efeitos nos rankings/faixas.
- A referência padrão do Score será a média de preços válidos da UF do imóvel no mesmo dataset, compartilhada entre radar e detalhe. Filtros do radar não mudam a nota. Documentar essa mudança de contexto e seus efeitos; não misturar com ranking social nem transformar Score em indicador de risco jurídico.

### Calculadora de lance máximo

Definir teto baseado no preço de saída pretendido, todos os custos conhecidos, custo do capital e retorno mínimo desejado. Resultado é uma simulação e nunca uma recomendação garantida.

### Relatórios

Impressão com identificação do imóvel, data do snapshot, URL de origem, premissas, planilha resumida, riscos desconhecidos e versões. Exportação JSON é opt-in e exige validação de formato, limites e versão na importação. PDF dedicado e sincronização entre dispositivos ficam para avaliação posterior.

## 10. Módulo F — análise de matrícula (fase posterior)

**Não iniciar aqui.** Recurso de maior complexidade e risco: documentos privados, possíveis dados pessoais, OCR quando necessário, identificação de registros e interpretação jurídica não determinística.

### Escopo candidato para avaliação posterior

1. Upload local ou processamento seguro com política de retenção explícita.
2. Extrair e organizar texto, páginas e trechos citáveis.
3. Checklist assistido: titularidade, averbações, ônus, penhoras, usufruto e inconsistências; **sem afirmar automaticamente a situação jurídica completa**.
4. Encaminhar pontos relevantes para advogado/especialista e consulta a fontes oficiais.
5. Logs mínimos, exclusão dos arquivos após uso quando previsto, controles de acesso e proteção de dados.

Sem suporte documental confiável, não apresentar “matrícula aprovada”, “risco zero” ou parecer jurídico automatizado.

## 11. Dados, integrações e operação

- Preservar pipeline atual de CSV/arquivos da Caixa → normalização → JSON por UF → frontend.
- Baixar cada execução em staging isolado, registrar sucesso/falha por UF e rejeitar CSV malformado; arquivo residual de execução anterior não comprova download atual.
- Na primeira política de publicação, exigir as 27 UFs processadas e validadas na mesma coleta. Em falha, preservar integralmente o último dataset aceito e publicar estado operacional de atraso/erro. Publicação parcial por UF só entra com contrato próprio, datas individuais e consumidores preparados.
- Validar todos os registros, IDs únicos, UF correspondente, tipos, preços finitos, campos obrigatórios e consistência entre arquivos, totais e manifesto. Variações anormais de volume bloqueiam publicação até revisão; limites iniciais são definidos a partir do baseline e registrados na Etapa 0.
- Promover JSONs e manifesto/metadados juntos, somente após validação, com `collectionId`, `schemaVersion`, início/fim da coleta e resultados por UF. Manter fonte atualizada separada de instante observado e de enriquecimento geográfico.
- Catalogar esquema dos dados e garantir IDs estáveis de imóvel; documentar mudanças de campo.
- Investigar incrementalmente atualização diária, considerando disponibilidade da fonte, limites, custos do CI e falhas temporárias; evitar prometer frescor que não pode ser comprovado.
- Versionar tabelas de taxas e regras regionais com `effectiveFrom`, fonte e revisão; separar hipótese do usuário de dados oficiais.
- Implementar invalidação e fallback se dataset atrasar.
- Preservar a cópia anterior em fallback com aviso de defasagem; erro de carregamento não deve aparecer como catálogo comprovadamente vazio. Expor idade real da coleta aceita, não apenas sua frequência agendada.
- Criar testes de schema e qualidade no CI; publicar métricas de quantidade de registros, duplicatas, campos ausentes e data real da extração.
- APIs externas somente quando forem realmente necessárias e tiverem licença/termos compatíveis. Priorizar fontes oficiais Caixa, Receita Federal, municípios e órgãos de registro, verificando disponibilidade e termos no momento de implementar.
- Enriquecimento geográfico deve registrar origem, instante e nível de precisão (`address`, `neighborhood`, `city` ou `unknown`). `address` exige fonte que sustente essa precisão; coordenadas legadas sem evidência continuam aproximadas e não recebem precisão retroativa inferida.
- Falha de geocodificação não exclui imóvel do catálogo. Validar lat/lng finitos e intervalos geográficos; contabilizar cobertura separada de qualidade/precisão. Mudanças de lat/lng não alteram o histórico de preço.

## 12. Segurança, privacidade e conformidade

- Não persistir CPF, renda ou documentos por padrão no browser ou telemetria.
- Reutilizar `services/analytics.ts` e a convenção existente: `imovue_financing_calculated`, `imovue_viability_calculated`, `imovue_article_tool_clicked` e o atual `imovue_official_click`. Limitar parâmetros a versão, ferramenta, resultado/erro codificado, sistema e referência pública do imóvel; não enviar premissas financeiras, textos livres ou documentos. Essa restrição minimiza coleta e não constitui garantia de anonimato.
- Filtrar por allowlist `page_path`, `page_location` e `page_referrer` em navegações internas; evitar query/fragmento de cenário em URLs reportadas. Conferir também o pageview inicial e a configuração externa do GTM/GA4 antes de disponibilizar qualquer compartilhamento parametrizado.
- Na ampliação financeira, a URL pública das ferramentas contém somente seu caminho e referência do imóvel/UF; as URLs do Explorer podem conter filtros públicos validados, conforme a seção 13. Arquivos completos e armazenamento local são escolhas explícitas do usuário, com opção de excluir e sem CPF/renda/documentos. Canonical das ferramentas aponta para a rota limpa.
- Validar entradas no cliente e no endpoint de leads já existente; qualquer novo endpoint exige validação própria no servidor.
- Escape/sanitização de Markdown e campos importados; evitar HTML arbitrário sem sanitização.
- Não expor segredos em `VITE_*` ou arquivos públicos do repositório.
- Avisar que simulações não são propostas da Caixa nem análise jurídica, tributária ou financeira individualizada.
- Respeitar LGPD no Brasil: minimização, finalidade, retenção e direitos do titular quando houver coleta de dados pessoais.
- No mapa, dados importados não entram em HTML de popup sem escape; preferir painel Vue com interpolação segura. URL de detalhe usa `/imovel/:numero`, ID validado e referência da UF.
- Exploração inicial não solicita geolocalização do usuário; eventos não coletam coordenadas da câmera, trajetória de navegação nem localização pessoal. Antes de ampliar provedores/camadas, verificar políticas de uso e privacidade dos serviços de mapas.

## 13. Redesign de UX/UI e mapa como eixo de exploração

### Objetivo e princípios de experiência

Redesenhar a jornada **Brasil → estado → cidade/bairro → imóvel → custos/cenários → fonte oficial**. O mapa é a entrada principal de descoberta; lista e busca textual permitem chegar ao mesmo resultado e oferecem a alternativa acessível. Preservar identidade Imovue e stack Vue/Tailwind/Leaflet, consolidando padrões visuais em vez de adicionar um segundo kit de interface.

O redesign cobre home, navegação, resultados, mapa, cards, detalhe e entrada das ferramentas. Definir hierarquia de títulos, tipografia, contraste, espaçamento, densidade dos cards, botões, chips de filtros, estados de carregamento/erro/vazio e seleção. Preço, origem, atualização e limitações devem ser legíveis; anúncio/afiliado não deve bloquear mapa, filtros ou ações do imóvel.

### Entrada nacional e navegação progressiva

- Sem região escolhida, abrir visão do Brasil com resumos por UF, em vez de selecionar automaticamente a primeira UF do manifesto. Resumos informam oferta observada, quantidade com localização, desconto sobre avaliação e data; não mostram todos os pins nacionais na primeira carga.
- Selecionar UF aproxima a região e oferece resumo por cidade; selecionar cidade abre clusters e a lista correspondente. Em bairro/zoom maior, mostrar agrupamentos ou imóveis individuais conforme o volume e a precisão real dos dados.
- Preservar breadcrumb geográfico e ação de voltar ao nível anterior. Imóveis com ponto de bairro/cidade compartilhado continuam agrupados com explicação; zoom não converte aproximação em endereço exato.
- Resumos nacionais gerais permanecem identificados como gerais até haver índice/agregações que suportem os filtros ativos. Ao selecionar região, os filtros de imóveis atualizam seu conjunto completo; não aplicar filtros só aos registros já renderizados.
- O primeiro desenho visual compara duas entradas na home: “Buscar imóveis” e “Explorar no mapa”. Medir qual gera seleções úteis, detalhes, favoritos e saídas oficiais; se o volume permitir, testar variantes mantendo público, período e definição de eventos comparáveis.

### Jornada principal

```mermaid
flowchart LR
  A[Home: Brasil ou busca] --> N[Estado e cidade]
  N --> B[Busca e filtros compartilhados]
  B --> C[Exploração por lista e mapa]
  C --> D[Painel do imóvel selecionado]
  D --> E[Detalhe e favoritos]
  D --> F[Ferramentas disponíveis]
  E --> F
  F --> G[Custos e cenários]
  G --> H[Anúncio oficial]
  E --> H
  E --> C
```

### Casos de uso do redesign

| UC | Ação do usuário | Resultado esperado | Entrega |
|---|---|---|---|
| UX-01 — Descobrir | Explorar Brasil ou buscar região na home | Passar por UF/cidade até imóveis, com resumos gerais e cobertura identificados, sem UF inicial arbitrária | 0c |
| UX-02 — Alternar | Passar da lista ao mapa e voltar | Preservar UF, filtros e ordenação; representar a mesma pesquisa, explicitando imóveis sem coordenadas | 0c |
| UX-03 — Explorar região | Mover/zoomar com “Atualizar ao mover” ligado, ou aplicar área manualmente | Atualizar lista após concluir o gesto; mostrar área/contagem e manter opção de pausar busca automática | 0c |
| UX-04 — Selecionar | Selecionar marcador, grupo ou card | Destacar seleção correspondente, abrir painel com dados/precisão e permitir favoritar ou abrir detalhe | 0c |
| UX-05 — Analisar | Abrir aquisição/financiamento a partir da seleção | Pré-preencher somente dados conhecidos e retornar ao mesmo contexto de exploração; CTAs seguem regras de financiamento | 1 |
| UX-06 — Comparar | Selecionar 2–3 imóveis na exploração | Abrir comparação com referências/versões e preservar a seleção ao retornar ao mapa | 4 |
| UX-07 — Explorar sem mapa | Usar lista, teclado ou leitor de tela; buscar imóvel sem coordenadas | Acessar os mesmos dados e ferramentas sem depender de tile, gesto, marcador ou coordenada | 0c/1 |
| UX-08 — Delimitar | Desenhar polígono, escolher regiões não contíguas ou definir raio | Aplicar uma seleção espacial validada e editável, sem perder filtros e sem prometer endereço exato | 0d |
| UX-09 — Ler os dados | Alternar Oportunidades/Descontos e, depois, Preço por m²/Concentração | Mostrar legenda, população, dados ausentes, metodologia e escala adequadas ao modo | 0c/0d |
| UX-10 — Retomar pesquisa | Salvar filtros/região localmente e abrir depois | Restaurar a pesquisa versionada com data e aviso de que imóveis podem ter mudado; salvar não envia notificações | 0d |

Recortes automáticos/manuais e desenhos filtram coordenadas disponíveis, que podem ser aproximadas. Não substituem confirmação de localização física nem limites oficiais de bairro.

### Home, páginas regionais e navegação

- Oferecer “Explorar no mapa” com destaque principal e “Buscar imóveis” como caminho textual complementar, além dos acessos por UF/cidade. Guardar preferência de visualização de modo explícito, sem solicitar localização pessoal.
- Organizar navegação em exploração, ferramentas disponíveis, radar, guias e favoritos. Preservar acesso direto a `/imoveis`, `/mapa`, páginas de estado/cidade e detalhe; redesign não exige migrar todas as URLs para uma rota nova.
- Páginas de UF/cidade e resultados de artigos regionais incluem CTA contextual para mapa com a região pré-selecionada. As páginas editoriais/regionais continuam tendo conteúdo indexável; o mapa interativo preserva `noindex,follow` no primeiro redesign.
- Reutilizar `/estado/sc/florianopolis` e as demais páginas geográficas existentes. Exemplos de acesso funcional: `/mapa?uf=SC&cidade=Florianopolis`, `/mapa?uf=SC&scoreMin=80` e `/mapa?uf=SC&descontoMin=40`. `scoreMin` exige extensão do parser e usa a versão/escala publicada, inicialmente máximo 91; não criar rota duplicada `/imoveis/sc/florianopolis` sem necessidade de migração.
- Revisar `robots.txt`, metatag e HTML/headers servidos: para `noindex` ser lido, a URL deve poder ser rastreada. Retirar um `Disallow` conflitante só faz parte da aplicação dessa política, sem autorizar indexar combinações de filtros. Validar a rota limpa e amostras parametrizadas no hosting, com base na [documentação do Google](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
- No detalhe, oferecer “Ver nesta região” e retorno à pesquisa anterior, com filtro/seleção/câmera preservados. Entrada direta por link público funciona mesmo sem estado de sessão prévio.

### Lista e mapa integrados

- **Desktop:** mapa e lista de resultados lado a lado, com filtros/busca comuns e painel do imóvel selecionado. A lista usa paginação ou virtualização; o mapa representa todo o conjunto filtrado com coordenadas, não apenas a página atual.
- **Mobile:** alternância Lista/Mapa visível, filtros em painel e ficha do selecionado em painel inferior recolhível. Botões não devem cobrir controles, atribuição do mapa ou ação principal; considerar altura útil real do navegador e da navegação.
- Hover/foco de card destaca marcador; seleção persistente abre ficha e centraliza a localização quando houver. Selecionar marcador destaca card/painel; usuário de toque/teclado tem ação equivalente. Imóvel fora da página atual pode abrir a ficha sem montar milhares de cards. Seleção sem coordenadas continua funcionando pela lista.
- Filtros comuns: UF/cidade/bairro, tipo, preço, desconto, Score mínimo, modalidade, financiamento, ocupação, quartos/vagas e ordenação. Usar os mesmos parsers/validadores da busca; desconhecidos obedecem às regras do catálogo. Score mínimo filtra nota calculada com referência estável da UF/dataset, nunca do viewport.
- Mostrar contagens distintas: total filtrado, imóveis com posição e imóveis sem posição; com área aplicada, incluir total no recorte. “Sem posição” permanece acessível na lista e não vira “sem resultado”.
- Sem recorte por área, a lista inclui todos os imóveis filtrados. Com recorte aplicado, lista/mapa mostram as posições dentro dos mesmos limites; imóveis sem coordenadas ficam em grupo acessível separado, com indicação de que não é possível confirmar presença na área. Coordenadas aproximadas continuam identificadas como tais.
- No recorte por viewport, “Atualizar ao mover o mapa” vem ligado na exploração regional; aplicar busca em `moveend`/fim de zoom após debounce inicial de 300 ms, ajustado no teste de uso. Não atualizar a cada frame. Usuário pode pausar e usar “Buscar nesta área”; retornar a uma pesquisa salva respeita a preferência anterior.
- Desenho/raio ou regiões explícitas definem a pesquisa independentemente da câmera; movimento altera apenas o que está visível. Recentralização programática ao selecionar card não dispara uma nova pesquisa nem oculta o imóvel selecionado; uma área escolhida não é sobrescrita silenciosamente.
- Não executar `fitBounds` a cada filtro, favoritar ou seleção. Ajustar enquadramento em mudança explícita de região ou ação “Enquadrar resultados”; destacar seleção não troca escala automaticamente sem necessidade.
- Ao trocar UF, descartar apenas filtros dependentes incompatíveis, com explicação; preservar critérios independentes. Voltar do detalhe/simulador restaura o contexto anterior, em vez de reiniciar a busca.
- Filtros públicos podem usar o contrato de query existente; câmera e seleção ficam no estado de sessão para o retorno. Compartilhamento de cenário financeiro segue a seção 12 e não usa query de exploração como atalho para expor premissas.

### Marcadores, agrupamento e ficha do imóvel

- Manter clusters e preços; introduzir estados legíveis de selecionado/favoritado e legenda. Cor de desconto/Score tem texto ou símbolo equivalente, sem afirmar compra recomendada.
- A ficha contém tipo, cidade/bairro, preço, desconto sobre avaliação, área conhecida, financiamento/ocupação com desconhecidos, Score explicável, data da coleta, precisão geográfica, favoritos e link canônico para o detalhe.
- No primeiro redesign, CTAs financeiros aparecem somente quando as rotas estiverem publicadas. Após a Etapa 1, a ficha leva à aquisição e, quando aplicável, ao financiamento; viabilidade entra na Etapa 2 e comparação financeira na Etapa 4.
- Para coordenadas compartilhadas, oferecer agrupamento/lista dos imóveis naquela referência geográfica. Não deslocar pins arbitrariamente para sugerir endereços diferentes.
- “Localização aproximada do bairro/cidade” acompanha a seleção e o mapa do detalhe. Raio pode representar distância à coordenada aproximada, com esse rótulo; não mostrar distância ao endereço, rota de visita ou proximidade de escola/transporte como fato. Tempo de deslocamento, serviços próximos e geolocalização pessoal permanecem posteriores.

### Quatro modos de exploração

| Modo | Pergunta que ajuda a responder | Dados e apresentação | Prioridade |
|---|---|---|---|
| Oportunidades | Quais anúncios merecem análise primeiro? | Score versionado e explicável, com preço e dados ausentes; comparação dentro da metodologia publicada | P0 básico; P1 para agregações mais completas |
| Descontos | Onde há descontos anunciados maiores? | Percentual sobre avaliação da Caixa, base válida e data; excluir desconto inválido sem inventar zero | P0 básico |
| Preço por m² | Como preços unitários do catálogo diferem entre regiões comparáveis? | Medianas por tipo/base de área, amostra, cobertura, período e fonte; sem substituir avaliação de mercado | P2 |
| Concentração | Onde há mais oferta observada da Caixa? | Quantidades por UF/cidade/bairro e cobertura de localização; não inferir demanda ou liquidez | P2 |

O modo modifica métrica visual, legenda e resumo; os filtros permanecem compartilhados e visíveis. Nos pins, manter preço legível e permitir uma métrica secundária por vez (Score ou desconto), evitando três etiquetas sobrepostas em cada imóvel. Todos os valores aparecem na ficha. Região sem dados suficientes recebe “dados insuficientes”, sem cor de oportunidade ou valor sintético.

Preço por m² exige a mesma base de área dentro da comparação: apartamento por área privativa, terreno por área de terreno, e outras tipologias somente com convenção própria. Não misturar silenciosamente área privativa/total/terreno, como o fallback atual permite. Adotar mínimo inicial de cinco anúncios válidos por grupo para exibir mediana, identificando isso como regra operacional, não significância estatística; mostrar amostra/cobertura e reavaliar o mínimo com a distribuição real.

Concentração geográfica usa contagens por região quando a posição é aproximada; mapa de calor por coordenadas só entra após avaliar o viés causado por muitos imóveis no mesmo ponto de bairro/cidade. Não apresentar concentração de pins aproximados como concentração de endereços reais.

### Desenho, múltiplas regiões, raio e pesquisa salva

- **Polígono:** desenhar, editar, limpar e filtrar pontos pelo interior ou borda da geometria. Usar GeoJSON validado, ordem longitude/latitude, anel fechado, coordenadas finitas e sem auto-interseção. Primeiro bbox para candidatos, depois ponto no polígono.
- **Múltiplas regiões:** combinar bairros/cidades ou polígonos não contíguos por união, remover duplicatas por `numeroImovel` e mostrar a seleção no mapa/na lista. Regiões do catálogo e limites administrativos têm origens distintas; selecionar nome de bairro não implica conhecer seu limite oficial.
- **Raio:** escolher ponto de referência e distância positiva, explicitando cálculo geográfico e precisão dos imóveis. O raio filtra a coordenada disponível; centroids de cidade não sustentam “imóvel a X km do endereço”. Não depender da posição pessoal do visitante.
- **Persistência:** salvar localmente nome, filtros, modo e geometria com consentimento explícito, versão e data; oferecer renomear/excluir/exportar. Restaurar pesquisa recalcula o catálogo atual e mostra alterações/defasagem. Pesquisa salva local não exige login e não equivale a alerta enviado.
- **Limites iniciais:** até cinco regiões/polígonos, 200 vértices por polígono e 32 KiB por seleção serializada. Recusar geometrias inválidas ou maiores com mensagem clara, sem truncamento silencioso; revisar esses limites após teste no mobile.
- Compartilhar polígonos por arquivo controlado inicialmente; não colocar GeoJSON ilimitado em query. URLs curtas usam o contrato de filtros públicos; geometria completa não vai para analytics nem gera páginas indexáveis próprias.
- **Alertas futuros:** depender de coleta confiável, busca reproduzível e decisão de canal/consentimento/operação. Definir novos imóveis ou mudanças de preço por região, frequência e descadastro antes de construir envio. Ausência em coleta falha não dispara “imóvel vendido”.

### Prioridades do Explorer

| Prioridade | Entrega | Dependência principal |
|---|---|---|
| P0 | Visão nacional leve; mapa/lista sincronizados; seleção/favoritos; preço e métrica secundária; atualização ao mover com opção manual; modos básicos Oportunidades/Descontos | Etapa 0 e redesign 0c |
| P1 | Polígonos, múltiplas regiões, raio sobre coordenadas disponíveis e pesquisa salva local | Explorer P0 e seleção espacial validada; não depende dos motores financeiros |
| P2 | Preço por m², concentração, comparação de regiões e avaliação de alertas geográficos | Amostras/precisão/metodologia validadas; envio requer contrato operacional próprio |
| P3 | Tempos de deslocamento, serviços próximos e eventuais camadas adicionais | Localização adequada, fontes/serviço de roteamento, termos e custo conhecidos |

As estimativas de 2–8 dias por recurso trazidas como referência são hipóteses exploratórias, não compromisso desta proposta. Estados compartilhados, qualidade geográfica, testes mobile e serviços externos alteram o esforço; estimar após protótipo e primeiro incremento medidos, conforme a seção 14.

### Validação visual e técnica do redesign

- Produzir wireframes/protótipo da home, exploração desktop/mobile e detalhe antes de alterar a interface. Conferir os UCs com dados reais e estados de sem coordenadas, posições compartilhadas, falha de tiles e nenhum resultado; registrar ajustes de usabilidade e a solução visual escolhida.
- Registrar origem/precisão das coordenadas no pipeline; enquanto os dados legados não permitirem classificar o nível, rotular como aproximação sem precisão confirmada. A disponibilidade de um mapa não depende de endereço exato.
- Reutilizar Leaflet/markercluster e carregamento progressivo por UF/região; atualização de filtros não deve recriar mapa/câmera inteira. Descartar respostas atrasadas de pesquisas anteriores, remover listeners/mapa ao sair e chamar ajuste de tamanho ao mudar o layout.
- Pré-calcular agregados nacionais/regionais no pipeline e filtrar/renderizar por limites visíveis; carregar campos detalhados só para regiões/imóveis necessários. Quantidade de pins visíveis e quantidade total de resultados são medidas distintas, com contagem exata do conjunto filtrado.
- Avaliar índice espacial/worker/Supercluster somente se o baseline indicar bloqueio de interação ou memória acima do orçamento; não introduzir todas as alternativas antecipadamente. Uma busca multi-UF precisa controlar concorrência e identificar dataset consistente.
- Medir tempo de interação, criação/atualização de marcadores e memória numa UF pequena e na de maior volume; definir orçamento com esse baseline antes de publicar. Não carregar todas as UFs na entrada nem introduzir mapas pagos como pré-requisito.
- Operação essencial disponível por teclado/lista, foco previsível ao abrir/fechar painel e seleção indicada sem depender de cor. Falha do provedor de tiles mantém lista/painel utilizáveis, com mensagem e tentativa novamente.
- Provedor de tiles é configurável, com atribuição/caching e comportamento de falha explícitos. Respeitar a [política oficial dos tiles OSM](https://operations.osmfoundation.org/policies/tiles/); salvar uma pesquisa guarda geometria/filtros, não baixa uma cidade para uso offline nem pré-carrega todos os tiles do Brasil.

### Página de imóvel

1. Preço anunciado, desconto, localização, modalidade, fonte e última atualização.
2. Score explicável e cautelas principais.
3. CTA “Simular financiamento” para anúncio marcado como financiável; informação desconhecida recebe estado próprio e acesso à ferramenta genérica, sem presumir elegibilidade ou negativa. FGTS permanece independente e não confirmado sem fonte específica.
4. CTA “Calcular custo total”.
5. CTA “Analisar viabilidade”.
6. Artigos relevantes e link para origem oficial.
7. Mapa com precisão declarada, ação “Ver nesta região” e retorno à pesquisa anterior.

### Página de financiamento

Inputs em uma coluna no mobile; resumo em sticky panel quando couber; comparação SAC/PRICE; tabela paginada/expandível de amortização; aviso visível de que a parcela base exclui seguros, correção e tarifas. Impressão inclui entrada, taxa/convenção, prazo, cronograma e exclusões.

### Página de viabilidade

Separar “preço e compra”, “despesas”, “financiamento”, “revenda” e “cenários”. Exibir lucro/resultado de caixa reconciliados, ROI no período com denominador, desembolso inicial e necessidade máxima de caixa. Em campos desconhecidos, mostrar resultado parcial e explicar seu impacto potencial.

### Blog

Página índice por tema, busca, sumário de artigo, data da revisão, fontes e cards de ferramentas relacionadas; artigos acessíveis sem interação JavaScript.

## 14. Plano incremental de implementação

### Entregas e condições de saída

| Etapa | Resultado observável | Dependências | Condição de saída | Fora desta entrega |
|---|---|---|---|---|
| 0 — Base confiável | Catálogo diferencia desconhecidos; Score coerente entre telas; coleta validada; CI de código | Checkout e configuração de hosting/CI inventariados | Tipos/testes/build/SEO passam; teste de coleta parcial preserva dataset anterior; metodologia corresponde ao Score; resumos/geodados têm origem e versão | Novo sistema de pesos, calculadoras e notificações |
| 0b — Registro histórico | Coletas aceitas produzem observações duráveis e recuperáveis | Validação e metadados da Etapa 0 | Reexecução idempotente; falha de coleta não altera presença; geocodificação não cria preço novo; custo de retenção/volume medido | Gráficos públicos e conclusão de venda |
| 0c — Explorer P0, primeiro lançamento | Brasil → UF → cidade → imóvel; mapa/lista sincronizados; Oportunidades/Descontos básicos | Contratos/qualidade da Etapa 0 e solução visual validada; não depende dos motores financeiros nem de 0b | UCs UX-01–04/07 e modo básico de UX-09 verificados; cobertura/precisão explícitas; atualização automática/manual; teclado/fallback; carregamento progressivo medido | Cálculos novos, desenho/raio, comparação financeira, geolocalização pessoal e camadas externas |
| 0d — Evolução geográfica P1/P2 | Usuário delimita/salva regiões e explora métricas regionais com metodologia | Explorer 0c; qualidade/amostras e contrato espacial para cada recurso | UCs UX-08/10 e métricas de UX-09 validados; geometrias limitadas; persistência local; amostra/base de área/legenda explícitas | Envio automático de alertas, roteamento e dependência das calculadoras |
| 1 — Ampliação financeira | Usuário calcula SAC/PRICE e aquisição a partir do Explorer ou ferramenta genérica, sem login | Etapa 0; motores podem avançar junto ao redesign 0c; integração final usa 0c, não 0d | Fixtures financeiras reconciliadas; estimativa fixa substituída; UC UX-05 validado; exclusões/desconhecidos; SEO, mobile e impressão | Viabilidade, seguros/TR contratuais, renda/idade, tabelas regionais e compartilhamento de valores por URL |
| 2 — Revenda | Usuário avalia compra à vista/financiada, compara três cenários e imprime/exporta estudo | Motores e integração da Etapa 1 | Caixa/lucro/saldo reconciliados; ROI e necessidade de caixa definidos; prejuízo e aporte final visíveis; JSON validado e versionado | Moradia, aluguel, TIR/XIRR, amortização extraordinária e PDF dedicado |
| 3 — Conteúdo compartilhado | Frontend, prerender e sitemap consomem catálogo editorial validado | Etapa 0; links para ferramentas dependem das rotas publicadas | Slugs/datas/FAQs/relacionados preservados; um guia estático e um regional validados na migração; revisão dos artigos relevantes concluída | CMS ou migração obrigatória de todo conteúdo para Markdown |
| 4 — Histórico e comparação | Usuário vê preços realmente observados e compara 2–3 imóveis selecionados na lista/mapa | Etapas 0b/0c; histórico acumulado; módulos A/B/C disponíveis | UC UX-06 validado; lacunas e fontes visíveis; custos/comparações usam mesma metodologia e versões; orçamento de build respeitado | Alertas enviados, preço de mercado garantido e histórico anterior inventado |
| 5 — Avaliações posteriores | Decisão documentada de viabilidade e escopo por recurso | Evidências de uso e necessidades identificadas nas entregas anteriores | Cada recurso tem objetivo, modelo, fontes, operação, custo e riscos definidos antes de implementação | Compromisso antecipado de implementar todos os recursos descritos |

Correções editoriais que acompanham Score, aquisição e financiamento entram nas Etapas 0/1; a Etapa 3 reorganiza sua fonte técnica. Não esperar a migração editorial para corrigir afirmações incompatíveis com a aplicação. A Etapa 0b começa assim que a coleta estiver confiável, sem bloquear o lançamento das calculadoras.

O redesign 0c pode ser publicado antes dos cálculos, dando valor imediato ao mapa. A implementação dos motores não depende dos novos componentes de exploração; sua integração final inclui seleção → ferramenta → retorno. Tratar exploração e cálculos como incrementos próprios, evitando um único PR de redesign mais motores.

Priorizar comercialmente a publicação do Explorer 0c e medir a primeira jornada antes de comprometer calendário com novas ferramentas. Polígonos/modos avançados da Etapa 0d e motores financeiros têm planos independentes; dados de uso orientam a ordem após o P0, sem transformar o polígono em bloqueio da calculadora ou vice-versa.

### Estimativas e responsáveis

As faixas da revisão anterior não são um calendário aprovado: agrupavam aquisição, três estratégias de investimento, relatórios, histórico e notificações com complexidades diferentes. Reestimar cada PR após a Etapa 0, usando o escopo delimitado acima e o tempo observado na primeira entrega. Registrar esforço técnico, revisão especializada e dependências externas separadamente.

Redesign acrescenta protótipo, estado compartilhado, adaptação desktop/mobile, qualidade geográfica e testes de interação; estimar essa frente separadamente do cálculo financeiro.

Antes de iniciar cada entrega, registrar responsável pela implementação, responsável pela revisão de domínio e responsável pela publicação; uma pessoa pode acumular papéis. Critérios pendentes de revisão especializada impedem publicar a regra correspondente, sem impedir funcionalidades independentes já validadas.

### Sequência de PRs

| PR | Mudança principal | Dependência |
|---|---|---|
| 1. `ci/frontend-baseline` | Descoberta de testes, checagem de tipos, build/SEO e documentação de limites/rollback | Nenhuma; falhas preexistentes recebem correção identificada |
| 2. `fix/catalog-data-interpretation` | Estados de financiamento/ocupação/FGTS, erros de carga e explicação das hipóteses atuais de aquisição | PR 1 |
| 3. `refactor/score-contract` | Núcleo explicável, máximo 91, referência por UF/dataset e alinhamento editorial | PR 1; adaptador compatível com PR 2 |
| 4. `fix/data-publication` | Staging, cobertura das UFs, schema completo, metadados, precisão geográfica e resumos leves regionais/nacionais | PR 1; preservar contratos consumidos por PRs 2/3 |
| 5. `feat/property-snapshot-capture` | Observações idempotentes e histórico durável com política de volume | PR 4; interface posterior |
| 6. `refactor/exploration-state` | Filtros/Score mínimo, parsing/URL, atualização automática/manual, seleção e retorno comuns à lista/mapa | PRs 1/2/3; preservar contratos de rotas |
| 7. `feat/map-exploration` | Visão Brasil/regiões, painel sincronizado, viewport, cobertura/precisão, câmera e modos básicos Oportunidades/Descontos | PRs 3/4/6; wireframes de exploração validados |
| 8. `feat/exploration-redesign` | Home, navegação, cards, resultados desktop/mobile, SEO geográfico e medição das entradas mapa/busca | PR 7 e solução visual validada; fecha o primeiro lançamento Explorer 0c |
| 9. `refactor/financial-domain-contracts` | DTOs, validação, adaptador de imóvel e política decimal demonstrada por casos independentes | Base confiável: PRs 1–4; independente do redesign |
| 10. `feat/financing-sac-price` | Motores básicos e cronogramas reconciliados | PR 9 |
| 11. `feat/acquisition-costs` | Categorias, estados de conhecimento e núcleo compartilhado | PR 9 |
| 12. `feat/financial-tools-ui` | Rotas, integração ao detalhe/painel do mapa, retorno à exploração, remoção da fórmula fixa, impressão, SEO e analytics filtrado | PRs 8/10/11; fecha a ampliação financeira |
| 13. `feat/resale-cash-flow` | Caixa, métricas de revenda e cenários | PR 12 |
| 14. `feat/resale-reports` | Relatório imprimível e intercâmbio JSON versionado | PR 13; fecha a entrega de revenda |
| 15. `refactor/editorial-catalog` | Fonte validada comum, migração piloto e preservação de URLs/FAQs/conteúdo regional | PR 1; pode avançar independentemente das calculadoras |
| 16. `feat/guides-tool-links` | Relações estruturadas entre guias revisados, mapa regional e ferramentas disponíveis | PRs 8/12/15; correções editoriais básicas já acompanham os PRs 2/3/12 |
| 17. `feat/property-price-history` | Histórico público com origem, período observado e lacunas | PR 5 e dados acumulados |
| 18. `feat/property-comparison` | Seleção pela lista/mapa e comparação com contratos financeiros compartilhados | PRs 8/14/17 |
| 19. `feat/geographic-search` | Polígonos, múltiplas regiões, raio e pesquisas locais salvas, em incrementos revisáveis | PR 8 e precisão/contrato espacial validados; independente dos PRs financeiros |
| 20. `feat/regional-map-metrics` | Preço por m², concentração e comparação de regiões com metodologia/amostras | PRs 4/8; contrato de regiões do PR 19 quando usado; independente da comparação financeira do PR 18 |

Cada PR entrega uma mudança revisável e não precisa criar páginas/arquivos de fases posteriores. Extração de lógica e mudança de comportamento devem ser identificáveis no diff e nos testes. Não incluir migração de infraestrutura nesses PRs.

A numeração identifica itens do plano, não obriga executar todos sequencialmente: PRs 19/20 podem suceder o PR 8, conforme prioridade validada, sem esperar o PR 18. Separar desenho, seleção múltipla e raio em PRs menores se o diff impedir revisão. Alertas enviados permanecem na avaliação operacional da Etapa 5.

### CI e publicação

- Criar workflow de validação em PR/push para código frontend, scripts e conteúdo; o pipeline deve descobrir novas suítes, não executar somente `search.test.mjs`.
- Executar `npm ci`, testes, `vue-tsc --noEmit`, build e `seo:check`. Adicionar script de tipos ao `package.json`; qualquer alteração nas suítes de descoberta precisa provar que um teste financeiro novo é executado.
- Validar o pipeline Python com fixtures locais, sem depender de download real da Caixa para aprovar PR. Manter a atualização de dados agendada separada dos testes de código.
- Requerer checks em PRs de código. Confirmar a configuração do Cloudflare: build Vite bem-sucedido não substitui testes/tipos/SEO, pois o script atual não executa todos esses checks. Publicação de dados pelo bot deve consumir somente resultados previamente validados.
- Registrar o limite configurado de arquivos e orçamento de bundle/build. Não ampliar indiscriminadamente o prerender com o baseline atual de 19.117 arquivos.

### Rollback por entrega

- **Base confiável:** alterações de schema aditivas ou leitor compatível com dataset anterior; revert de código não exige desfazer snapshots aceitos. Dataset rejeitado não substitui o vigente.
- **Ferramentas:** liberar primeiro em preview; em problema, retirar os CTAs/rotas novas e restaurar o deploy anterior. Correções de fontes, desconhecidos e explicação do Score não devem depender da calculadora para permanecer válidas.
- **Persistência financeira:** manter leitura das versões publicadas ou migração explícita; formato incompatível gera aviso e opção de exportar/excluir, sem descarte silencioso.
- **Conteúdo:** preservar manifestos/rotas anteriores durante a migração; conferir canonical, redirects e sitemap no preview antes da promoção.
- **Histórico:** poder desativar a interface mantendo observações aceitas; reprocessamento é idempotente e não remove evidências anteriores.
- **Exploração:** publicar o redesign em preview e por incrementos; manter rotas públicas e contrato de filtros para que retorno ao layout anterior não descarte pesquisas. Falha de mapa mantém acesso à lista e ao detalhe.

Confirmar e documentar o mecanismo real de retorno a deploy anterior no Cloudflare durante a Etapa 0; ele não foi exercitado nesta auditoria.

## 15. Plano de testes

### Unitários financeiros

- PRICE e SAC com fixtures calculadas por referência independente, registrada com convenção e política de centavos; não gerar o esperado pelo próprio motor testado.
- Conversão de taxas efetivas anual/mensal e nominal anual com capitalização mensal; valores equivalentes produzem o mesmo cronograma dentro da tolerância declarada.
- Taxa zero, entrada de 100%, prazo inválido, taxa negativa, entrada > preço.
- Reconciliar total de amortização, juros e saldo final.
- Política de centavos e última parcela residual.
- Saldos pequenos, liquidação antecipada por centavos e configuração PRICE não amortizante após arredondamento têm comportamento definido; o motor nunca oculta principal negativo.
- Simular custos desconhecidos e inconsistências.
- Cenários de revenda com prejuízo, lucro, financiamento e liquidação.
- Reconciliar o exemplo de caixa da seção 7 e testar venda antes/depois da quitação, aporte adicional, denominador zero e saldo posterior à parcela do mês da venda.
- Casos tributários não cobertos não devem receber cálculo supostamente definitivo.

### Dados, Score e operação

- CSV incompleto/malformado, uma UF ausente, campo inválido em registro além do primeiro, duplicatas, manifesto inconsistente e falha de download bloqueiam promoção e preservam o dataset anterior.
- Reexecução da coleta aceita não duplica histórico; geocodificação não modifica preço/presença; ausência em coleta falha não remove imóveis.
- Desconhecidos de financiamento, ocupação e FGTS não recebem negativa automática; zero e desconhecido permanecem distintos.
- Score e componentes iguais no radar/detalhe para o mesmo imóvel e dataset, mesmo quando filtros mudam; teste de máximos confirma a escala publicada.
- Favoritos e simulações salvos identificam diferenças em relação ao catálogo atual sem sobrescrever a cópia anterior silenciosamente.

### Integração e interface

- Imóvel → simulador pré-preenchido → alteração → relatório.
- Home/região → busca → mapa/lista → seleção → detalhe/ferramenta → retorno com estado preservado, cobrindo os UCs da seção 13.
- Lista/mapa aplicam os mesmos filtros; marcadores não ficam limitados à página da lista. Recorte geográfico e contagens distinguem resultado, cobertura e itens sem coordenadas.
- Arrastar/zoomar atualiza a busca ao fim do gesto quando a opção automática está ligada; modo manual exige aplicar área. Centralização programática não muda pesquisa, e desenho/raio não é substituído pelo viewport. Edição de filtro não recentraliza indevidamente; troca rápida de região descarta resposta antiga.
- Pins coincidentes, coordenada aproximada, imóvel sem posição, erro de tiles e dataset vazio preservam ações acessíveis pela lista/painel.
- Validar popups/painel com strings importadas contendo HTML e IDs especiais; nenhuma execução de conteúdo arbitrário ou link legado desnecessário.
- Visão Brasil carrega resumos gerais identificados e revela UF/cidade sem todos os detalhes nacionais; resumos filtrados correspondem ao universo realmente processado.
- Polígono com borda, regiões sobrepostas/não contíguas, coordenadas inválidas, auto-interseção e excesso de vértices/tamanho; raio informa aproximação, e pesquisa salva não cria inscrição em alertas.
- Modos geográficos preservam filtros, versão do Score, base de área/amostra e desconhecidos; concentração não usa densidade artificial de coordenadas coincidentes como evidência de mercado.
- Alternância SAC/PRICE sem perda acidental de entradas.
- Estado mobile, teclado, leitores de tela e formatação BRL.
- Blog → ferramenta → listagem de imóveis.
- Query/fragmento e textos livres de entrada não aparecem nos eventos; conferir também pageview inicial e GTM em ambiente de validação.
- JSON exportado/importado preserva versões e premissas, rejeita formato desconhecido ou valores inválidos e mantém exclusão local disponível.
- Páginas pré-renderizadas contêm título, descrição, canonical, conteúdo, links e JSON-LD quando aplicável.

### Regressão

- Build, links, sitemap, catálogo por UF, busca, Score, dashboard, workflows e publicador social.
- Executar a matriz de preservação da seção 3 para os fluxos tocados; incluir chatbot, compartilhamento, CSV/XLSX, leads e posições/políticas de monetização.
- Testar favoritos com payload do formato anterior, mesmo domínio/chave e IDs preservados; falha de migração não limpa o armazenamento legado.
- Conferir rotas antigas e redirecionamentos.
- Comparar presença de conteúdo/FAQ/relacionados e dados regionais no HTML pré-renderizado e no aplicativo montado; validar catálogo editorial, não apenas metatags.
- `lastmod` não muda apenas porque houve novo build sem mudança significativa de conteúdo.
- URLs de estado/cidade permanecem indexáveis; mapa/filtros não entram no sitemap. HTML/headers de mapa permitem aplicação de `noindex`, sem confiar em `Disallow` como bloqueio de indexação.
- Checar bundles e desempenho para evitar bibliotecas grandes desnecessárias.

## 16. Observabilidade e métricas

- Sessões com visita às ferramentas; taxa de conclusão por formulário.
- Cliques de artigo → simulador; simulador → detalhe; detalhe → site oficial.
- Taxa de erro de cálculo e campos que recebem mais correções.
- Erros de extração e idade do dataset.
- Indexação e cliques orgânicos em conteúdo novo.
- Quantidade de imóveis com dados suficientes para simulação.
- Acesso à exploração por mapa, alternância Lista/Mapa, aplicação de área, seleção → detalhe/favorito/ferramenta e retorno com pesquisa preservada.
- Cobertura geográfica e distribuição por precisão; erro de tiles, atualização de marcadores e tempo até a primeira interação em desktop/mobile.
- Mesmas versões de motor/dataset acompanhando eventos operacionais; volume e lacunas do histórico; necessidade de rollback e tempo de recuperação.

Mapear os eventos novos no GTM existente e validar sua chegada ao GA4; publicar no `dataLayer` sozinho não comprova medição no destino. Definir a taxa de conclusão como cálculos válidos divididos por formulários iniciados, sem usar eventos a cada tecla como novas sessões de simulação.

Adicionar `imovue_exploration_view_changed`, `imovue_map_area_applied`, `imovue_map_property_selected` e `imovue_property_tool_clicked`, com modo, ação e referência pública do imóvel quando aplicável. Não registrar coordenadas da câmera nem texto livre, e não emitir evento a cada frame de movimento. Medir a proporção de seleções que chegam ao detalhe/ferramenta, além de visitas ao mapa; mais visitas isoladas não comprovam melhora de UX.

Nunca usar receita ou conversão como garantia; medir após colocar os recursos no ar.

## 17. Critérios finais de aceite

### Base confiável e primeiro lançamento Explorer — Etapas 0/0c

- [ ] Nenhum recurso existente foi removido sem inventário e decisão explícita.
- [ ] Matriz de preservação da seção 3 validada para os fluxos tocados, incluindo favoritos anteriores, chatbot, planilhas/leads, compartilhamento, monetização e rotas antigas.
- [ ] Mudanças intencionais de notas/contagens/custos separadas de regressões e documentadas para revisão.
- [ ] Estados desconhecidos de financiamento/ocupação/FGTS preservados nas telas e métricas.
- [ ] Home, páginas regionais e navegação têm acesso contextual ao mapa; padrões visuais e protótipo da jornada registrados.
- [ ] Visão Brasil → UF → cidade → imóvel disponível, com carregamento progressivo e resumos/cobertura/data identificados.
- [ ] Lista/mapa compartilham filtros e seleção; ida/volta do detalhe preserva pesquisa e câmera, com entrada direta funcional.
- [ ] Layout desktop com lista/mapa e mobile com alternância/painel validado; teclado/lista permitem completar a jornada.
- [ ] Cobertura e precisão geográfica explícitas; imóveis sem coordenadas e posições compartilhadas permanecem acessíveis.
- [ ] Atualização ao mover tem controle ligado/desligado, debounce e alternativa “Buscar nesta área”; câmera e seleção não entram em loop de recentralização/pesquisa.
- [ ] Modos Oportunidades/Descontos e filtro de Score mínimo usam critérios/escala publicados e legendas legíveis.
- [ ] Seleção no mapa abre dados/favoritos e preserva contexto; ferramentas só aparecem após sua publicação.
- [ ] Falhas de tiles/UF e respostas atrasadas não removem a alternativa de lista nem apresentam dados de outra pesquisa.
- [ ] Score tem escala/método publicados e componentes coerentes; filtros não alteram a referência da nota.
- [ ] Coleta incompleta ou inválida preserva o último dataset aceito; metadados identificam cobertura e idade real.
- [ ] Rotas geográficas existentes preservadas; mapa não é indexado, e a política de rastreamento permite ler `noindex`.
- [ ] Desktop/mobile/teclado/fallback e orçamento de desempenho do mapa conferidos; eventos das entradas mapa/busca verificados.
- [ ] Explorer pode ser publicado sem os motores financeiros.
- [ ] Preview validado e retorno ao deploy anterior confirmado antes da promoção; funcionalidades atuais continuam acessíveis durante a transição.

### Ampliação financeira — Etapa 1

- [ ] Cálculos financeiros desacoplados de Vue e cobertos por testes.
- [ ] SAC/PRICE coerentes com convenções de taxa e política de arredondamento documentadas.
- [ ] Parcela base e custos excluídos identificados; entrada de 100%, limites e entradas inválidas tratados.
- [ ] Aquisição usa núcleo único no detalhe/ferramenta e distingue confirmado, estimado, desconhecido e não aplicável.
- [ ] Fórmula fixa anterior substituída sem criar segundo cálculo de aquisição.
- [ ] Tributos/custos são hipóteses editáveis com base explícita; nenhum valor universal é apresentado como regra local.
- [ ] Simuladores recebem dados conhecidos do imóvel, editáveis pelo usuário.
- [ ] Impressão inclui fonte/snapshot disponível, versões, premissas e exclusões.
- [ ] URLs dos guias preservadas; artigos de Score, aquisição e financiamento compatíveis com o produto publicado.
- [ ] Novas ferramentas possuem HTML útil, canonical limpo, sitemap e metadados adequados.
- [ ] SEO compartilhado permanece consistente entre Vue e prerender.
- [ ] CI descobre novas suítes e exige testes, tipos, build, SEO e validação de dados apropriada.
- [ ] Acessibilidade, mobile e segurança validadas.
- [ ] Analytics reaproveitado, URLs filtradas e configuração externa verificada; premissas não entram na telemetria.
- [ ] Preview e mecanismo de rollback conferidos; orçamento de arquivos/bundle/build registrado.

### Revenda — Etapa 2

- [ ] Compras à vista e financiadas reconciliam resultado econômico, caixa e saldo em centavos.
- [ ] ROI, margem, desembolso inicial e necessidade máxima de caixa seguem as definições da seção 7.
- [ ] Venda insuficiente para quitar a dívida mostra aporte adicional; cenários negativos permanecem visíveis.
- [ ] Três cenários mantêm desconhecidos e explicitam diferenças de premissas.
- [ ] Imposto informado e ausência de cálculo tributário definitivo identificados; resultados incompletos não recebem aprovação automática.
- [ ] Relatório e JSON preservam fontes, versões, premissas, calendário e limitações; importação valida limites e formato.

### Evolução — Etapas 0b/3/4

- [ ] Snapshots duráveis, idempotentes e desvinculados de mudanças de geocodificação.
- [ ] Histórico mostra somente observações aceitas e não transforma ausência em venda.
- [ ] Fonte editorial única validada por frontend/prerender/sitemap, preservando FAQs e artigos dinâmicos.
- [ ] Comparação de imóveis usa versões e premissas compatíveis e respeita dados desconhecidos.
- [ ] Comparação recebe seleção de 2–3 imóveis pela lista/mapa e restaura o contexto na volta.

### Evolução geográfica — Etapa 0d

- [ ] Polígono, múltiplas regiões e raio têm validação, limites, união sem duplicatas e precisão explicitada.
- [ ] Pesquisa salva local pode ser restaurada/excluída/exportada e não se apresenta como serviço de notificações.
- [ ] Preço por m² informa tipo/base de área/amostra; concentração identifica oferta da Caixa e cobertura, sem inferir demanda.
- [ ] Comparação regional mantém mesmo período, tipo/base e método; dados insuficientes são visíveis.

Alertas enviados, estratégias de moradia/renda e análise documental têm aceite próprio após a Etapa 5; não condicionam as entregas acima.

## 18. O que não fazer agora

- Não reescrever frontend em React ou migrar para backend Java apenas para criar simuladores.
- Não instalar banco relacional ou CMS antes de existir necessidade de persistência/editoria.
- Não pagar LLM para produzir cálculos determinísticos: são fórmulas e regras versionadas.
- Não assumir que informação de anúncio equivale a preço de mercado, valor financiável ou disponibilidade atual.
- Não gerar páginas de SEO em massa sem qualidade e conteúdo útil.
- Não produzir “certificação” legal de matrícula por IA.
- Não copiar textos, branding ou código do concorrente; reproduzir somente ideias funcionais de maneira independente.

## 19. Fontes oficiais a validar na implementação

- Caixa: https://www.caixa.gov.br/ — financiamento, imóveis, condições e tabelas vigentes.
- Banco Central: https://www.bcb.gov.br/ — definições de taxas, CET e material educativo.
- Receita Federal: https://www.gov.br/receitafederal/ — ganho de capital, regras e documentação.
- Schema.org: https://schema.org/ — vocabulários estruturados.
- Google Search Central: https://developers.google.com/search — indexação, renderização e structured data.
- Google, `noindex` e rastreamento: https://developers.google.com/search/docs/crawling-indexing/block-indexing — não confundir restrição de crawling e exclusão do índice.
- OSM Foundation: https://operations.osmfoundation.org/policies/tiles/ — atribuição, caching, limites de uso e proibição de pré-download/offline nos servidores públicos.
- OpenAI SearchBot: https://platform.openai.com/docs/bots — descoberta para ChatGPT Search e controles de rastreamento.

**Atenção:** não foram incluídas taxas bancárias ou alíquotas legais fixas como se fossem universais/atuais. Confirmar valores e vigência nas fontes oficiais durante o desenvolvimento.

## 20. Primeira execução recomendada

Iniciar pela **Etapa 0, PRs 1–4**: completar apenas as pendências de inventário listadas na seção 2, estabelecer o CI, corrigir interpretações e metodologia do Score e garantir publicação de dados validada. Registrar a decisão numérica antes do PR 9. Não repetir a auditoria inteira como etapa sem entrega.

Assim que a coleta estiver confiável, iniciar **PR 5 / Etapa 0b** para acumular histórico durável. Definir e validar a experiência visual da seção 13 e executar **PRs 6–8 / Etapa 0c** como **primeiro lançamento de produto**, com descoberta nacional pelo mapa. Medir mapa → seleção → detalhe/favorito/fonte oficial e comparar as duas entradas da home antes de prometer ganho de conversão.

Após o Explorer P0, priorizar **PRs 19/20 / Etapa 0d** ou a ampliação financeira conforme uso observado e qualidade dos dados. Os **PRs 9–12** integram financiamento/aquisição ao detalhe e ao painel do mapa; os **PRs 13–14** acrescentam revenda e relatório. Essas ferramentas reutilizam a exploração sem bloquear sua primeira publicação. A fonte editorial evolui preservando `/guias` e páginas geográficas existentes.

Reestimar os PRs com essas dependências e critérios fechados. O aceite de cada entrega está na seção 17; recursos posteriores permanecem separados do calendário do primeiro lançamento.
