<template>
  <div class="min-h-[calc(100vh-64px)] flex flex-col">
    <!-- Barra da exploração -->
    <div class="bg-surface border-b border-gray-200 px-4 py-2 shrink-0">
      <div class="flex items-center gap-2 flex-wrap">
        <nav class="flex items-center gap-1.5 text-xs text-gray-400" aria-label="Nível geográfico">
          <button @click="voltarBrasil" class="hover:text-brand-500 font-medium">Brasil</button>
          <template v-if="exp.uf.value">
            <span>/</span>
            <button @click="voltarUf" class="hover:text-brand-500 font-medium">{{ exp.uf.value }}</button>
          </template>
          <template v-if="exp.filtros.cidade">
            <span>/</span>
            <span class="text-gray-600">{{ exp.filtros.cidade }}</span>
          </template>
        </nav>
        <h1 class="text-sm font-bold text-gray-900">Explorar no mapa</h1>
        <div class="flex items-center gap-1 ml-auto" role="group" aria-label="Alternar visualização">
          <button @click="mudarView('lista')" :aria-pressed="exp.view.value === 'lista'"
            class="view-btn md:hidden" :class="{ 'view-btn-active': exp.view.value === 'lista' }">Lista</button>
          <button @click="mudarView('mapa')" :aria-pressed="exp.view.value === 'mapa'"
            class="view-btn md:hidden" :class="{ 'view-btn-active': exp.view.value === 'mapa' }">Mapa</button>
        </div>
        <div class="flex items-center gap-1 flex-wrap" role="group" aria-label="Modo de exploração">
          <button v-for="m in MAP_MODES" :key="m" @click="mudarModo(m)" :aria-pressed="exp.modo.value === m"
            class="view-btn" :class="{ 'view-btn-active': exp.modo.value === m }">{{ MODE_META[m].title }}</button>
        </div>
      </div>
      <p v-if="coletaLabel" class="text-[11px] text-gray-400 mt-1">{{ coletaLabel }}</p>
      <p v-if="exp.notice.value" class="text-[11px] text-amber-700 mt-1" role="status">{{ exp.notice.value }}</p>
    </div>

    <!-- Visão Brasil (sem UF): resumos, sem pins nacionais -->
    <div v-if="!exp.uf.value" class="flex-1 overflow-auto">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 class="text-2xl font-extrabold text-gray-900">Explore o Brasil pelo mapa</h2>
        <p class="text-sm text-gray-500 mt-1">Escolha um estado para ver cidades e imóveis. Resumos gerais da coleta — selecione a região para filtrar.</p>
        <NationalMap v-if="resumo" :summary="resumo" @select="escolherUf" />
        <div v-if="loadingResumo" class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <div v-for="i in 8" :key="i" class="skeleton h-24 rounded-xl"></div>
        </div>
        <div v-else-if="resumo" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mt-6">
          <button v-for="r in resumo.porUf" :key="r.uf" @click="escolherUf(r.uf)"
            class="bg-surface border border-gray-200 rounded-xl p-4 text-left hover:border-brand-300 hover:shadow-sm transition-all">
            <div class="font-bold text-gray-900">{{ r.uf }}</div>
            <div class="text-xs text-gray-500 mt-1">{{ r.total.toLocaleString('pt-BR') }} imóveis · {{ r.comLocalizacao.toLocaleString('pt-BR') }} no mapa</div>
            <div class="text-xs text-green-700 mt-0.5">até {{ r.maiorDesconto }}% de desconto</div>
          </button>
        </div>
        <p v-else class="text-sm text-red-700 mt-6" role="alert">Não foi possível carregar o resumo nacional. <button class="underline" @click="loadResumo()">Tentar novamente</button></p>
        <div class="mt-8 text-center">
          <router-link to="/imoveis" class="text-sm font-medium text-brand-500 hover:text-brand-600">Prefere buscar por texto? Ir para a listagem →</router-link>
        </div>
      </div>
    </div>

    <!-- Exploração da UF -->
    <div v-else class="flex-1 md:flex-none flex flex-col min-h-0 md:h-[calc(100vh-4rem)] md:h-[calc(100dvh-4rem)] md:overflow-hidden">
      <!-- Filtros compartilhados -->
      <div class="bg-surface border-b border-gray-200 px-4 py-2 shrink-0">
        <div class="flex items-center gap-2 flex-wrap">
          <select v-model="ufSel" class="text-xs border border-gray-200 rounded px-2 py-1 font-medium" aria-label="Estado">
            <option v-for="u in ufsDisponiveis" :key="u" :value="u">{{ u }}</option>
          </select>
          <select v-model="exp.filtros.cidade" @change="onCidadeChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Cidade">
            <option :value="undefined">Todas as cidades</option>
            <option v-for="c in cidades" :key="c.nome" :value="c.nome">{{ c.nome }} ({{ c.count }})</option>
          </select>
          <select v-model="exp.filtros.tipoImovel" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Tipo">
            <option :value="undefined">Todos os tipos</option>
            <option v-for="t in tipos" :key="t" :value="t">{{ t }}</option>
          </select>
          <input v-model.number="exp.filtros.precoMax" @change="onFiltrosChange" type="number" min="0" placeholder="Preço máx" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Preço máximo" />
          <input v-model.number="exp.filtros.descontoMin" @change="onFiltrosChange" type="number" min="0" max="100" placeholder="Desc. mín %" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Desconto mínimo" />
          <input v-model.number="exp.filtros.scoreMin" @change="onFiltrosChange" type="number" min="0" max="91" placeholder="Score mín" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Score mínimo (0 a 91)" />
          <select v-model="exp.filtros.sort" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Ordenação">
            <option :value="undefined">Ordem do catálogo</option>
            <option value="percentualDesconto,desc">Maior desconto</option>
            <option value="precoVenda,asc">Menor preço</option>
            <option value="precoVenda,desc">Maior preço</option>
          </select>
          <select v-model="exp.filtros.financiamento" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Financiamento">
            <option :value="undefined">Financ.: todos</option><option value="Sim">Aceita</option><option value="Não">Não aceita</option>
          </select>
          <select v-model="exp.filtros.ocupado" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Ocupação confirmada">
            <option :value="undefined">Ocupação: todas</option>
            <option :value="false">Desocupado</option><option :value="true">Ocupado</option>
          </select>
        </div>
        <div v-if="chips.length" class="flex flex-wrap gap-1.5 mt-2" aria-label="Filtros aplicados">
          <button v-for="chip in chips" :key="chip.key" @click="removerChip(chip.key)"
            class="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100 px-2 py-1 text-[11px]"
            :aria-label="`Remover filtro: ${chip.label}`">{{ chip.label }} <span aria-hidden="true">×</span></button>
        </div>
        <div class="flex items-center gap-2 flex-wrap mt-2 text-xs">
          <label class="inline-flex items-center gap-1 text-gray-600">
            <input type="checkbox" v-model="autoChk" class="accent-blue-600" /> Atualizar ao mover o mapa
          </label>
          <button @click="buscarNestaArea" class="link-btn">Buscar nesta área</button>
          <button @click="enquadrar" class="link-btn">Enquadrar resultados</button>
          <button v-if="exp.bounds.value" @click="limparArea" class="link-btn">Limpar área ({{ contagens.noRecorte }} no recorte)</button>
          <span class="text-gray-400 ml-auto">{{ contagens.filtrados }} filtrados · {{ contagens.posicionados }} no mapa · {{ contagens.semPosicao }} sem posição</span>
        </div>
        <p class="text-[11px] text-gray-400 mt-1">{{ legendMeta.legend }} {{ legendMeta.methodology }}</p>

        <details class="mt-2 border-t border-gray-100 pt-2 text-xs" :open="drawMode !== 'off' || showRegions || showSaved || exp.regions.value.length > 0">
        <summary class="cursor-pointer font-semibold text-gray-600 select-none">Área, regiões e pesquisas salvas</summary>
        <div class="flex items-center gap-2 flex-wrap mt-2">
          <span class="font-semibold text-gray-500">Área:</span>
          <template v-if="drawMode === 'off'">
            <button @click="startDraw" class="link-btn">Desenhar polígono</button>
            <button @click="drawMode = 'radius'" class="link-btn">Raio</button>
            <button @click="showRegions = !showRegions" class="link-btn" :aria-expanded="showRegions">Regiões ({{ exp.regions.value.length }}/{{ MAX_REGIONS }})</button>
            <button @click="showSaved = !showSaved" class="link-btn" :aria-expanded="showSaved">Pesquisas salvas</button>
          </template>
          <template v-else-if="drawMode === 'polygon'">
            <span class="text-gray-600">Toque no mapa ({{ draftVertices.length }}/{{ MAX_VERTICES }} vértices).</span>
            <button @click="finishDraw" class="link-btn font-bold">Concluir</button>
            <button @click="cancelDraw" class="link-btn">Cancelar</button>
          </template>
          <template v-else-if="drawMode === 'radius'">
            <span class="text-gray-600">{{ radiusCenter ? `Centro marcado` : 'Toque no mapa para marcar o centro' }}</span>
            <label class="inline-flex items-center gap-1 text-gray-600">Distância (km)
              <input v-model.number="radiusKm" type="number" min="0.1" max="500" step="0.5" class="text-xs border border-gray-200 rounded px-2 py-1 w-20" />
            </label>
            <button @click="applyRadius" class="link-btn font-bold">Aplicar raio</button>
            <button @click="cancelDraw" class="link-btn">Cancelar</button>
          </template>
          <template v-else>
            <span class="text-gray-600">Arraste os vértices e conclua.</span>
            <button @click="finishEdit" class="link-btn font-bold">Concluir edição</button>
            <button @click="cancelDraw" class="link-btn">Descartar</button>
          </template>
        </div>

        <div v-if="showRegions" class="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs">
          <h3 class="font-bold text-gray-900 mb-2">Regiões da pesquisa (união, sem duplicatas)</h3>
          <p v-if="!exp.regions.value.length" class="text-gray-500">Nenhuma região: valem filtros + viewport. Posições aproximadas; bairro/cidade por nome do catálogo, sem limite oficial.</p>
          <ul v-else class="space-y-1 mb-2">
            <li v-for="r in exp.regions.value" :key="r.id" class="flex items-center gap-2 bg-surface border border-gray-200 rounded px-2 py-1">
              <span class="flex-1">{{ regionLabel(r) }}</span>
              <button v-if="r.kind === 'polygon'" @click="startEdit(r)" class="link-btn">Editar</button>
              <button @click="exp.removeRegion(r.id)" class="link-btn" :aria-label="`Remover ${regionLabel(r)}`">Remover</button>
            </li>
          </ul>
          <div class="flex items-center gap-2 flex-wrap">
            <button v-if="exp.filtros.cidade" @click="addCityRegion" class="link-btn">+ Cidade atual ({{ exp.filtros.cidade }})</button>
            <label class="inline-flex items-center gap-1 text-gray-600">Bairro
              <input v-model="bairroInput" placeholder="Nome do bairro" class="text-xs border border-gray-200 rounded px-2 py-1 w-32" />
            </label>
            <button @click="addBairroRegion" class="link-btn">+ Bairro</button>
            <button v-if="exp.regions.value.length" @click="exp.clearRegions()" class="link-btn">Limpar regiões</button>
          </div>
        </div>

        <SavedSearchesPanel v-if="showSaved" @apply="applySavedSearch" />
        </details>

        <div v-if="(exp.modo.value as MapMode) === 'preco-m2'" class="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs">
          <h3 class="font-bold text-gray-900 mb-1">Medianas de R$/m² por cidade+tipo (mín. 5 válidos)</h3>
          <p v-if="!medians.valid.length" class="text-gray-500">Dados insuficientes para medianas neste recorte — sem valor sintético.</p>
          <ul v-else class="grid sm:grid-cols-2 gap-x-4 gap-y-1">
            <li v-for="m in medians.valid.slice(0, 8)" :key="m.cidade + m.base" class="flex justify-between gap-2">
              <span>{{ m.cidade }} <span class="text-gray-400">({{ m.base === 'privativa' ? 'privativa' : 'terreno' }}, n={{ m.amostra }})</span></span>
              <strong>R$ {{ m.mediana.toLocaleString('pt-BR') }}/m²</strong>
            </li>
          </ul>
          <p v-if="medians.insufficient.length" class="text-gray-400 mt-1">{{ medians.insufficient.length }} grupo(s) sem amostra mínima.</p>
        </div>

        <div v-if="(exp.modo.value as MapMode) === 'concentracao'" class="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs">
          <h3 class="font-bold text-gray-900 mb-1">Oferta observada por cidade (contagens, não demanda)</h3>
          <ul class="grid sm:grid-cols-2 gap-x-4 gap-y-1">
            <li v-for="row in concentration.slice(0, 8)" :key="row.cidade" class="flex justify-between gap-2">
              <span>{{ row.cidade }} <span class="text-gray-400">({{ row.comPosicao }} no mapa, {{ row.semPosicao }} sem posição)</span></span>
              <strong>{{ row.total }}</strong>
            </li>
          </ul>
        </div>
      </div>

      <!-- Erro / vazio de carga -->
      <div v-if="loadError" class="p-6 text-center" role="alert">
        <p class="text-sm text-red-700">Não foi possível carregar os imóveis de {{ exp.uf.value }}.</p>
        <button class="btn-secondary mt-3" @click="loadUfData(exp.uf.value)">Tentar novamente</button>
      </div>
      <div v-else-if="loading" class="p-6 text-center text-sm text-gray-500">Carregando imóveis…</div>

      <!-- Lista + mapa -->
      <div v-else class="relative flex-1 flex min-h-0 md:grid md:grid-cols-[400px_1fr] md:overflow-hidden">
        <!-- Lista (sempre acessível: teclado, leitor de tela, sem coordenadas) -->
        <section :class="exp.view.value === 'lista' ? 'flex-1 overflow-auto' : 'hidden'"
          class="md:flex md:flex-col md:min-h-0 md:border-r md:border-gray-200 bg-gray-50" aria-label="Resultados">
          <div class="p-3 space-y-2 overflow-auto min-h-0">
            <div v-if="!lista.length && !semPosicaoVisiveis.length" class="text-center py-10 text-sm text-gray-500">
              Nenhum imóvel para estes filtros. Ajuste os critérios ou limpe a área.
            </div>
            <article v-for="im in lista" :key="im.numeroImovel"
              class="bg-surface border rounded-xl p-3"
              :class="isSelected(im) ? 'border-brand-500 ring-1 ring-brand-200' : 'border-gray-200'">
              <button @click="onSelect(im, 'lista', $event)" class="w-full text-left"
                :aria-current="isSelected(im) ? 'true' : undefined">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold text-gray-900">{{ im.tipoImovel || 'Imóvel' }} em {{ im.cidade }}</span>
                  <span v-if="metric(im).hot" class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">{{ metric(im).secondary }}</span>
                  <span v-else class="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{{ metric(im).secondary }}</span>
                </div>
                <p class="text-xs text-gray-400 mt-0.5">{{ im.bairro }} — {{ im.uf }}</p>
                <p class="text-sm font-bold text-gray-900 mt-1">R$ {{ (im.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
              </button>
              <button @click="exp.toggleCompare(im.numeroImovel, im.uf)" :aria-pressed="exp.isCompared(im.numeroImovel)"
                class="mt-1 text-[11px] font-semibold" :class="exp.isCompared(im.numeroImovel) ? 'text-brand-600' : 'text-gray-400 hover:text-brand-500'">
                {{ exp.isCompared(im.numeroImovel) ? '✓ Na comparação' : '+ Comparar' }}
              </button>
            </article>
            <button v-if="visiveis < posicionados.length" @click="visiveis += 60"
              class="w-full text-center text-xs font-medium text-brand-500 hover:text-brand-600 py-2">
              Mostrar mais ({{ posicionados.length - visiveis }} restantes)
            </button>
            <div v-if="semPosicaoVisiveis.length" class="pt-2">
              <h3 class="text-xs font-semibold text-gray-500 px-1 mb-1">Sem posição no mapa ({{ contagens.semPosicao }}) — presença na área não pode ser confirmada</h3>
              <div class="space-y-2">
                <article v-for="im in semPosicaoVisiveis" :key="im.numeroImovel"
                  class="bg-surface border border-dashed rounded-xl p-3"
                  :class="isSelected(im) ? 'ring-1 ring-brand-200 border-brand-500' : 'border-gray-300'">
                  <button @click="onSelect(im, 'lista', $event)" class="w-full text-left">
                    <span class="text-sm font-semibold text-gray-900">{{ im.tipoImovel || 'Imóvel' }} em {{ im.cidade }} — {{ im.bairro }}</span>
                    <p class="text-sm font-bold text-gray-900 mt-1">R$ {{ (im.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
                  </button>
                  <button @click="exp.toggleCompare(im.numeroImovel, im.uf)" :aria-pressed="exp.isCompared(im.numeroImovel)"
                    class="mt-1 text-[11px] font-semibold" :class="exp.isCompared(im.numeroImovel) ? 'text-brand-600' : 'text-gray-400 hover:text-brand-500'">
                    {{ exp.isCompared(im.numeroImovel) ? '✓ Na comparação' : '+ Comparar' }}
                  </button>
                </article>
              </div>
              <button v-if="semPosicaoLimit < contagens.semPosicao" @click="semPosicaoLimit += 20"
                class="w-full text-xs text-brand-500 py-2">Mostrar mais sem posição ({{ contagens.semPosicao - semPosicaoLimit }} restantes)</button>
            </div>
            <button @click="abrirLista" class="block w-full text-center text-xs text-brand-500 hover:text-brand-600 py-3">
              Abrir estes filtros na listagem →
            </button>
          </div>
        </section>

        <!-- Mapa -->
        <section :class="exp.view.value === 'mapa' ? 'flex-1 relative min-h-[60vh]' : 'hidden'"
          class="md:block md:relative md:min-h-0" aria-label="Mapa de imóveis">
          <div ref="mapEl" tabindex="0" class="absolute inset-0 z-0" role="application" aria-label="Mapa interativo dos imóveis filtrados"></div>
          <p v-if="tileError" class="absolute top-2 left-2 right-2 sm:right-auto z-10 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-3 py-2" role="alert">
            Mapa indisponível no momento — a lista continua funcionando. <button class="underline font-medium" @click="recarregarTiles">Tentar novamente</button>
          </p>
          <p v-if="!contagens.posicionados" class="absolute top-2 left-2 z-10 bg-surface/90 text-xs text-gray-500 rounded-lg px-3 py-2">
            Sem posições para exibir — use a lista. Zoom não converte aproximação em endereço exato.
          </p>


        </section>
          <!-- Painel do imóvel selecionado -->
          <div v-if="selecionado" ref="panelRef" tabindex="-1"            class="fixed sm:absolute z-20 bg-surface border border-gray-200 shadow-xl rounded-xl p-4
                   left-2 right-2 bottom-2 max-h-[55%] overflow-auto
                   sm:left-auto sm:right-3 sm:top-3 sm:bottom-auto sm:w-80 sm:max-h-[calc(100%-1.5rem)]" role="dialog" aria-label="Imóvel selecionado">
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="text-xs text-gray-400">{{ selecionado.cidade }} / {{ selecionado.bairro }} — {{ selecionado.uf }}</p>
                <h3 class="font-bold text-gray-900">{{ selecionado.tipoImovel || 'Imóvel' }}</h3>
              </div>
              <button @click="fecharPainel" class="text-gray-400 hover:text-gray-600 text-lg leading-none px-1" aria-label="Fechar painel (Esc)">×</button>
            </div>
            <p class="text-xl font-bold text-gray-900 mt-1">R$ {{ (selecionado.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
            <p v-if="descontoPainel" class="text-xs text-green-700 font-medium">{{ descontoPainel }}</p>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-xs font-bold px-2 py-0.5 rounded" :class="scoreBand(selecionadoScore).classes">★ {{ selecionadoScore }}/91 · {{ scoreBand(selecionadoScore).label }}</span>
            </div>
            <dl class="text-xs text-gray-600 mt-2 space-y-1">
              <div v-if="areaPainel" class="flex justify-between"><dt>Área</dt><dd class="font-medium">{{ areaPainel }}</dd></div>
              <div class="flex justify-between"><dt>Financiamento</dt><dd class="font-medium text-right">{{ financingPainel }}</dd></div>
              <div class="flex justify-between"><dt>Ocupação</dt><dd class="font-medium text-right">{{ ocupacaoPainel }}</dd></div>
              <div class="flex justify-between"><dt>Localização</dt><dd class="font-medium text-right">{{ geoPainel }}</dd></div>
              <div v-if="coincidentes > 1" class="flex justify-between"><dt>Nesta referência</dt><dd class="font-medium">{{ coincidentes }} imóveis (ponto aproximado compartilhado)</dd></div>
            </dl>
            <div class="flex gap-2 mt-3">
              <button @click="fav.toggle(selecionado)" class="btn-secondary flex-1 text-sm inline-flex items-center justify-center gap-1.5"
                :class="fav.isFav(selecionado.numeroImovel) ? '!text-red-600 !border-red-300 !bg-red-50' : ''">
                <svg class="w-4 h-4" :fill="fav.isFav(selecionado.numeroImovel) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
                {{ fav.isFav(selecionado.numeroImovel) ? 'Favoritado' : 'Favoritar' }}
              </button>
              <router-link :to="`/imovel/${selecionado.numeroImovel}?uf=${selecionado.uf}`" @click="irDetalhe" class="btn-primary flex-1 text-center text-sm">Detalhes →</router-link>
            </div>
            <div class="flex gap-2 mt-2">
              <router-link :to="`/ferramentas/custo-total?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs">Custo total</router-link>
              <router-link :to="`/ferramentas/financiamento?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs" :title="financiamentoTitle">{{ financiamentoCta }}</router-link>
            </div>
            <div class="flex gap-2 mt-2">
              <router-link :to="`/ferramentas/viabilidade?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs">Analisar viabilidade</router-link>
              <router-link :to="`/ferramentas/viabilidade?modo=lance&uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs">Lance máximo</router-link>
            </div>
            <button @click="exp.toggleCompare(selecionado.numeroImovel, selecionado.uf)" :aria-pressed="exp.isCompared(selecionado.numeroImovel)"
              class="mt-2 w-full text-center text-xs font-semibold rounded-lg border px-3 py-2"
              :class="exp.isCompared(selecionado.numeroImovel) ? 'border-brand-500 text-brand-600 bg-brand-50' : 'border-gray-200 text-gray-500'">
              {{ exp.isCompared(selecionado.numeroImovel) ? '✓ Na comparação' : '+ Comparar este imóvel' }}
            </button>
          </div>
      </div>
    </div>

    <!-- Barra de comparação -->
    <div v-if="exp.compare.value.length" class="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-brand-800 text-white rounded-full shadow-xl px-4 py-2 flex items-center gap-3 no-print">
      <span class="text-xs font-semibold">{{ exp.compare.value.length }}/3 na comparação</span>
      <button @click="irComparar" :disabled="exp.compare.value.length < 2" class="text-xs font-bold bg-surface text-gray-900 rounded-full px-3 py-1 disabled:opacity-50">
        Comparar →
      </button>
      <button @click="exp.clearCompare()" class="text-xs text-gray-300 hover:text-white" aria-label="Limpar comparação">×</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead } from '@/composables/useSeoHead'
import { useCatalogoStore } from '@/stores/catalogo'
import { useExplorationState } from '@/composables/useExplorationState'
import { useFavoritos } from '@/composables/useFavoritos'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { filterProperties, sortProperties, filterByScoreMin } from '@/services/propertySearch'
import { searchToQuery, describeSearch, parseExplorationQuery, buildCompareQuery } from '@/composables/useSmartSearch'
import { calcScore, averagePrice } from '@/domain/score/score'
import { MODE_META, MAP_MODES, pinMetric, scoreBand } from '@/domain/exploration/modes'
import { splitByBounds, type Bounds } from '@/domain/exploration/viewport'
import { explorationFilters, spatialResults } from '@/domain/exploration/results'
import NationalMap from '@/components/exploration/NationalMap.vue'
import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION } from '@/config/map'
import {
  applyRegions,
  MAX_REGIONS,
  MAX_VERTICES,
  regionLabel,
  validatePolygonRing,
  validateRadius,
  type Region,
} from '@/domain/spatial/regions'
import { cityPriceMedians, concentrationByCity, unitPrice } from '@/domain/spatial/aggregates'
import type { SavedSearch } from '@/services/savedSearches'
import SavedSearchesPanel from '@/components/exploration/SavedSearchesPanel.vue'
import { getFinancingStatus, getFgtsStatus, getOccupancyStatus, getGeoPrecision, geoPrecisionLabel } from '@/domain/property/knowledge'
import type { Imovel, ResumoBrasil, MapMode } from '@/types'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'

useSeoHead({ title: 'Explorar no mapa', description: 'Explore imóveis da Caixa pelo mapa: Brasil, estado, cidade e imóvel.', robots: 'noindex,follow' })

const route = useRoute()
const router = useRouter()
const store = useCatalogoStore()
const exp = useExplorationState()
const fav = useFavoritos()

const ufsDisponiveis = ref<string[]>([])
const resumo = ref<ResumoBrasil | null>(null)
const loadingResumo = ref(false)
const coletaRef = ref('')
const all = ref<Imovel[]>([])
const ufAvg = ref(0)
const scores = ref(new Map<string, number>())
const cidades = ref<{ nome: string; count: number }[]>([])
const tipos = ref<string[]>([])
const loading = ref(false)
const loadError = ref(false)
const tileError = ref(false)
const visiveis = ref(60)
const semPosicaoLimit = ref(20)
const mapEl = ref<HTMLElement>()
const panelRef = ref<HTMLElement>()

let map: L.Map | null = null
let mapContainer: HTMLElement | null = null
let cluster: any = null
let concentrationLayer: L.LayerGroup | null = null
let regionLayerGroup: L.LayerGroup | null = null
let tileLayer: L.TileLayer | null = null
let suppressMove = false
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let requestVersion = 0
let syncing = false
let selectionOrigin: HTMLElement | null = null

const ufSel = computed({
  get: () => exp.uf.value,
  set: (v: string) => { if (v) escolherUf(v) },
})
const autoChk = computed({
  get: () => exp.autoUpdate.value,
  set: (v: boolean) => { exp.setAutoUpdate(v) },
})

const coletaLabel = computed(() => coletaRef.value
  ? `Dados: ${coletaRef.value} · origem: listas públicas da CAIXA · posições aproximadas (bairro/cidade)`
  : '')

/* ---------- filtros / partição ---------- */

const baseFiltrados = computed(() => {
  const { scoreMin: _s, ...rest } = explorationFilters(exp.filtros, exp.regions.value)
  const filtered = filterProperties(all.value, rest)
  if (typeof exp.filtros.scoreMin === 'number') {
    return filterByScoreMin(filtered, im => scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value), exp.filtros.scoreMin)
  }
  return filtered
})

const filtradosOrdenados = computed(() => sortProperties(baseFiltrados.value, exp.filtros.sort))
/* Regiões (união) antes do recorte de viewport; sem regiões, equivale ao conjunto filtrado. */
const regioned = computed(() => applyRegions(filtradosOrdenados.value, exp.regions.value))
const particao = computed(() => spatialResults(filtradosOrdenados.value, exp.regions.value, exp.bounds.value))
const posicionados = computed(() => particao.value.inside.filter(im => im.lat != null && im.lng != null))
const lista = computed(() => posicionados.value.slice(0, visiveis.value))
const semPosicaoVisiveis = computed(() => particao.value.unpositioned.slice(0, semPosicaoLimit.value))

const contagens = computed(() => ({
  filtrados: filtradosOrdenados.value.length,
  posicionados: posicionados.value.length,
  semPosicao: particao.value.unpositioned.length,
  noRecorte: particao.value.inside.length,
}))

const legendMeta = computed(() => MODE_META[exp.modo.value as MapMode] ?? MODE_META.oportunidades)
const listaQuery = computed(() => exp.uf.value ? searchToQuery({ ...exp.filtros }, exp.uf.value) : {})

const chipKeys = ['cidade', 'bairro', 'tipoImovel', 'modalidade', 'financiamento', 'precoMin', 'precoMax', 'descontoMin', 'quartosMin', 'quartosMax', 'vagasMin', 'ocupado', 'scoreMin', 'sort'] as const
const chips = computed(() => chipKeys
  .filter(key => (exp.filtros[key] as unknown) != null && exp.filtros[key] !== '')
  .map(key => ({ key, label: describeSearch({ [key]: exp.filtros[key] }, null) })))

function metric(im: Imovel) {
  const mode = exp.modo.value as MapMode
  const unit = mode === 'preco-m2' ? unitPrice(im)?.value ?? null : null
  return pinMetric(im, scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value), mode, unit)
}

/* Etapa 0d · agregados do modo (medianas e concentração sobre o filtrado). */
const metricUniverse = computed(() => [...particao.value.inside, ...particao.value.unpositioned])
const medians = computed(() => cityPriceMedians(metricUniverse.value))
const concentration = computed(() => concentrationByCity(metricUniverse.value))

/* ---------- seleção / painel ---------- */

const selecionado = computed(() => {
  const s = exp.selection.value
  if (!s) return null
  return all.value.find(i => i.numeroImovel === s.numero) ?? null
})
const selecionadoScore = computed(() => selecionado.value
  ? (scores.value.get(selecionado.value.numeroImovel) ?? calcScore(selecionado.value, ufAvg.value)) : 0)
const descontoPainel = computed(() => {
  const im = selecionado.value
  if (!im?.percentualDesconto || im.percentualDesconto <= 0 || im.percentualDesconto > 100) return ''
  return `−${im.percentualDesconto.toFixed(0)}% sobre avaliação${im.valorAvaliacao ? ` (R$ ${im.valorAvaliacao.toLocaleString('pt-BR')})` : ''}`
})
const areaPainel = computed(() => {
  const im = selecionado.value
  const area = im?.areaPrivativa || im?.areaTerreno || im?.areaTotal
  return area && area > 0 ? `${area}m²` : ''
})
const financingPainel = computed(() => selecionado.value ? getFinancingStatus(selecionado.value).label : '')
const ocupacaoPainel = computed(() => {
  if (!selecionado.value) return ''
  const o = getOccupancyStatus(selecionado.value).label
  return `${o} · FGTS: ${getFgtsStatus().label}`
})
const geoPainel = computed(() => selecionado.value ? geoPrecisionLabel(getGeoPrecision(selecionado.value)) : '')
const coincidentes = computed(() => {
  const im = selecionado.value
  if (!im?.lat || !im?.lng) return 0
  const key = `${im.lat.toFixed(5)},${im.lng.toFixed(5)}`
  return posicionados.value.filter(p => `${p.lat!.toFixed(5)},${p.lng!.toFixed(5)}` === key).length
})

function isSelected(im: Imovel) {
  return exp.selection.value?.numero === im.numeroImovel
}

function onSelect(im: Imovel, origin: 'mapa' | 'lista', event?: MouseEvent) {
  void origin
  selectionOrigin = event?.currentTarget instanceof HTMLElement ? event.currentTarget : mapEl.value ?? null
  exp.select(im.numeroImovel, im.uf)
  if (im.lat != null && im.lng != null && map) {
    suppressMove = true
    map.panTo([im.lat, im.lng], { animate: true })
    setTimeout(() => { suppressMove = false }, 500)
  }
  trackEvent('imovue_map_property_selected', {
    property_id: im.numeroImovel, property_uf: im.uf,
    property_city: im.cidade, property_type: im.tipoImovel, mode: exp.modo.value,
  })
  syncUrl()
  nextTick(() => panelRef.value?.focus())
}

function fecharPainel() {
  exp.clearSelection()
  syncUrl()
  nextTick(() => { if (selectionOrigin?.isConnected) selectionOrigin.focus(); else mapEl.value?.focus() })
}

async function irDetalhe(event?: MouseEvent) {
  if (map) exp.camera.value = { lat: map.getCenter().lat, lng: map.getCenter().lng, zoom: map.getZoom() }
  const path = event?.currentTarget instanceof HTMLAnchorElement ? event.currentTarget.pathname : ''
  const tool = /^\/ferramentas\/([a-z-]+)$/.exec(path)
  if (tool && selecionado.value) trackEvent('imovue_property_tool_clicked', { tool_name: tool[1], property_id: selecionado.value.numeroImovel, property_uf: selecionado.value.uf })
  exp.captureReturn(route.path, exp.toQuery())
  const anchor = event?.currentTarget instanceof HTMLAnchorElement ? event.currentTarget : null
  if (anchor && event && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault()
    const destination = anchor.pathname + anchor.search + anchor.hash
    const origin = exp.readReturn()!
    await router.replace({ path: origin.path, query: origin.query })
    await router.push(destination)
  }
}

async function irComparar() {
  exp.captureReturn(route.path, exp.toQuery())
  const origin = exp.readReturn()!
  await router.replace({ path: origin.path, query: origin.query })
  await router.push({ path: '/comparar', query: buildCompareQuery(exp.compare.value) })
}

function abrirLista() {
  if (map) exp.camera.value = { lat: map.getCenter().lat, lng: map.getCenter().lng, zoom: map.getZoom() }
  exp.setView('lista')
  exp.captureReturn('/imoveis', exp.toQuery())
  const target = exp.readReturn()
  if (target) router.push({ path: target.path, query: target.query })
}

const financiamentoCta = computed(() => {
  if (!selecionado.value) return 'Simular financiamento'
  return getFinancingStatus(selecionado.value).status === 'yes' ? 'Simular financiamento' : 'Financiamento (genérico)'
})
const financiamentoTitle = computed(() => {
  if (!selecionado.value) return ''
  return getFinancingStatus(selecionado.value).status === 'yes'
    ? 'Anúncio financiável: preço pré-preenchido'
    : 'Elegibilidade não confirmada nos dados: ferramenta genérica, sem presumir aprovação'
})

function removerChip(key: (typeof chipKeys)[number]) {
  if (key === 'sort') exp.filtros.sort = ''
  else (exp.filtros[key] as unknown) = undefined
  visiveis.value = 60
  onFiltrosChange()
}

/* ---------- navegação geográfica ---------- */

function escolherUf(next: string) {
  exp.setUf(next)
  store.ufSelecionada = next
  visiveis.value = 60
  syncUrl()
  void loadUfData(next, true)
}

function voltarBrasil() {
  ++requestVersion
  loading.value = false
  teardownMap()
  exp.setUf('')
  store.ufSelecionada = ''
  syncUrl()
  void loadResumo()
}

function voltarUf() {
  exp.filtros.cidade = undefined
  visiveis.value = 60
  onFiltrosChange()
  if (map) enquadrar()
}

function onFiltrosChange() {
  visiveis.value = 60
  syncUrl()
}

function onCidadeChange() {
  visiveis.value = 60
  syncUrl()
  if (!map || !exp.filtros.cidade) return
  const items = posicionados.value.filter(i => i.cidade === exp.filtros.cidade)
  if (items.length) {
    suppressMove = true
    map.fitBounds(L.latLngBounds(items.map(i => [i.lat!, i.lng!] as [number, number])), { padding: [30, 30] })
    setTimeout(() => { suppressMove = false }, 500)
  }
}

function mudarModo(next: MapMode) {
  exp.setModo(next)
  trackEvent('imovue_exploration_view_changed', { view: exp.view.value, mode: next })
  syncUrl()
}

function mudarView(next: 'mapa' | 'lista') {
  exp.setView(next)
  trackEvent('imovue_exploration_view_changed', { view: next, mode: exp.modo.value })
  syncUrl()
  if (next === 'mapa') nextTick(() => map?.invalidateSize())
}

/* ---------- viewport ---------- */

function currentBounds(): Bounds | null {
  if (!map) return null
  const b = map.getBounds()
  return { south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() }
}

function onMoveEnd() {
  if (map) exp.camera.value = { lat: map.getCenter().lat, lng: map.getCenter().lng, zoom: map.getZoom() }
  if (suppressMove || !map || !exp.uf.value) return
  if (exp.regions.value.length) return
  if (!exp.autoUpdate.value) return
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    exp.bounds.value = currentBounds()
    trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'auto' })
  }, 300)
}

function buscarNestaArea() {
  if (exp.regions.value.length) { exp.notice.value = 'Remova as regiões selecionadas para buscar pela área visível.'; return }
  exp.bounds.value = currentBounds()
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'manual' })
}

