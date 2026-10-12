# Dados do catálogo — esquema, coleta e publicação

Etapa 0 · PR 4 (`fix/data-publication`). Fonte normativa de produto:
`docs/PROPOSTA_REFATORACAO_IMOVUE.md` (seções 11 e 14).

## Pipeline

```text
CSVs da Caixa ──► download_caixa.py ──► data/listas/ (ignorado no git)
                                             │
                                             ▼
                              csv_to_json.py (staging → validação → promoção)
                                             │
                    ┌─────────────┬──────────┴──────────┬──────────────┐
                    ▼             ▼                     ▼              ▼
              {UF}.json   manifest.json   estatisticas_    resumo-
              (27 arqs.)   meta.json      bairros.json   brasil.json
                                             │
                         geocode.py (diário, 1 job por UF, preenche lat/lng)
```

- **Fonte e instante do snapshot** acompanham a simulação futura via
  `collectionId` (`coleta-YYYYMMDDTHHMMSSZ`, UTC). Nova consulta ao catálogo
  nunca sobrescreve silenciosamente premissas salvas (Etapas 1–2).
- **IDs estáveis:** `numeroImovel` é a chave do imóvel; mudanças de campo são
  documentadas aqui. Favoritos e simulações salvas referenciam esse ID.
- **Fonte atualizada ≠ instante observado ≠ enriquecimento geográfico:**
  `meta.json` separa coleta (`startedAt`/`finishedAt`) de geocodificação
  (`geoAtualizadoEm` por registro).

## Política de publicação (primeira política)

- Exige as **27 UFs processadas e validadas na mesma coleta**. CSV ausente,
  CSV malformado (sem cabeçalho), registro inválido ou variação anormal de
  volume **bloqueiam a promoção**; o staging é descartado e o último dataset
  aceito é preservado integralmente.
- Publicação parcial por UF exige contrato próprio (datas individuais e
  consumidores preparados) — fora desta entrega.
- Guarda de volume inicial (baseline 17.887 em 05/10/2026): bloqueia se o
  total ficar abaixo de 50% do baseline. Reavaliar após as primeiras coletas.
- `csv_to_json.py` publica em `frontend/public/data/.staging/` e só promove
  (movimentação atômica por arquivo) após `validate_data.py` aprovar o staging.
- Uma UF pode ter zero imóveis (`status: ok-zero`): ausência em coleta válida
  é **não observado nesta coleta**, nunca **vendido**. Ausência em coleta
  falha não muda presença nem disponibilidade.

## Esquema dos registros (`{UF}.json`)

| Campo | Tipo | Regras |
|---|---|---|
| `numeroImovel` | string | Obrigatório, único na UF; chave estável |
| `uf` | string | Obrigatório, igual à UF do arquivo |
| `cidade`, `bairro`, `endereco` | string | Cidade obrigatória; endereço normalizado (complementos removidos) |
| `precoVenda`, `valorAvaliacao` | number\|null | Finitos e > 0 quando presentes; `null` = desconhecido |
| `percentualDesconto` | number\|null | 0–100 quando presente; inválidos são `null`, nunca zero inventado |
| `financiamento` | string\|null | `Sim`/`Não`/desconhecido — divergente de `Sim` **não** é negativa |
| `descricao`, `modalidadeVenda`, `urlOficial` | string | Texto do anúncio; matrícula via `.../editais/matricula/{UF}/{numero}.pdf` |
| `tipoImovel`, `areaTotal`, `areaPrivativa`, `areaTerreno`, `quartos`, `vagas` | vários | Extraídos da descrição; `null` = desconhecido |
| `lat`, `lng` | number\|null | Finito e em intervalo geográfico; `null` = sem posição (acessível pela lista) |
| `geoNivel` | `bairro`\|`cidade`\|`desconhecido` | Precisão declarada; `address` exige fonte que a sustente |
| `geoOrigem` | string | `nominatim`, `ibge-municipios`, `cache`… |
| `geoAtualizadoEm` | string (ISO UTC) | Instante do enriquecimento, separado da coleta |

Coordenadas são por **bairro/cidade** (Nominatim) com fallback para centroide
IBGE: imóveis podem compartilhar o mesmo ponto. Clusters e zoom **não**
sugerem posição exata, visita, distância ao endereço ou avaliação de vizinhança.
Mudanças de lat/lng não alteram preço, presença, disponibilidade nem histórico.

## Metadados

- `manifest.json`: um item por UF (`total`, `precoMedio`, `descontoMedio`,
  `maiorDesconto`, `financiaveis`, `altosDescontos`, `collectionId`, `status`).
- `meta.json`: `collectionId`, `schemaVersion`, `startedAt`/`finishedAt`,
  `total`, `ufs`, `resultadosPorUf`, `baseline`, `fonte`.
- `resumo-brasil.json`: agregado leve nacional + por UF (`total`,
  `comLocalizacao`, `semLocalizacao`, médias) com o mesmo `datasetRef`.
  A visão nacional do Explorer consome o resumo sem baixar todos os detalhes.
- `estatisticas_bairros.json`: mediana de R$/m² por bairro (mín. 2 imóveis).

## Validação (`validate_data.py`)

Valida todos os registros, duplicatas (na UF e entre UFs), tipos, intervalos,
consistência manifest/meta/resumo × arquivos e cobertura (preço, coordenadas).
Falha = commit/publicação abortados. `collectionId` ausente é aviso (dataset
legado anterior à Etapa 0), não erro.

## Histórico de preços (Etapa 0b · PR 5 — implementado)

Cada coleta aceita gera observações em `data/history/` via `tools/history.py`
(acoplado ao `csv_to_json.py`: só coletas aceitas entram; falha bloqueia tudo):

- Observação: `collectionId`, `propertyId`, `uf`, `price`, `discount`,
  `source: caixa-listas`, `sourceUpdatedAt: null` (a fonte não informa data por
  registro; data de build/geocodificação nunca equivale à da fonte) e `hash`
  dos campos de negócio (exclui lat/lng/`geo*`: geocodificar não cria observação).
- `changes-{collectionId}.json`: delta compacto (`new`/`removed`/`changed` com
  antes/depois). Ausência em coleta válida = **não observado nesta coleta**,
  nunca **vendido**.
- `checkpoint-{collectionId}.json`: snapshot completo no baseline e a cada 12
  coleções. Reconstrução: checkpoint + replay (`load_items`).
- `index.json`: coleções, contagens e retenção. Reexecução é idempotente
  (verifica identidade, não duplica).
- **Retenção:** deltas de 12 meses + checkpoints trimestrais; revisar quando
  `data/history/` ultrapassar 50MB. Baseline: `coleta-legado-20261005T181615Z`
  (17.887 observações, ~2,8MB).
- A interface pública do histórico entra na Etapa 4; até lá, o histórico é
  base de dados para simulações versionadas, sem concluir venda por ausência.
