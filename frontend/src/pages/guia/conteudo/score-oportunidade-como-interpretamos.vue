<template>
  <div>
    <h2>O que é o Score de Oportunidade</h2>
    <p>O Score Imovue é uma nota de 0 a 91 que atribuímos a cada imóvel para ajudar na priorização. Ele <strong>não é uma recomendação de compra</strong> — é uma ferramenta para filtrar rapidamente milhares de imóveis e focar nos que merecem análise mais profunda.</p>

    <h2>Como calculamos (versão score-v1-ufavg-max91)</h2>
    <p>O score soma pontos de 6 critérios objetivos aplicados igualmente a todos os imóveis. A soma máxima é 91 pontos — a escala 0–100 não é usada:</p>

    <table>
      <thead><tr><th>Critério</th><th>Pontos</th><th>O que mede</th></tr></thead>
      <tbody>
        <tr><td><strong>Desconto sobre avaliação</strong></td><td>até 36</td><td>Desconto × 0,6, limitado a 60% de desconto; descontos inválidos (negativos ou acima de 100%) não pontuam</td></tr>
        <tr><td><strong>Aceita financiamento</strong></td><td>20</td><td>Se o campo "financiamento" = "Sim"; valor ausente ou diferente não é negativa, apenas não pontua</td></tr>
        <tr><td><strong>Modalidade acessível</strong></td><td>10</td><td>Venda Direta ou Venda Online (menor concorrência)</td></tr>
        <tr><td><strong>Preço abaixo da média da UF</strong></td><td>15</td><td>Preço inferior à média de preços válidos da UF do imóvel, calculada no mesmo dataset</td></tr>
        <tr><td><strong>2+ quartos</strong></td><td>5</td><td>Imóvel com pelo menos 2 quartos</td></tr>
        <tr><td><strong>1+ vaga</strong></td><td>5</td><td>Imóvel com pelo menos 1 vaga de garagem</td></tr>
      </tbody>
    </table>

    <p>A referência do fator preço é a média da UF no mesmo dataset, compartilhada entre radar e detalhe: <strong>filtros aplicados na tela não mudam a nota</strong>. Ocupação não é um fator direto no score, mas aparece como alerta na análise individual do imóvel. A metodologia completa está em <a href="/metodologia">/metodologia</a>.</p>

    <h2>O que cada faixa significa</h2>
    <table>
      <thead><tr><th>Score</th><th>Interpretação</th></tr></thead>
      <tbody>
        <tr><td><strong>80–91</strong></td><td>Oportunidade forte — desconto relevante, baixo risco, alta liquidez potencial. Analise com prioridade.</td></tr>
        <tr><td><strong>60–79</strong></td><td>Boa oportunidade — tem pontos positivos mas algum fator de atenção (ocupado, sem financiamento ou cidade menor)</td></tr>
        <tr><td><strong>40–59</strong></td><td>Oportunidade moderada — pode valer para perfis específicos (investidor experiente, conhece a região)</td></tr>
        <tr><td><strong>0–39</strong></td><td>Baixa prioridade — desconto insuficiente ou muitos fatores de risco combinados</td></tr>
      </tbody>
    </table>

    <h2>Limitações do Score</h2>
    <p>O score <strong>não considera</strong>:</p>
    <ul>
      <li><strong>Estado de conservação</strong> — não temos fotos nem laudos do interior dos imóveis</li>
      <li><strong>Débitos reais</strong> — condomínio e IPTU atrasados não constam nas listas públicas da Caixa</li>
      <li><strong>Preço de mercado real</strong> — usamos a avaliação da Caixa como referência, que pode estar desatualizada</li>
      <li><strong>Situação jurídica</strong> — ações judiciais, penhoras ou problemas na matrícula</li>
      <li><strong>Potencial de valorização</strong> — obras públicas, novos empreendimentos na região</li>
    </ul>

    <h2>Como usar o Score corretamente</h2>
    <ol>
      <li><strong>Filtrar</strong> — use score ≥ 60 para reduzir a lista de milhares para dezenas de imóveis</li>
      <li><strong>Não comprar pelo score</strong> — depois de filtrar, analise cada imóvel individualmente (edital, matrícula, visita)</li>
      <li><strong>Comparar dentro da mesma cidade</strong> — score 70 em SP e score 70 em cidade pequena são oportunidades diferentes</li>
      <li><strong>Cruzar com sua realidade</strong> — se você precisa de financiamento, um imóvel score 90 que só aceita à vista não serve</li>
    </ol>

    <h2>Transparência</h2>
    <p>O cálculo do score é determinístico e aplicado igualmente a todos os imóveis. Não existe priorização paga, destaque patrocinado ou manipulação de ranking. Se os dados de entrada (preço, desconto, modalidade) mudam na lista da Caixa, o score atualiza automaticamente na próxima coleta semanal.</p>
  </div>
</template>
