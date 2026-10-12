<template>
  <div>
    <h2>Além do preço do imóvel</h2>
    <p>O preço anunciado é apenas o começo. O custo real inclui impostos, taxas, eventuais débitos e obras. Calcular tudo antes evita surpresas.</p>

    <h2>Planilha de custos</h2>
    <table>
      <thead><tr><th>Item</th><th>% sobre preço</th><th>Exemplo (R$ 200k)</th></tr></thead>
      <tbody>
        <tr><td>Preço do imóvel</td><td>—</td><td>R$ 200.000</td></tr>
        <tr><td>ITBI</td><td>2-3%</td><td>R$ 6.000</td></tr>
        <tr><td>Escritura</td><td>~1%</td><td>R$ 2.500</td></tr>
        <tr><td>Registro</td><td>~1%</td><td>R$ 1.800</td></tr>
        <tr><td>Comissão leiloeiro (se leilão)</td><td>5%</td><td>R$ 10.000</td></tr>
        <tr><td>Débitos IPTU (se houver)</td><td>Variável</td><td>R$ 3.000</td></tr>
        <tr><td>Débitos condomínio (se houver)</td><td>Variável</td><td>R$ 5.000</td></tr>
        <tr><td>Reforma básica</td><td>5-15%</td><td>R$ 20.000</td></tr>
        <tr><td><strong>Total estimado</strong></td><td></td><td><strong>R$ 248.300</strong></td></tr>
      </tbody>
    </table>

    <h2>Regra prática</h2>
    <p>Some <strong>20-30% ao preço anunciado</strong> para ter uma estimativa conservadora do custo total. Se o imóvel ainda compensa após esse cálculo, é uma oportunidade real.</p>

    <div class="bg-blue-50 border border-blue-100 rounded-xl p-5 not-prose mt-6">
      <p class="text-sm text-blue-800"><strong>No Imovue:</strong> use a <router-link to="/ferramentas/custo-total" class="underline font-semibold">calculadora de custo total</router-link> para somar preço e despesas por estado de conhecimento — hipóteses editáveis, desconhecidos nunca zerados. A página de cada imóvel mostra o mesmo cálculo como ponto de partida.</p>
    </div>
  </div>
</template>
