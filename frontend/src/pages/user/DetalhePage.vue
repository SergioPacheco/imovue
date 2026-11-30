<template>
  <!-- Loading -->
  <div v-if="loading" class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div class="skeleton h-6 w-48 mb-4"></div>
    <div class="skeleton h-10 w-96 mb-6"></div>
    <div class="grid sm:grid-cols-2 gap-4">
      <div v-for="i in 6" :key="i" class="skeleton h-6"></div>
    </div>
  </div>

  <!-- Not found -->
  <div v-else-if="!imovel" class="text-center py-20">
    <div class="empty-icon"><AppIcon name="search" class="w-6 h-6" /></div>
    <h3 class="text-lg font-semibold text-gray-700">Imóvel não encontrado</h3>
    <router-link to="/imoveis" class="btn-primary mt-4 inline-block">Voltar à listagem</router-link>
  </div>

  <!-- Detalhe -->
  <div v-else>
    <!-- Breadcrumb -->
    <div class="bg-surface border-b border-gray-200">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <button v-if="retorno" @click="voltarPesquisa" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mb-1">← Voltar à pesquisa anterior</button>
        <nav class="flex items-center gap-2 text-sm text-gray-400" aria-label="Breadcrumb">
          <a href="/" class="hover:text-brand-500">Início</a>
          <span>/</span>
          <a :href="`/estado/${imovel.uf.toLowerCase()}`" class="hover:text-brand-500">{{ imovel.uf }}</a>
          <span>/</span>
          <a :href="`/estado/${imovel.uf.toLowerCase()}/${slugify(imovel.cidade)}`" class="hover:text-brand-500">{{ imovel.cidade }}</a>
          <span>/</span>
          <span class="text-gray-600">{{ imovel.bairro }}</span>
        </nav>
      </div>
    </div>

    <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="grid lg:grid-cols-3 gap-8">
        <!-- Coluna principal -->
        <div class="lg:col-span-2 space-y-6">
          <!-- Imagem -->
          <PropertyImage :tipo="imovel.tipoImovel" :numero="imovel.numeroImovel" :alt="`${imovel.tipoImovel || 'Imóvel'} da CAIXA em ${imovel.cidade}/${imovel.uf}`" size="lg">
            <div class="absolute top-4 left-4 flex gap-2">
              <span v-if="imovel.tipoImovel" class="badge badge-type text-sm">{{ imovel.tipoImovel }}</span>
              <span v-if="imovel.percentualDesconto && imovel.percentualDesconto > 40" class="badge badge-hot text-sm">Oportunidade</span>
            </div>
          </PropertyImage>

          <!-- Título -->
          <div>
            <h1 class="text-2xl sm:text-3xl font-bold text-gray-900">{{ imovel.cidade }} — {{ imovel.bairro }}</h1>
            <p class="text-gray-500 mt-1 flex items-center gap-1">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              {{ imovel.endereco }}
            </p>
          </div>

          <!-- Atributos -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div v-if="imovel.areaPrivativa" class="bg-gray-50 rounded-xl p-4 text-center">
              <div class="text-lg font-bold text-gray-900">{{ imovel.areaPrivativa }}m²</div>
              <div class="text-xs text-gray-500">Área privativa</div>
            </div>
            <div v-if="imovel.areaTerreno" class="bg-gray-50 rounded-xl p-4 text-center">
              <div class="text-lg font-bold text-gray-900">{{ imovel.areaTerreno }}m²</div>
              <div class="text-xs text-gray-500">Terreno</div>
            </div>
            <div v-if="imovel.quartos" class="bg-gray-50 rounded-xl p-4 text-center">
              <div class="text-lg font-bold text-gray-900">{{ imovel.quartos }}</div>
              <div class="text-xs text-gray-500">Quarto(s)</div>
            </div>
            <div v-if="imovel.vagas" class="bg-gray-50 rounded-xl p-4 text-center">
              <div class="text-lg font-bold text-gray-900">{{ imovel.vagas }}</div>
              <div class="text-xs text-gray-500">Vaga(s)</div>
            </div>
          </div>

          <!-- Análise Comparativa -->
          <div v-if="analise" class="rounded-xl border p-5" :class="analise.classificacao === 'sub' ? 'border-emerald-200 bg-emerald-50' : analise.classificacao === 'sobre' ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-surface'">
            <h2 class="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <AppIcon name="chart" class="w-5 h-5 text-brand-600" /> Análise comparativa do bairro
            </h2>
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span class="text-gray-500">Valor/m² deste imóvel</span>
                <div class="text-lg font-bold text-gray-900">R$ {{ analise.valorM2.toLocaleString('pt-BR') }}</div>
              </div>
              <div>
                <span class="text-gray-500">Mediana do bairro ({{ imovel.bairro }})</span>
                <div class="text-lg font-bold text-gray-900">R$ {{ analise.medianaM2.toLocaleString('pt-BR') }}</div>
              </div>
            </div>
            <div class="mt-3 pt-3 border-t" :class="analise.classificacao === 'sub' ? 'border-emerald-200' : analise.classificacao === 'sobre' ? 'border-amber-200' : 'border-gray-200'">
              <p v-if="analise.classificacao === 'sub'" class="text-sm font-medium text-emerald-800">
                Este imóvel está {{ Math.round((1 - analise.ratio) * 100) }}% abaixo da mediana do bairro — possível oportunidade real.
              </p>
              <p v-else-if="analise.classificacao === 'sobre'" class="text-sm font-medium text-amber-800">
                Este imóvel está {{ Math.round((analise.ratio - 1) * 100) }}% acima da mediana do bairro — o desconto da Caixa pode estar sobre uma avaliação inflada.
              </p>
              <p v-else class="text-sm font-medium text-gray-700">
                Preço alinhado com a mediana do bairro.
              </p>
            </div>
          </div>

          <!-- Histórico de preço observado -->
          <div v-if="trailSummary" class="bg-surface rounded-xl border border-gray-200 p-5">
            <h2 class="font-semibold text-gray-900 mb-2">Histórico de preço observado</h2>
            <p class="text-xs text-gray-500 mb-3">
              Observado em {{ trailSummary.seen }} de {{ trailSummary.totalCollections }} coleta(s),
              de {{ formatObservedDate(trailSummary.firstDate) }} a {{ formatObservedDate(trailSummary.lastDate) }}.
              Somente coletas aceitas; sem histórico anterior inventado.
            </p>
            <table class="w-full text-xs">
              <thead>
                <tr class="text-gray-400 text-left">
                  <th class="py-1 font-medium">Coleta</th>
                  <th class="py-1 font-medium text-right">Preço</th>
                  <th class="py-1 font-medium text-right">Desconto</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in trailSummary.observations" :key="o.collectionId" class="border-t border-gray-100">
                  <td class="py-1.5">{{ formatObservedDate(o.observedAt) }}</td>
                  <td class="py-1.5 text-right font-medium">{{ o.price != null ? 'R$ ' + o.price.toLocaleString('pt-BR') : '—' }}</td>
                  <td class="py-1.5 text-right">{{ o.discount != null ? o.discount.toFixed(1) + '%' : '—' }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="trailSummary.gaps.length" class="text-xs text-amber-700 mt-2">
              Não observado em {{ trailSummary.gaps[0].missing.length }} coleta(s) no período —
              ausência não significa venda.
            </p>
          </div>

          <!-- Análise Imovue -->
          <div class="bg-surface rounded-xl border border-gray-200 p-5 space-y-4">
            <h2 class="text-lg font-bold text-gray-900 flex items-center gap-2"><AppIcon name="spark" class="w-5 h-5 text-brand-600" /> Análise Imovue</h2>

            <!-- Desconto e economia -->
            <div v-if="imovel.percentualDesconto && imovel.valorAvaliacao && imovel.precoVenda" class="grid sm:grid-cols-3 gap-3">
              <div class="bg-green-50 rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-green-700">{{ imovel.percentualDesconto.toFixed(1) }}%</div>
                <div class="text-xs text-gray-500">Desconto sobre avaliação</div>
              </div>
              <div class="bg-green-50 rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-green-700">R$ {{ fmt(imovel.valorAvaliacao - imovel.precoVenda) }}</div>
                <div class="text-xs text-gray-500">Economia vs. avaliação</div>
              </div>
              <div v-if="precoM2" class="bg-gray-50 rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-gray-900">R$ {{ precoM2.toLocaleString('pt-BR') }}</div>
                <div class="text-xs text-gray-500">Preço por m²</div>
              </div>
            </div>

            <!-- Custo estimado de aquisição (núcleo compartilhado) -->
            <div v-if="custoAquisicao" class="border border-gray-100 rounded-lg p-4">
              <h3 class="text-sm font-semibold text-gray-900 mb-2">Custo estimado da aquisição <span class="font-normal text-gray-400">(hipóteses editáveis)</span></h3>
              <dl class="space-y-1 text-sm">
                <div class="flex justify-between"><dt class="text-gray-500">Valor do imóvel</dt><dd class="font-medium">R$ {{ fmt(imovel.precoVenda) }}</dd></div>
                <div v-for="linha in custoAquisicao.linhas.filter(l => l.amountCents)" :key="linha.id" class="flex justify-between">
                  <dt class="text-gray-500">{{ linha.rotulo }} — {{ linha.origem === 'taxa' ? 'hipótese' : linha.status }}</dt>
                  <dd class="font-medium">{{ formatCents(linha.amountCents) }}</dd>
                </div>
                <div class="flex justify-between border-t border-gray-100 pt-1 mt-1"><dt class="text-gray-700 font-semibold">Subtotal informado</dt><dd class="font-bold text-gray-900">{{ formatCents(custoAquisicao.subtotalCents) }}</dd></div>
              </dl>
              <p class="text-xs text-amber-700 mt-2">Estimativa incompleta: {{ custoAquisicao.pendentes.length }} custos a apurar ({{ custoAquisicao.pendentes.slice(0, 3).join(', ') }}…). ITBI e cartório são hipóteses — informe os valores reais. <router-link :to="ferramentaUrl('custo-total')" @click="irFerramenta" class="font-semibold underline">Calcular custo total →</router-link></p>
            </div>

            <!-- Indicações -->
            <div class="grid sm:grid-cols-2 gap-3 text-sm">
              <div class="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50">
                <AppIcon name="bank" class="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <div class="font-medium text-gray-900">Financiamento</div>
                  <div class="text-gray-500">{{ financingLabel }}</div>
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50">
                <AppIcon name="shield" class="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <div class="font-medium text-gray-900">Uso de FGTS</div>
                  <div class="text-gray-500">{{ fgtsLabel }}</div>
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50">
                <AppIcon name="doc" class="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <div class="font-medium text-gray-900">Modalidade</div>
                  <div class="text-gray-500">{{ modalidadeExplicacao }}</div>
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50">
                <AppIcon name="home" class="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <div class="font-medium text-gray-900">Ocupação</div>
                  <div class="text-gray-500">{{ ocupacaoExplicacao }}</div>
                </div>
              </div>
            </div>

            <!-- Score -->
            <div v-if="score > 0" class="border border-gray-100 rounded-lg p-4">
              <h3 class="text-sm font-semibold text-gray-900 mb-2">Score Imovue: {{ score }}/91</h3>
              <div class="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div class="h-2 rounded-full" :class="score >= 80 ? 'bg-green-500' : score >= 60 ? 'bg-blue-500' : score >= 40 ? 'bg-yellow-500' : 'bg-gray-400'" :style="{ width: (score / 91 * 100) + '%' }"></div>
              </div>
              <p class="text-xs text-gray-500">Nota de triagem (máx. 91) calculada com a média da UF no mesmo dataset; filtros não alteram a nota. Não é recomendação de compra. <router-link to="/metodologia" class="text-brand-500 hover:underline">Entenda a metodologia →</router-link></p>
            </div>

            <!-- Checklist -->
            <div class="border border-gray-100 rounded-xl p-4">
              <h3 class="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-1.5"><AppIcon name="check-circle" class="w-4 h-4 text-emerald-600" /> Checklist antes da compra</h3>
              <ul class="text-xs text-gray-600 space-y-1.5">
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Ler o edital completo no site da Caixa</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Verificar matrícula atualizada no cartório</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Confirmar situação de ocupação</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Calcular custos totais (ITBI + cartório + eventuais débitos)</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Consultar débitos de IPTU e condomínio</li>
                <li v-if="isFinanciable" class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Obter pré-aprovação de crédito</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Visitar o imóvel externamente</li>
                <li class="flex gap-2"><span class="w-3.5 h-3.5 mt-0.5 rounded border border-gray-300 shrink-0"></span>Consultar profissional jurídico</li>
              </ul>
            </div>

            <!-- Disclaimer -->
            <p class="text-xs text-gray-400 leading-relaxed border-t border-gray-100 pt-3 flex gap-1.5">
              <AppIcon name="info" class="w-4 h-4 shrink-0 mt-0.5" />
              <span>As estimativas acima são calculadas automaticamente com base nos dados disponíveis e não constituem recomendação jurídica, financeira ou de investimento. Valores de ITBI, escritura e registro variam por município e cartório. Consulte sempre o edital oficial e profissionais especializados antes de tomar qualquer decisão.</span>
            </p>
          </div>

          <!-- Descrição -->
          <div class="bg-surface rounded-xl border border-gray-200 p-5">
            <h2 class="font-semibold text-gray-900 mb-2">Descrição</h2>
            <p class="text-gray-600 text-sm leading-relaxed">{{ imovel.descricao }}</p>
          </div>

          <!-- Informações -->
          <div class="bg-surface rounded-xl border border-gray-200 p-5">
            <h2 class="font-semibold text-gray-900 mb-3">Informações</h2>
            <dl class="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div class="flex justify-between py-2 border-b border-gray-100">
                <dt class="text-gray-500">Nº do imóvel</dt>
                <dd class="font-medium text-gray-900">{{ imovel.numeroImovel }}</dd>
              </div>
              <div class="flex justify-between py-2 border-b border-gray-100">
                <dt class="text-gray-500">Modalidade</dt>
                <dd class="font-medium text-gray-900">{{ imovel.modalidadeVenda }}</dd>
              </div>
              <div v-if="imovel.financiamento" class="flex justify-between py-2 border-b border-gray-100">
                <dt class="text-gray-500">Financiamento</dt>
                <dd class="font-medium text-gray-900">{{ imovel.financiamento }}</dd>
              </div>
              <div v-if="imovel.areaTotal" class="flex justify-between py-2 border-b border-gray-100">
                <dt class="text-gray-500">Área total</dt>
                <dd class="font-medium text-gray-900">{{ imovel.areaTotal }}m²</dd>
              </div>
            </dl>
          </div>

          <!-- Mapa -->
          <div v-if="imovel.lat && imovel.lng" class="bg-surface rounded-xl border border-gray-200 overflow-hidden">
            <div ref="mapEl" class="h-64 w-full"></div>
            <div class="flex items-center justify-between gap-2 px-4 py-2 border-t border-gray-100">
              <p class="text-xs text-gray-400 flex items-center gap-1"><AppIcon name="pin" class="w-3.5 h-3.5 shrink-0" /> {{ geoLabel }} — a posição não comprova o endereço exato nem autoriza visita.</p>
              <router-link :to="`/mapa?uf=${imovel.uf}&cidade=${encodeURIComponent(imovel.cidade)}&selecao=${encodeURIComponent(imovel.numeroImovel)}`" class="text-xs font-semibold text-brand-500 hover:text-brand-600 shrink-0">Ver nesta região →</router-link>
            </div>
          </div>
        </div>

        <!-- Sidebar -->
        <div class="lg:col-span-1">
          <div class="sticky top-24 space-y-4">
            <!-- Preço -->
            <div class="bg-surface rounded-xl border border-gray-200 p-5">
              <div v-if="imovel.percentualDesconto" class="mb-3">
                <span class="badge badge-discount text-base px-3 py-1">-{{ imovel.percentualDesconto }}% de desconto</span>
              </div>
              <div class="text-3xl font-bold text-gray-900">R$ {{ fmt(imovel.precoVenda) }}</div>
              <div v-if="imovel.valorAvaliacao" class="mt-1">
                <span class="text-sm text-gray-400 line-through">Avaliação: R$ {{ fmt(imovel.valorAvaliacao) }}</span>
              </div>
              <div v-if="economiaVsAvaliacao" class="mt-2 text-sm text-success-600 font-medium">
                Economia de R$ {{ fmt(economiaVsAvaliacao) }}
              </div>
            </div>

            <!-- Ações -->
            <a :href="imovel.urlOficial" target="_blank" rel="noopener" @click="trackOfficialClick"
              class="btn-primary w-full text-center block">
              Ver no site oficial ↗
            </a>
              <a :href="matriculaUrl" target="_blank" rel="noopener"
                class="btn-secondary w-full text-center block">
                Ver matrícula (PDF)
              </a>
            <!-- Simulações (Etapa 1) -->
            <div class="bg-surface rounded-xl border border-gray-200 p-4 space-y-2">
              <h2 class="text-sm font-bold text-gray-900">Simular este imóvel</h2>
              <router-link :to="ferramentaUrl('financiamento')" @click="irFerramenta" class="btn-secondary w-full text-center block text-sm">
                {{ financiamentoCtaLabel }}
              </router-link>
              <router-link :to="ferramentaUrl('custo-total')" @click="irFerramenta" class="btn-secondary w-full text-center block text-sm">
                Calcular custo total
              </router-link>
              <router-link :to="ferramentaUrl('viabilidade')" @click="irFerramenta" class="btn-secondary w-full text-center block text-sm">
                Analisar viabilidade
              </router-link>
              <router-link :to="ferramentaUrl('lance')" @click="irFerramenta" class="btn-secondary w-full text-center block text-sm">
                Calcular lance máximo
              </router-link>
              <button @click="alternarComparacao" class="btn-secondary w-full text-center text-sm inline-flex items-center justify-center gap-1.5"
                :class="naComparacao ? '!text-brand-600 !border-brand-300 !bg-brand-50' : ''" :aria-pressed="naComparacao">
                <AppIcon name="scale" class="w-4 h-4" />
                {{ naComparacao ? 'Na comparação' : 'Comparar' }}
              </button>
              <router-link v-if="naComparacao" :to="{ path: '/comparar', query: compareQuery }" @click="irFerramenta" class="btn-primary w-full text-center block text-sm">
                Comparar agora →
              </router-link>
              <p class="text-[11px] text-gray-400">Cálculos educativos com dados conhecidos pré-preenchidos (editáveis).</p>
            </div>
            <div class="flex gap-2">
              <button @click="fav.toggle(imovel)" class="flex-1 text-center transition-all inline-flex items-center justify-center gap-1.5"
                :class="fav.isFav(imovel.numeroImovel) ? 'bg-red-50 border-red-300 text-red-600 hover:bg-red-100 font-semibold px-5 py-2.5 rounded-xl border' : 'btn-secondary'">
                <AppIcon name="heart" class="w-4 h-4" :fill="fav.isFav(imovel.numeroImovel) ? 'currentColor' : 'none'" />
                {{ fav.isFav(imovel.numeroImovel) ? 'Favoritado' : 'Favoritar' }}
              </button>
              <div class="relative">
                <button @click="showShare = !showShare" aria-label="Compartilhar imóvel" title="Compartilhar imóvel" class="btn-secondary px-3 py-2.5 hover:bg-brand-50 hover:border-brand-300 hover:text-brand-600 transition-all">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
                </button>
                <transition enter-active-class="transition ease-out duration-150" enter-from-class="opacity-0 scale-95 translate-y-1" enter-to-class="opacity-100 scale-100 translate-y-0" leave-active-class="transition ease-in duration-100" leave-from-class="opacity-100 scale-100 translate-y-0" leave-to-class="opacity-0 scale-95 translate-y-1">
                  <div v-show="showShare" class="absolute right-0 mt-2 w-56 bg-surface rounded-xl border border-gray-200 shadow-xl z-50 p-2 ring-1 ring-black/5 max-lg:fixed max-lg:right-3 max-lg:bottom-20 max-lg:mt-0">
                    <div class="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-3 pt-1 pb-2">Compartilhar</div>
                    <button v-if="canNativeShare" @click="shareNative" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-brand-50 hover:text-brand-700 rounded-lg transition-colors w-full text-left">
                      <span class="w-8 h-8 rounded-lg bg-brand-100 flex items-center justify-center text-brand-600">↗</span>
                      Compartilhar…
                    </button>
                    <a :href="shareWhatsApp" target="_blank" rel="noopener noreferrer" @click="trackShare('whatsapp')" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-green-50 hover:text-green-700 rounded-lg transition-colors">
                      <span class="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492l4.625-1.476A11.93 11.93 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75c-2.115 0-4.142-.657-5.856-1.898l-.42-.282-2.744.876.88-2.672-.306-.449A9.72 9.72 0 012.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75z"/></svg>
                      </span>
                      WhatsApp
                    </a>
                    <a :href="shareTelegram" target="_blank" rel="noopener noreferrer" @click="trackShare('telegram')" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">
                      <span class="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                      </span>
                      Telegram
                    </a>
                    <a :href="shareFacebook" target="_blank" rel="noopener noreferrer" @click="trackShare('facebook')" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg transition-colors">
                      <span class="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                      </span>
                      Facebook
                    </a>
                    <a :href="shareLinkedIn" target="_blank" rel="noopener noreferrer" @click="trackShare('linkedin')" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">
                      <span class="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">in</span>
                      LinkedIn
                    </a>
                    <a :href="shareX" target="_blank" rel="noopener noreferrer" @click="trackShare('x')" class="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 rounded-lg transition-colors">
                      <span class="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-800">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                      </span>
                      X (Twitter)
                    </a>
                    <div class="border-t border-gray-100 mt-1 pt-1">
                      <button @click="copyLink" class="flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors w-full text-left" :class="linkCopiado ? 'text-green-600 bg-green-50' : 'text-gray-700 hover:bg-gray-50'">
                        <span class="w-8 h-8 rounded-lg flex items-center justify-center" :class="linkCopiado ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'">
                          <svg v-if="!linkCopiado" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/></svg>
                          <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                        </span>
                        {{ linkCopiado ? 'Link copiado!' : 'Copiar link' }}
                      </button>
                    </div>
                  </div>
                </transition>
              </div>
            </div>

            <!-- Aviso -->
            <div class="bg-blue-50 rounded-xl p-4 text-xs text-blue-700 leading-relaxed">
              <strong>Aviso legal:</strong> As informações são extraídas de listas públicas da CAIXA.
              Os documentos oficiais (edital e matrícula) são disponibilizados pela Caixa Econômica Federal e podem conter dados pessoais de terceiros.
              O Imovue não armazena, republica ou edita esses documentos; apenas direciona o usuário para a fonte oficial.
              Confirme os dados diretamente no site oficial antes de tomar qualquer decisão.
            </div>

            <!-- Afiliado -->
          </div>
        </div>
      </div>
    </div>

    <!-- Barra fixa mobile -->
    <div class="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-gray-200 p-3 flex gap-2 z-40 shadow-lg">
      <button @click="fav.toggle(imovel)" aria-label="Favoritar imóvel"
        class="px-4 py-2.5 rounded-xl border font-semibold text-sm transition-colors"
        :class="fav.isFav(imovel.numeroImovel) ? 'bg-red-50 border-red-300 text-red-600' : 'border-gray-300 text-gray-600'">
        <AppIcon name="heart" class="w-5 h-5" :fill="fav.isFav(imovel.numeroImovel) ? 'currentColor' : 'none'" />
      </button>
      <button @click="showShare = !showShare" aria-label="Compartilhar imóvel" title="Compartilhar imóvel" class="px-4 py-2.5 rounded-lg border border-gray-300 text-gray-600 text-sm">↗</button>
      <a :href="imovel.urlOficial" target="_blank" rel="noopener" @click="trackOfficialClick" class="btn-primary flex-1 text-center text-sm">
        Ver no site oficial ↗
      </a>
    </div>
    <div class="lg:hidden h-20"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { UF_NOMES } from '@/constants/uf'
import PropertyImage from '@/components/PropertyImage.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useFavoritos } from '@/composables/useFavoritos'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import { buildCompareQuery } from '@/composables/useSmartSearch'
import { useSeoHead, getImovelSeo, getNotFoundSeo, SITE_URL } from '@/composables/useSeoHead'
import { useCatalogoStore } from '@/stores/catalogo'
import { dataService } from '@/services/dataService'
import type { Imovel } from '@/types'
import { getFinancingStatus, getFgtsStatus, getOccupancyStatus, isFinanciable as checkFinanciable, getGeoPrecision, geoPrecisionLabel } from '@/domain/property/knowledge'
import { summarizeTrail, formatObservedDate, type TrailSummary } from '@/domain/property/priceHistory'
import { computeAcquisition, defaultAcquisitionItems } from '@/domain/acquisition/acquisitionCosts'
import { formatCents } from '@/utils/format'
import { trackEvent } from '@/services/analytics'
import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION } from '@/config/map'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix Leaflet default icon (broken with bundlers)
let leafletReady = false
async function initLeaflet() {
  if (leafletReady) return
  const markerIcon2x = (await import('leaflet/dist/images/marker-icon-2x.png')).default
  const markerIcon = (await import('leaflet/dist/images/marker-icon.png')).default
  const markerShadow = (await import('leaflet/dist/images/marker-shadow.png')).default
  L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow })
  leafletReady = true
}

