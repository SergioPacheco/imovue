# Medição do Imovue

O container `GTM-KCM8NP97` já está instalado no site. O app publica eventos no `dataLayer`; as tags que enviam esses eventos para o GA4 ficam no Google Tag Manager.

## Eventos publicados pelo app

| Evento no dataLayer | Evento GA4 recomendado | Quando ocorre |
| --- | --- | --- |
| `imovue_virtual_page_view` | `page_view` | Navegação entre rotas da SPA |
| `imovue_search` | `search` | Busca inteligente enviada |
| `imovue_filter` | `filter_properties` | Filtro aplicado na listagem |
| `imovue_filter_reset` | `reset_filters` | Filtros limpos |
| `imovue_state_change` | `select_state` | Estado trocado na listagem |
| `imovue_pagination` | `paginate_listings` | Página seguinte/anterior |
| `imovue_property_view` | `view_property` | Detalhe de imóvel carregado |
| `imovue_official_click` | `click_caixa_official` | Clique no link oficial da CAIXA |
| `imovue_share` | `share_property` | Compartilhamento ou cópia do link de um imóvel |
| `imovue_financing_calculated` | `calculate_financing` | Simulação SAC/PRICE válida (com debounce; sem eventos a cada tecla) |
| `imovue_viability_calculated` | `calculate_viability` | Estudo de revenda válido (com debounce; sem premissas na telemetria) |
| `imovue_exploration_view_changed` | `change_exploration_view` | Alternância Lista/Mapa ou Oportunidades/Descontos na exploração |
| `imovue_map_area_applied` | `apply_map_area` | Recorte aplicado (automático ao mover ou manual) |
| `imovue_map_property_selected` | `select_map_property` | Seleção de imóvel no mapa ou na lista da exploração |

Os parâmetros enviados são dados de navegação e catálogo, como estado, cidade, tipo, preço, desconto e número do imóvel. Não são enviados nome, e-mail ou outros dados pessoais.

## Privacidade da telemetria (Etapa 0 · PR 2)

- `trackEvent` filtra por allowlist (`services/analytics.ts`): apenas chaves
  `event`, `page_*`, `property_*`, `filter_*`, `search_*` estruturados
  (sem `search_term`), `network`, `destination`, `page`, `direction` e chaves
  futuras de ferramentas (`tool_*`, `engine_version`, `result`, `error_code`,
  `system`, `mode`, `action`). Chaves fora da lista e strings acima de 300
  caracteres são descartadas.
- **Texto livre digitado (`search_term`) não é mais enviado.** Em seu lugar,
  `imovue_search` carrega `search_description` (filtros interpretados) e
  `search_uf`. Ajustar tags do GTM que liam `search_term`.
- Navegação interna envia apenas caminho (`page_path`) e origem+caminho
  (`page_location`, `page_referrer`): **query e fragmento nunca entram nos
  eventos**. Premissas financeiras em URL (ferramentas futuras) não chegam
  à telemetria por construção.
- Eventos futuros de ferramentas (`imovue_financing_calculated`,
  `imovue_viability_calculated`, `imovue_article_tool_clicked`) seguem a mesma
  convenção: versão, ferramenta, resultado/erro codificado, sistema e
  referência pública do imóvel — sem premissas, textos livres ou documentos.

## Exploração (Etapa 0c)

- `imovue_exploration_view_changed` carrega `view` (mapa|lista) e `mode`
  (oportunidades|descontos). A comparação das duas entradas da home
  (mapa × busca) é medida por `page_referrer` (origem+caminho, sem query)
  até as páginas de destino — sem eventos a cada tecla ou frame.
- `imovue_map_area_applied` carrega `mode` e `action` (auto|manual).
  Não emite evento a cada frame de movimento (debounce na aplicação).
- `imovue_map_property_selected` carrega referência pública do imóvel
  (`property_id`, `property_uf`, `property_city`, `property_type`) e `mode`.
  Nunca coordenadas da câmera, trajetória ou localização pessoal.
- Taxa de conclusão de formulário = cálculos válidos ÷ formulários iniciados
  (quando as ferramentas existirem); proporção seleções → detalhe/ferramenta
  mede a jornada do Explorer. Mais visitas isoladas ao mapa não comprovam
  melhora de UX.

## Configuração no GTM

Para cada evento que deve aparecer no GA4:

1. Crie um acionador **Custom Event** com o nome do evento no dataLayer.
2. Crie uma tag **Google Analytics: GA4 Event** (ou o tipo equivalente disponível no container).
3. Informe o ID de medição do fluxo Web do Imovue.
4. Informe o nome GA4 da tabela acima.
5. Vincule a tag ao acionador correspondente.
6. Use **Preview** para testar e depois publique a versão.

Para `imovue_virtual_page_view`, envie também os parâmetros `page_path`, `page_location`, `page_title` e `page_referrer` usando variáveis de camada de dados com os mesmos nomes. O Google tag já envia o `page_view` inicial; essa tag adicional cobre apenas as mudanças de rota da SPA.

Teste em **Preview** uma busca, um filtro, a abertura de um imóvel e o clique em “Ver no site oficial”. Depois confirme os eventos em **GA4 → Realtime** e, quando disponíveis, em **Administração → Eventos**.
