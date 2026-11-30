# Plano de correções da auditoria

**Objetivo:** resolver os 12 achados reproduzidos e as lacunas locais associadas da auditoria de 12/10/2026, seguindo a proposta de refatoração.

**Referências:** `AUDITORIA_PROPOSTA_REFATORACAO_2026-10-12.md` e `PROPOSTA_REFATORACAO_IMOVUE.md`, revisão 5.

**Arquitetura:** manter os motores TypeScript puros, Vue/Leaflet, catálogo estático e publicação em staging. Compartilhar resultado espacial e contexto de retorno; separar formulários de tela da representação para impressão. Nenhuma dependência de infraestrutura ou taxa legal/bancária será acrescentada.

**Restrições:** preservar as alterações locais existentes, IDs, rotas, favoritos legados e custos explicitamente informados. Trabalhar nesta branch de refatoração porque os achados incluem alterações locais ainda não commitadas. Não criar commits misturando trabalho anterior. Configuração de produção será identificada como não verificada até haver evidência real.

## 1. Financeiro e estudos

Arquivos: `domain/investment/*`, `domain/acquisition/*`, `services/calculatorStorage.ts`, componentes de calculadoras e páginas de ferramentas; suítes financeiras.

- [ ] Regressões primeiro: venda financiada abaixo da dívida (preço 100 mil, entrada 20 mil, SAC zero/10 meses, venda 50 mil no mês 1), custos em branco, JSON inválido e preservação de todas as premissas.
- [ ] Corrigir o calendário: débito de quitação no fechamento, acumulado final −50 mil no exemplo, caixa máximo 50 mil, TIR indisponível. Medir também pagamento anterior à venda.
- [ ] Preservar desconhecidos; nenhuma ausência vira zero confirmado. Novas despesas de aquisição começam desconhecidas; detalhe pode manter hipóteses legadas explicitamente estimadas. Custos temporais pertencem ao calendário com competência validada.
- [ ] Validar os três cenários, motores, snapshot e todos os overrides; não perder entradas ao importar/exportar ou tratar texto inválido como premissa base.
- [ ] Persistir imediatamente no opt-in, depois em mudanças de cenários; restaurar base, cenários e snapshot completos. Separar novo imóvel de estudo anterior e evitar sobrescrita silenciosa; permitir recuperar/exportar/excluir formato incompatível.
- [ ] Imprimir premissas, fontes, datas, versões e todas as linhas de fluxo/amortização, preservando paginação apenas na tela.
- [ ] Executar suítes financeiras, tipos e verificações de navegador.

## 2. Explorer

Arquivos: `MapaPage.vue`, `useExplorationState.ts`, domínio de exploração/espacial, pesquisas salvas e suítes correspondentes.

- [ ] Regressões primeiro: recorte vazio com lista vazia, painel mobile pela lista, contexto de câmera/área preservado, tooltip com texto importado e métrica de m².
- [ ] Unificar lista, pins, contagens e agregados pelo resultado espacial; paginar o grupo sem localização sem presumir presença na área.
- [ ] Ações de favorito/detalhe/ferramentas disponíveis na lista mobile, inclusive sem coordenadas; retorno de foco por teclado.
- [ ] Capturar/restaurar sessão com filtros, seleção, bounds, regiões e câmera. Seleção espacial ativa não será intersectada/substituída por movimentos automáticos da câmera.
- [ ] Usar conteúdo de texto no tooltip; usar a mesma métrica nos cards/pins. Tornar tiles configuráveis e gerar entrada nacional agregada usando só resumos leves.
- [ ] Validar pesquisas locais antes de restaurar e informar o universo de contagens/métricas.
- [ ] Executar testes espaciais/de exploração e navegador desktop/mobile/fallback.

## 3. Dados e SEO

Arquivos: conversor/downloader/contrato e testes Python; `robots.txt`, scripts de SEO.

- [ ] Fixture primeiro: segunda linha truncada, ID vazio, CSV por UF incompleto ou cabeçalho inválido; promoção preserva dataset anterior em erro.
- [ ] Bloquear linhas de dados malformadas, distinguir linha vazia legítima e recusar campos inválidos em vez de descartá-los.
- [ ] Download com qualquer falha retorna erro e não mistura coletas antigas; manter agendamento/geocodificação.
- [ ] Permitir rastreamento do mapa limpo/parametrizado para leitura de `noindex`, sem colocá-lo no sitemap; validar a política por comportamento.
- [ ] Executar toda a suíte Python e SEO após build.

## 4. Lista, favoritos e observabilidade

Arquivos: `ListagemPage.vue`, `PropertyCard.vue`, `FavoritosPage.vue`, domínio de favoritos e analytics.

- [ ] Regressões primeiro: seleção/comparação pela listagem, filtros no link para mapa, favorito legado preservado com mudança do preço atual identificada.
- [ ] Integrar listagem ao contexto compartilhado sem perder busca/chat/paginação; capturar retorno dos cards e alternar para mapa com filtros e seleção.
- [ ] Permitir comparar 2–3 imóveis na listagem; restaurar contexto ao voltar.
- [ ] Comparar favorito salvo ao catálogo atual, mantendo cópia antiga e chave/IDs legados; não atualizar silenciosamente.
- [ ] Registrar cliques para ferramentas e início/cálculo válido de formulários; dados financeiros, texto livre e geometria nunca entram em eventos. Declarar configuração GA4 externa como não verificada.
- [ ] Verificar busca/chat e jornada integrada em navegador.

## 5. Integração e revisão final

- [ ] Rever diffs de todas as frentes e corrigir conflitos de interfaces.
- [ ] Executar `npm test`, `npm run typecheck`, `npm run editorial:check`, `npm run build`, `npm run seo:check`, suíte Python e validação do dataset.
- [ ] Verificar no navegador cada sintoma original, persistência/importação/impressão, favoritos e comparação; conferir mobile/teclado/fallback e limite de arquivos.
- [ ] Revisão independente final com foco em dinheiro, limites de importação, dados malformados, retorno espacial e compatibilidade legada.
- [ ] Atualizar registro de auditoria com resultados comprovados e pendências operacionais reais.

## Registro de execução

12/10/2026: autorização do usuário recebida para executar as correções do relatório. Os subsistemas financeiro, Explorer e dados/SEO têm arquivos separados e serão trabalhados em paralelo; lista/favoritos e integração ficam com o agente principal. O contexto de exploração publicado pela frente Explorer permanece compatível com `captureReturn(path, query)`; novos campos são aditivos. A aplicação permanece no checkout atual para preservar as alterações locais incluídas na auditoria.