const props = defineProps<{ numero: string }>()
const store = useCatalogoStore()
const route = useRoute()
const router = useRouter()
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)

function voltarPesquisa() {
  if (!retorno.value) return
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}

const ferramentaUrl = (tool: 'financiamento' | 'custo-total' | 'viabilidade' | 'lance') => imovel.value
  ? `/ferramentas/${tool === 'lance' ? 'viabilidade?modo=lance&' : `${tool}?`}uf=${imovel.value.uf}&imovel=${encodeURIComponent(imovel.value.numeroImovel)}`
  : `/ferramentas/${tool === 'lance' ? 'viabilidade?modo=lance' : tool}`

const financiamentoCtaLabel = computed(() => {
  if (!imovel.value) return 'Simular financiamento'
  return getFinancingStatus(imovel.value).status === 'yes'
    ? 'Simular financiamento'
    : 'Simulação de financiamento (genérica)'
})

function irFerramenta(event?: MouseEvent) {
  const link = event?.currentTarget instanceof HTMLAnchorElement ? event.currentTarget : null
  const tool = /^\/ferramentas\/(financiamento|custo-total|viabilidade)$/.exec(link?.pathname ?? '')
  const toolName = tool && new URLSearchParams(link?.search).get('modo') === 'lance' ? 'lance-maximo' : tool?.[1]
  if (toolName && imovel.value) trackEvent('imovue_property_tool_clicked', { tool_name: toolName, property_id: imovel.value.numeroImovel, property_uf: imovel.value.uf })
  // Retorno à exploração: preserva o contexto anterior; sem contexto, a região do imóvel.
  if (!exp.readReturn() && imovel.value) {
    exp.captureReturn('/mapa', { uf: imovel.value.uf, cidade: imovel.value.cidade })
  }
}