function limparArea() {
  exp.bounds.value = null
}

function enquadrar() {
  if (!map) return
  const items = posicionados.value.length ? posicionados.value : all.value.filter(i => i.lat != null && i.lng != null)
  if (!items.length) return
  suppressMove = true
  map.fitBounds(L.latLngBounds(items.map(i => [i.lat!, i.lng!] as [number, number])), { padding: [30, 30] })
  setTimeout(() => { suppressMove = false }, 500)
}

/* ---------- dados ---------- */

function syncUrl() {
  if (syncing) return
  syncing = true
  router.replace({ path: '/mapa', query: exp.toQuery() }).finally(() => { syncing = false })
}

async function loadResumo() {
  loadingResumo.value = true
  try {
    resumo.value = await dataService.getResumoBrasil()
    const meta = await dataService.getMeta()
    coletaRef.value = meta
      ? `${new Date(meta.finishedAt || meta.generatedAt).toLocaleDateString('pt-BR')}${meta.collectionId ? ` · ${meta.collectionId}` : ''}`
      : (resumo.value ? new Date(resumo.value.generatedAt).toLocaleDateString('pt-BR') : '')
  } finally {
    loadingResumo.value = false
  }
}

async function loadUfData(ufParam: string, refit = false) {
  if (!ufParam) return
  const version = ++requestVersion
  loading.value = true
  loadError.value = false
  try {
    const [found, meta] = await Promise.all([
      dataService.listar(ufParam, { size: 99999 }, { strict: true }),
      dataService.getMeta(),
    ])
    if (version !== requestVersion) return // descarta resposta atrasada
    all.value = found.content
    ufAvg.value = averagePrice(all.value)
    const mapScores = new Map<string, number>()
    for (const im of all.value) mapScores.set(im.numeroImovel, calcScore(im, ufAvg.value))
    scores.value = mapScores
    const count = new Map<string, number>()
    for (const im of all.value) count.set(im.cidade, (count.get(im.cidade) || 0) + 1)
    cidades.value = [...count.entries()].map(([nome, c]) => ({ nome, count: c })).sort((a, b) => a.nome.localeCompare(b.nome))
    tipos.value = [...new Set(all.value.map(i => i.tipoImovel).filter(Boolean) as string[])].sort()
    coletaRef.value = meta
      ? `${new Date(meta.finishedAt || meta.generatedAt).toLocaleDateString('pt-BR')}${meta.collectionId ? ` · ${meta.collectionId}` : ''}`
      : ''
    // Seleção por entrada direta (?selecao=).
    const sel = exp.selection.value
    if (sel && sel.uf === ufParam) {
      const foundSel = all.value.find(i => i.numeroImovel === sel.numero)
      if (!foundSel) exp.notice.value = `Imóvel ${sel.numero} não encontrado em ${ufParam}.`
      else if (foundSel.lat != null && foundSel.lng != null && map) {
        suppressMove = true
        map.setView([foundSel.lat, foundSel.lng], Math.max(map.getZoom(), 13))
        setTimeout(() => { suppressMove = false }, 500)
      }
    }
    nextTick(() => {
      ensureMap()
      renderMarkers()
      if (refit) enquadrar()
    })
  } catch {
    if (version !== requestVersion) return
    loadError.value = true
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

/* ---------- mapa ---------- */

function formatPrice(v: number | null): string {
  if (!v) return '-'
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`
  return `${(v / 1000).toFixed(0)}k`
}

function renderMarkers() {
  if (!map) return
  if (cluster) { map.removeLayer(cluster); cluster = null }
  if (concentrationLayer) { map.removeLayer(concentrationLayer); concentrationLayer = null }
  if ((exp.modo.value as MapMode) === 'concentracao') {
    renderConcentration()
    return
  }
  const items = posicionados.value
  if (!items.length) return
  cluster = (L as any).markerClusterGroup({ maxClusterRadius: 40 })
  for (const im of items) {
    const score = scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value)
    const m = metric(im)
    const selected = isSelected(im)
    const faved = fav.isFav(im.numeroImovel)
    const icon = L.divIcon({
      className: '',
      html: `<div class="price-tag ${m.hot ? 'hot' : ''} ${selected ? 'selected' : ''} ${faved ? 'faved' : ''}">R$ ${formatPrice(im.precoVenda)}</div><div class="metric-tag">${m.secondary}</div>`,
      iconSize: [78, 42],
      iconAnchor: [39, 42],
    })
    const marker = L.marker([im.lat!, im.lng!], { icon, zIndexOffset: selected ? 1000 : 0 })
    marker.on('click', () => {
      if (drawMode.value !== 'off') return
      onSelect(im, 'mapa')
    })
    cluster.addLayer(marker)
  }
  map.addLayer(cluster)
}

function teardownMap() {
  if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
  cancelDraw()
  if (map) {
    map.off('moveend', onMoveEnd)
    map.off('zoomend', onMoveEnd)
    map.off('click', onMapClick)
    map.remove()
    map = null
    cluster = null
    concentrationLayer = null
    regionLayerGroup = null
    tileLayer = null
    mapContainer = null
  }
}

/** Garante o mapa no contêiner atual (a seção é remontada ao trocar Brasil↔UF). */
function ensureMap() {
  if (!mapEl.value) return
  if (map && mapContainer !== mapEl.value) teardownMap()
  if (map) return
  suppressMove = true
  map = L.map(mapEl.value)
  const camera = exp.camera.value
  map.setView(camera ? [camera.lat, camera.lng] : [-15.78, -47.93], camera?.zoom ?? 4)
  setTimeout(() => { suppressMove = false }, 500)
  mapContainer = mapEl.value
  tileLayer = L.tileLayer(MAP_TILE_URL, {
    attribution: MAP_TILE_ATTRIBUTION,
  })
  tileLayer.on('tileerror', () => { tileError.value = true })
  tileLayer.addTo(map)
  map.on('moveend', onMoveEnd)
  map.on('zoomend', onMoveEnd)
  map.on('click', onMapClick)
  regionLayerGroup = L.layerGroup().addTo(map)
  renderRegionLayers()
}

function recarregarTiles() {
  if (!map || !tileLayer) return
  tileError.value = false
  map.removeLayer(tileLayer)
  tileLayer = L.tileLayer(MAP_TILE_URL, {
    attribution: MAP_TILE_ATTRIBUTION,
  })
  tileLayer.on('tileerror', () => { tileError.value = true })
  tileLayer.addTo(map)
}

/* ---------- desenho, regiões e pesquisas salvas (Etapa 0d) ---------- */

const drawMode = ref<'off' | 'polygon' | 'edit' | 'radius'>('off')
const draftVertices = ref<[number, number][]>([])
const radiusCenter = ref<{ lat: number; lng: number } | null>(null)
const radiusKm = ref(5)
const editingId = ref<string | null>(null)
const showRegions = ref(false)
const showSaved = ref(false)
const bairroInput = ref('')

let previewLayers: L.Layer[] = []
let vertexHandles: L.Marker[] = []
let editWorking: [number, number][] | null = null
let radiusMarker: L.Marker | null = null

function newRegionId(): string {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
}

function clearPreview() {
  if (!map) return
  for (const layer of previewLayers) map.removeLayer(layer)
  for (const marker of vertexHandles) map.removeLayer(marker)
  previewLayers = []
  vertexHandles = []
  if (radiusMarker && drawMode.value !== 'radius') {
    map.removeLayer(radiusMarker)
    radiusMarker = null
  }
}

function renderPreview() {
  if (!map) return
  clearPreview()
  const latlngs = draftVertices.value.map(([lng, lat]) => [lat, lng] as [number, number])
  for (const [lat, lng] of latlngs) {
    const dot = L.circleMarker([lat, lng], { radius: 4, color: '#1d4ed8', fillOpacity: 1 })
    dot.addTo(map)
    previewLayers.push(dot)
  }
  if (latlngs.length >= 2) {
    const line = L.polyline(latlngs, { color: '#1d4ed8', dashArray: '6 6' })
    line.addTo(map)
    previewLayers.push(line)
  }
  if (latlngs.length >= 3) {
    const poly = L.polygon(latlngs, { color: '#1d4ed8', weight: 2, fillOpacity: 0.12 })
    poly.addTo(map)
    previewLayers.push(poly)
  }
}

function onMapClick(e: L.LeafletMouseEvent) {
  if (drawMode.value === 'polygon') {
    if (draftVertices.value.length >= MAX_VERTICES) {
      exp.notice.value = `Limite de ${MAX_VERTICES} vértices por polígono. Conclua ou cancele o desenho.`
      return
    }
    const latlng = e.latlng as { lat: number; lng: number }
    draftVertices.value = [...draftVertices.value, [latlng.lng, latlng.lat]]
    renderPreview()
  } else if (drawMode.value === 'radius') {
    const latlng = e.latlng as { lat: number; lng: number }
    radiusCenter.value = { lat: latlng.lat, lng: latlng.lng }
    if (map) {
      if (radiusMarker) map.removeLayer(radiusMarker)
      radiusMarker = L.marker([latlng.lat, latlng.lng]).addTo(map)
    }
  }
}

function startDraw() {
  cancelDraw()
  if (!map) return
  drawMode.value = 'polygon'
  draftVertices.value = []
  map.doubleClickZoom.disable()
}

function cancelDraw() {
  drawMode.value = 'off'
  editingId.value = null
  editWorking = null
  draftVertices.value = []
  clearPreview()
  if (radiusMarker && map) {
    map.removeLayer(radiusMarker)
    radiusMarker = null
  }
  if (map) map.doubleClickZoom.enable()
  renderRegionLayers()
}

function finishDraw() {
  const checked = validatePolygonRing(draftVertices.value)
  if (!checked.ok) {
    exp.notice.value = checked.message
    return
  }
  const region: Region = { id: newRegionId(), kind: 'polygon', name: `Área ${exp.regions.value.length + 1}`, ring: checked.ring }
  if (!exp.addRegion(region)) return
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'desenho' })
  cancelDraw()
  syncUrl()
}

function startEdit(region: Region) {
  if (region.kind !== 'polygon' || !map) return
  cancelDraw()
  drawMode.value = 'edit'
  editingId.value = region.id
  editWorking = region.ring.filter((p, i, arr) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1])
  if (editWorking.length > 1) {
    const first = editWorking[0]
    const last = editWorking[editWorking.length - 1]
    if (first[0] === last[0] && first[1] === last[1]) editWorking.pop()
  }
  renderEditHandles()
}

function renderEditHandles() {
  if (!map || !editWorking) return
  for (const marker of vertexHandles) map.removeLayer(marker)
  vertexHandles = []
  editWorking.forEach(([lng, lat], idx) => {
    const marker = L.marker([lat, lng], { draggable: true })
    marker.on('dragend', () => {
      const pos = marker.getLatLng() as { lat: number; lng: number }
      if (editWorking) editWorking[idx] = [pos.lng, pos.lat]
      renderRegionLayers()
      renderEditHandles()
    })
    marker.addTo(map!)
    vertexHandles.push(marker)
  })
}

function finishEdit() {
  if (!editingId.value || !editWorking) {
    cancelDraw()
    return
  }
  const checked = validatePolygonRing(editWorking)
  if (!checked.ok) {
    exp.notice.value = `${checked.message} Edição descartada; área original preservada.`
    cancelDraw()
    return
  }
  const id = editingId.value
  const current = exp.regions.value
  const original = current.find(r => r.id === id)
  exp.removeRegion(id)
  if (original && original.kind === 'polygon') {
    exp.addRegion({ ...original, ring: checked.ring })
  }
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'desenho' })
  cancelDraw()
  syncUrl()
}

function applyRadius() {
  if (!radiusCenter.value) {
    exp.notice.value = 'Toque no mapa para marcar o ponto de referência do raio.'
    return
  }
  const checked = validateRadius(radiusCenter.value, radiusKm.value)
  if (!checked.ok) {
    exp.notice.value = checked.message
    return
  }
  const region: Region = {
    id: newRegionId(), kind: 'radius', name: `Raio de ${radiusKm.value} km`,
    center: { ...radiusCenter.value }, km: radiusKm.value,
  }
  if (!exp.addRegion(region)) return
  radiusCenter.value = null
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'raio' })
  cancelDraw()
  syncUrl()
}

function addCityRegion() {
  const cidade = exp.filtros.cidade
  if (!cidade) return
  if (!exp.addRegion({ id: newRegionId(), kind: 'city', name: cidade, cidade })) return
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'regiao' })
  syncUrl()
}

function addBairroRegion() {
  const cidade = exp.filtros.cidade
  const bairro = bairroInput.value.trim().slice(0, 80)
  if (!cidade) {
    exp.notice.value = 'Escolha uma cidade antes de adicionar o bairro.'
    return
  }
  if (!bairro) {
    exp.notice.value = 'Informe o nome do bairro.'
    return
  }
  if (!exp.addRegion({ id: newRegionId(), kind: 'neighborhood', name: `${bairro} (${cidade})`, cidade, bairro })) return
  bairroInput.value = ''
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'regiao' })
  syncUrl()
}

function renderRegionLayers() {
  if (!map || !regionLayerGroup) return
  regionLayerGroup.clearLayers()
  for (const region of exp.regions.value) {
    if (region.kind === 'polygon') {
      L.polygon(region.ring.map(([lng, lat]) => [lat, lng] as [number, number]), { color: '#7c3aed', weight: 2, fillOpacity: 0.1 }).addTo(regionLayerGroup)
    } else if (region.kind === 'radius') {
      L.circle([region.center.lat, region.center.lng], { radius: region.km * 1000, color: '#7c3aed', weight: 2, fillOpacity: 0.08 }).addTo(regionLayerGroup)
    }
  }
}

function applySavedSearch(s: SavedSearch) {
  exp.setUf(s.uf)
  for (const key of Object.keys(exp.filtros) as (keyof typeof exp.filtros)[]) delete exp.filtros[key]
  Object.assign(exp.filtros, s.filtros)
  exp.setModo(s.modo)
  exp.setView(s.view)
  exp.replaceRegions(s.regions)
  store.ufSelecionada = s.uf
  visiveis.value = 60
  const when = new Date(s.savedAt).toLocaleDateString('pt-BR')
  exp.notice.value = `Pesquisa "${s.nome}" restaurada de ${when} — imóveis podem ter mudado. Pesquisa salva não envia notificações.`
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'pesquisa-salva' })
  syncUrl()
  void loadUfData(s.uf, true)
}

function renderConcentration() {
  if (!map) return
  concentrationLayer = L.layerGroup().addTo(map)
  const byCity = new Map<string, { lat: number; lng: number; total: number }>()
  for (const im of posicionados.value) {
    if (im.lat == null || im.lng == null) continue
    const entry = byCity.get(im.cidade) ?? { lat: 0, lng: 0, total: 0 }
    entry.lat += im.lat
    entry.lng += im.lng
    entry.total++
    byCity.set(im.cidade, entry)
  }
  for (const [cidade, agg] of byCity) {
    const center: [number, number] = [agg.lat / agg.total, agg.lng / agg.total]
    const circle = L.circleMarker(center, {
      radius: Math.min(42, 10 + Math.sqrt(agg.total) * 4),
      color: '#1d4ed8', weight: 2, fillOpacity: 0.25,
    })
    const text = document.createElement('span')
    text.textContent = `${cidade}: ${agg.total} imóveis observados`
    circle.bindTooltip(text, { direction: 'top' })
    circle.on('click', () => {
      exp.filtros.cidade = cidade
      onCidadeChange()
    })
    circle.addTo(concentrationLayer)
  }
}

watch(() => fav.count(), () => { if (map) renderMarkers() })
watch([() => exp.modo.value, posicionados], () => { if (map) renderMarkers() })
watch(() => exp.selection.value, () => { if (map) renderMarkers() })
watch(() => exp.regions.value, () => { renderRegionLayers() })

watch(() => route.query, (q) => {
  if (route.path !== '/mapa') return
  if (syncing) return
  // Mudança externa (voltar/avançar, link): UF diferente refaz a exploração;
  // mesma UF apenas aplica filtros/modo/view/seleção — recorte e câmera mantidos.
  const parsed = parseExplorationQuery(q as Record<string, unknown>)
  if ((parsed.uf ?? '') !== exp.uf.value) {
    syncing = true
    try {
      exp.initFromQuery(q as Record<string, unknown>)
      if (exp.uf.value) void loadUfData(exp.uf.value, true)
      else void loadResumo()
    } finally {
      syncing = false
    }
    return
  }
  const cidadeAntes = exp.filtros.cidade
  for (const key of Object.keys(exp.filtros) as (keyof typeof exp.filtros)[]) delete exp.filtros[key]
  Object.assign(exp.filtros, parsed.filtros)
  exp.setModo(parsed.modo)
  exp.setView(parsed.view)
  exp.selection.value = parsed.selecao && parsed.uf ? { numero: parsed.selecao, uf: parsed.uf } : null
  if (parsed.filtros.cidade !== cidadeAntes && map) onCidadeChange()
  else nextTick(() => renderMarkers())
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && exp.selection.value) fecharPainel()
}

onMounted(async () => {
  ufsDisponiveis.value = (await dataService.ufsDisponiveis()).sort()
  const restored = exp.initFromQuery(route.query as Record<string, unknown>)
  document.addEventListener('keydown', onKeydown)
  if (!exp.uf.value) {
    await loadResumo()
  } else {
    store.ufSelecionada = exp.uf.value
    await loadUfData(exp.uf.value, !restored)
  }
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  teardownMap()
})
</script>

<style>
.price-tag {
  background: white;
  border: 2px solid #2563eb;
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 11px;
  font-weight: 700;
  color: #1e40af;
  white-space: nowrap;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  text-align: center;
}
.price-tag.hot {
  background: #dc2626;
  border-color: #991b1b;
  color: white;
}
.price-tag.selected {
  outline: 3px solid #f59e0b;
}
.price-tag.faved {
  border-color: #059669;
  color: #065f46;
}
.metric-tag {
  margin-top: 1px;
  font-size: 10px;
  font-weight: 600;
  color: #374151;
  background: rgba(255,255,255,0.92);
  border-radius: 4px;
  padding: 0 4px;
  text-align: center;
  white-space: nowrap;
}
</style>
