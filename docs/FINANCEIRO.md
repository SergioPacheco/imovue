# Motores financeiros — estratégia, contratos e limites

Etapa 1 · PRs 9–11. Fonte normativa de produto: `docs/PROPOSTA_REFATORACAO_IMOVUE.md`
(seções 5–7). Simulações são **educativas**: não constituem proposta bancária,
parecer jurídico/tributário nem aconselhamento de investimento.

## Decisão numérica (registrada antes do motor)

- **Dinheiro:** centavos inteiros (`bigint` interno; strings no DTO).
- **Taxas:** frações decimais exatas como racionais (`BigInt`):
  efetiva mensal e nominal anual/12 são exatas; efetiva anual → mensal via
  raiz 12ª inteira de Newton com 36 dígitos fracionários (`half-up`),
  erro < 10⁻³⁶. A taxa convertida nunca é arredondada ao % exibido na UI.
- **Parcela PRICE:** `half-up` do valor racional exato (potência em inteiros).
- **Juros mensais:** `half-up(saldo × num / den)` em inteiros — exato.
- **SAC:** amortização regular `half-up(PV/n)`, limitada ao saldo; última
  parcela liquida o residual; liquidação antecipada gera parcelas zeradas + aviso.
- **Evidência:** fixtures independentes (Python `Decimal`, 50 dígitos) em
  `frontend/tests/financing.test.mjs` — diferença máxima 1 centavo por
  componente/parcela; reconciliação interna exata (soma amortizações =
  principal, saldo final zero). Custo de bundle: **zero dependências**
  (`BigInt` nativo). Custo de CPU: uma potência de até ~22 mil dígitos por
  cálculo PRICE (milissegundos; cálculo com debounce na UI).

## Escopo do motor (`financing-v1`)

Principal e juros em SAC/PRICE, taxa fixa, meses uniformes, primeira parcela
ao fim do 1º mês. **Exclusões** (junto ao resultado, nunca como zero):
seguros (MIP/DFI), tarifas, correção (TR), carência, amortização
extraordinária, despesas financiadas, elegibilidade bancária, CET. A parcela
é **base**, não prestação contratual.

Limites técnicos (não condições de mercado): preço ≤ R$ 10 bi; entrada ≤ preço;
prazo 1–600; mensal ≤ 10%, anual ≤ 100%; fração ≤ 36 casas (entrada ≤ 12);
`NaN`/infinito/negativos recusados com mensagem específica. Entrada de 100%:
principal zerado, cronograma vazio. PRICE que não amortiza: erro específico
`PRICE_NAO_AMORTIZA`, sem saldo negativo oculto.

## Aquisição (`acquisition-v1`)

Núcleo único no detalhe e na ferramenta (`domain/acquisition/`). Itens com
`valor`, `origem`, `confiança`, `competência` (compra) e `observações`;
estados Confirmado/Estimado/Desconhecido/Não aplicável — zero só quando
informado. Percentual registra taxa + base e reproduz o derivado
(validação `ITEM_RATE_MISMATCH`). Subtotal = preço + conhecidos, com
completude explícita. Juros/manutenção pertencem à Etapa 2.

## Revenda (`investment-v1`)

Calendário t = 0..k: compra, parcelas/despesas mensais, e em t = k a parcela
do mês antes de venda/despesas/imposto/quitação (saldo posterior à parcela).
Compõe os motores A/B sem recálculo nem dupla contagem (reforma/desocupação
conhecidas na aquisição são erro `ACQUISITION_OVERLAP`: alocam-se aqui com mês).

Métricas sobre desembolsos anteriores à saída (não capital máximo nem
anualização): receita líquida, custo econômico, lucro = caixa (invariante em
centavos), ROI no período, desembolso inicial, necessidade máxima de caixa,
aporte de fechamento, margem e ponto de equilíbrio (teto; depende da hipótese
tributária; null sem solução ou sem imposto). Denominador zero = indisponível.
Desconhecidos = resultado parcial, sem aprovação. Cenários otimista/base/
pessimista como cópias explícitas com diferenças exibidas; prejuízos visíveis.

Relatório imprimível + JSON versionado opt-in (`imovue-viability-study`,
limite 512 KiB, importação validada). Moradia, aluguel, TIR/XIRR,
amortização extraordinária e PDF dedicado ficam para avaliação posterior.

## Contratos e versões

- DTOs em `domain/financing/types.ts` e `domain/acquisition/`; `schemaVersion: 1`
  no formato, `engineVersion` no motor, `collectionId` no dataset, metodologia
  do Score separada. A entrada nunca escolhe implementação.
- Adaptador (`domain/property/propertyAdapter.ts`): anúncio vs. avaliação vs.
  hipótese do usuário; fonte e instante acompanham a simulação.
- URLs das ferramentas: só caminho + referência do imóvel/UF (`?uf=&imovel=`).
  Premissas completas nunca vão para URL (Etapa 2: arquivo JSON opt-in).
- Persistência local opt-in (`services/calculatorStorage.ts`), sem CPF/renda/
  documentos; incompatível gera aviso + exportar/excluir.
- Telemetria: `imovue_financing_calculated` (versão, sistema, resultado/erro
  codificado, referência pública do imóvel) com debounce; sem premissas.

## Impressão e SEO

Impressão do navegador com premissas, versões, exclusões e snapshot. Páginas
`/ferramentas/*` têm HTML útil pré-renderizado, canonical limpo, sitemap e
`Article`-menos JSON-LD (`WebPage` + `FAQPage` + `BreadcrumbList`).