const naComparacao = computed(() => (imovel.value ? exp.isCompared(imovel.value.numeroImovel) : false))
const compareQuery = computed(() => buildCompareQuery(exp.compare.value))

function alternarComparacao() {
  if (imovel.value) exp.toggleCompare(imovel.value.numeroImovel, imovel.value.uf)
}

function slugify(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const imovel = ref<Imovel | null>(null)
const loading = ref(true)
const mapEl = ref<HTMLElement>()
let detailMap: L.Map | null = null
const fav = useFavoritos()
const analise = ref<{ valorM2: number; medianaM2: number; ratio: number; classificacao: 'sub' | 'normal' | 'sobre' } | null>(null)
const trailSummary = ref<TrailSummary | null>(null)

const fmt = (v: number | null) => v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '-'

/** Economia real sobre a avaliação; null quando não há desconto positivo. */
const economiaVsAvaliacao = computed(() => {
  const im = imovel.value
  if (!im?.valorAvaliacao || !im?.precoVenda) return null
  const diff = im.valorAvaliacao - im.precoVenda
  return diff > 0 ? diff : null
})

const showShare = ref(false)
const linkCopiado = ref(false)
const canNativeShare = ref(false)

function shareDisplayName(value: string | null | undefined) {
  const text = String(value || '').trim().replace(/\s+/g, ' ')
  if (!text) return ''
  const lowercase = new Set(['a', 'as', 'ao', 'aos', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos'])
  return text.split(' ').map((word, index) => {
    const clean = word.toLocaleLowerCase('pt-BR')
    if (index > 0 && lowercase.has(clean)) return clean
    return clean.charAt(0).toLocaleUpperCase('pt-BR') + clean.slice(1)
  }).join(' ')
}

function shareCurrency(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return ''
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
}

const shareTitle = computed(() => {
  if (!imovel.value) return 'Imóvel da CAIXA com desconto'
  const im = imovel.value
  return `${shareDisplayName(im.tipoImovel || 'Imóvel')} da CAIXA em ${shareDisplayName(im.cidade || 'Brasil')}/${im.uf}`
})
const shareText = computed(() => {
  if (!imovel.value) return ''
  const im = imovel.value
  const details = [
    im.precoVenda ? `Preço: ${shareCurrency(im.precoVenda)}` : '',
    im.percentualDesconto ? `${Math.round(im.percentualDesconto)}% de desconto` : '',
    im.modalidadeVenda || '',
  ].filter(Boolean)
  return `${shareTitle.value}.${details.length ? ` ${details.join(' · ')}.` : ''} Imóvel nº ${im.numeroImovel}. Veja detalhes e condições no Imovue.`
})
const shareUrl = computed(() => `${SITE_URL}${window.location.pathname}`)
const shareWhatsApp = computed(() => `https://wa.me/?text=${encodeURIComponent(shareText.value + '\n' + shareUrl.value)}`)
const shareTelegram = computed(() => `https://t.me/share/url?url=${encodeURIComponent(shareUrl.value)}&text=${encodeURIComponent(shareText.value)}`)
const shareFacebook = computed(() => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl.value)}&quote=${encodeURIComponent(shareText.value)}`)
const shareLinkedIn = computed(() => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl.value)}`)
const shareX = computed(() => `https://x.com/intent/tweet?text=${encodeURIComponent(shareText.value)}&url=${encodeURIComponent(shareUrl.value)}`)
const trackShare = (network: string) => trackEvent('imovue_share', { network, property_id: imovel.value?.numeroImovel })
const shareNative = async () => {
  if (!imovel.value || !navigator.share) return
  try {
    await navigator.share({ title: shareTitle.value, text: shareText.value, url: shareUrl.value })
    trackShare('native')
    showShare.value = false
  } catch (error) {
    if ((error as DOMException).name !== 'AbortError') console.warn('Não foi possível compartilhar o imóvel.', error)
  }
}
const copyLink = async () => {
  await navigator.clipboard.writeText(shareUrl.value)
  trackShare('copy')
  linkCopiado.value = true
  setTimeout(() => { linkCopiado.value = false; showShare.value = false }, 1500)
}

const matriculaUrl = computed(() => {
  if (!imovel.value) return ''
  return `https://venda-imoveis.caixa.gov.br/editais/matricula/${imovel.value.uf}/${imovel.value.numeroImovel}.pdf`
})

// Análise Imovue computed
const precoM2 = computed(() => {
  if (!imovel.value?.precoVenda) return null
  const area = imovel.value.areaPrivativa || imovel.value.areaTerreno || imovel.value.areaTotal
  if (!area || area <= 0) return null
  return Math.round(imovel.value.precoVenda / area)
})

const custoAquisicao = computed(() => {
  const preco = imovel.value?.precoVenda
  if (preco == null || !Number.isFinite(preco) || preco <= 0) return null
  const cents = String(Math.round(preco * 100))
  try {
    return computeAcquisition({ schemaVersion: 1, precoCents: cents, itens: defaultAcquisitionItems(cents) })
  } catch {
    return null
  }
})

const financingLabel = computed(() => imovel.value ? getFinancingStatus(imovel.value).label : '')
const fgtsLabel = computed(() => getFgtsStatus().label)
const isFinanciable = computed(() => (imovel.value ? checkFinanciable(imovel.value) : false))
const geoLabel = computed(() => imovel.value ? geoPrecisionLabel(getGeoPrecision(imovel.value)) : '')

const score = ref(0)

const modalidadeExplicacao = computed(() => {
  const m = imovel.value?.modalidadeVenda || ''
  if (m.includes('Direta')) return 'Venda Direta — proposta direta à Caixa, sem disputa de lances'
  if (m.includes('Online')) return 'Venda Online — lances pela internet com prazo definido'
  if (m.includes('Licitação')) return 'Licitação Aberta — concorrência pública com envelopes de proposta'
  if (m.includes('Leilão')) return 'Leilão — arrematação pelo maior lance'
  return m || 'Consultar edital para detalhes da modalidade'
})

const ocupacaoExplicacao = computed(() => {
  if (!imovel.value) return ''
  return getOccupancyStatus(imovel.value).label
})

onMounted(async () => {
  canNativeShare.value = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  retorno.value = exp.readReturn()
  await carregar()
})

/** Navegação interna detalhe→detalhe reutiliza o componente: recarrega tudo. */
watch(() => [props.numero, route.query.uf], () => { void carregar() })

let versaoCarga = 0
async function carregar() {
  const versao = ++versaoCarga
  teardownDetailMap()
  loading.value = true
  imovel.value = null
  analise.value = null
  trailSummary.value = null
  score.value = 0
  try {
    const ufHint = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
    const uf = Object.prototype.hasOwnProperty.call(UF_NOMES, ufHint) ? ufHint : store.ufSelecionada
    if (uf) {
      imovel.value = (await dataService.detalhe(uf, props.numero)) ?? null
    }
    if (!imovel.value) {
      // Busca em todas as UFs se não achou na selecionada
      const ufs = await dataService.ufsDisponiveis()
      for (const u of ufs) {
        if (u === uf) continue
        const found = await dataService.detalhe(u, props.numero)
        if (found) { imovel.value = found; store.ufSelecionada = u; break }
      }
    }
  } finally {
    if (versao === versaoCarga) loading.value = false
    else return // navegação rápida: resposta atrasada descartada
  }
  if (imovel.value && versao === versaoCarga) {
    trackEvent('imovue_property_view', {
      property_id: imovel.value.numeroImovel,
      property_uf: imovel.value.uf,
      property_city: imovel.value.cidade,
      property_type: imovel.value.tipoImovel,
      property_discount: imovel.value.percentualDesconto,
      property_price: imovel.value.precoVenda,
      property_sale_type: imovel.value.modalidadeVenda,
      property_financing: imovel.value.financiamento,
    })
    analise.value = await dataService.getAnalisePreco(imovel.value)
    if (versao !== versaoCarga) return
    const hist = await dataService.getHistorico()
    const trail = hist?.properties[imovel.value.numeroImovel]
    if (hist && trail) trailSummary.value = summarizeTrail(trail, hist.collections)
    if (versao !== versaoCarga) return
    const stats = await dataService.estatisticas(imovel.value.uf)
    if (versao === versaoCarga) score.value = dataService.calcScore(imovel.value, stats.precoMedio)
  }
}

function trackOfficialClick() {
  if (!imovel.value) return
  trackEvent('imovue_official_click', {
    property_id: imovel.value.numeroImovel,
    property_uf: imovel.value.uf,
    property_city: imovel.value.cidade,
    property_type: imovel.value.tipoImovel,
    destination: 'caixa',
  })
}

useSeoHead(() => loading.value ? null : imovel.value ? getImovelSeo(imovel.value) : getNotFoundSeo(`/imovel/${props.numero}`))

watch(imovel, async (im) => {
  teardownDetailMap()
  if (!im?.lat || !im?.lng) return
  await nextTick()
  if (!mapEl.value || imovel.value !== im) return // navegação rápida: ignora mapa atrasado
  await initLeaflet()
  if (imovel.value !== im || !mapEl.value) return
  detailMap = L.map(mapEl.value).setView([im.lat, im.lng], 15)
  L.tileLayer(MAP_TILE_URL, { attribution: MAP_TILE_ATTRIBUTION }).addTo(detailMap)
  L.marker([im.lat, im.lng]).addTo(detailMap)
})

function teardownDetailMap() {
  if (detailMap) {
    detailMap.remove()
    detailMap = null
  }
}

onUnmounted(() => teardownDetailMap())
</script>
