"""Financial UI regressions using local data and a real browser only."""
import json, os
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('IMOVUE_TEST_URL','http://127.0.0.1:4325').rstrip('/')
STATE="document.querySelector('h1').__vueParentComponent.setupState"
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1440,'height':900})
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
    page=context.new_page()
    page.goto(BASE+'/ferramentas/viabilidade')
    expect(page.get_by_role('heading',name='Viabilidade de revenda',exact=True)).to_be_visible()
    page.evaluate("""async () => {
      const s=document.querySelector('h1').__vueParentComponent.setupState;
      const {modelFromResaleInput}=await import('/src/domain/investment/formState.ts');
      Object.assign(s.model,modelFromResaleInput({schemaVersion:1,
        compra:{precoCents:'10000000',entradaCents:null,aquisicao:{schemaVersion:1,precoCents:'10000000',itens:[]},reformaCents:'0',reformaMes:0,desocupacaoCents:'0',desocupacaoMes:0,manutencaoMensalCents:'0',encargosMensaisCents:'0'},
        financiamento:{input:null},venda:{precoCents:'15000000',mes:120,despesasFixasCents:'0',despesasPercentual:'0',impostoCents:'0'}}));
      s.snapshot={propertyId:'123',uf:'SC',collectionId:'audit-c1',observedAt:'2026-10-12T00:00:00Z'};
    }""")
    expect(page.locator('section[aria-label="Resultado do cenário base"]')).to_be_visible()
    page.get_by_role('checkbox',name='Salvar estudo neste navegador (opcional; apague quando quiser)').check()
    page.wait_for_timeout(100)
    assert page.evaluate("JSON.parse(localStorage.getItem('imovue_calculadoras')||'null')?.viability?.snapshot?.propertyId")=='123', 'opt-in must save immediately with snapshot'
    page.locator('section[aria-label="Cenários"] input').first.fill('180000')
    page.wait_for_timeout(150)
    assert page.evaluate("JSON.parse(localStorage.getItem('imovue_calculadoras')).viability.scenarios[0].overrides.precoVendaCents")=='18000000','scenario-only change must save'
    page.reload()
    expect(page.locator('section[aria-label="Cenários"] input').first).to_have_value('180000')
    assert page.evaluate(f'{STATE}.snapshot.propertyId')=='123','restore identification'
    page.emulate_media(media='print')
    assert page.locator('section[aria-label="Fluxo de caixa"] tbody tr:visible').count()==121,'print complete calendar'
    expect(page.locator('section[aria-label="Premissas do estudo"]')).to_be_visible()
    page.pdf(path='/tmp/imovue-study-verified.pdf',format='A4',print_background=True)
    page.emulate_media(media='screen')
    page.locator('section[aria-label="Cenários"] input').first.fill('abc')
    expect(page.get_by_role('alert').filter(has_text='cenário')).to_be_visible()
    assert page.evaluate(f'{STATE}.outcomes.length')==0,'invalid scenario removes result'
    page.locator('section[aria-label="Cenários"] input').first.fill('180000')
    study=page.evaluate(f"async () => {{const s={STATE};const mod=await import('/src/domain/investment/study.ts');return JSON.parse(mod.exportStudy({{base:s.validInput,scenarios:s.editsToDefs(),snapshot:s.snapshot}}))}}")
    study['scenarios'][0]['overrides'].update({'desocupacaoCents':'10000','manutencaoMensalCents':'5000','despesasPercentual':'0.06'})
    page.locator('input[type=file]').set_input_files({'name':'study.json','mimeType':'application/json','buffer':json.dumps(study).encode()})
    expect(page.get_by_role('status').filter(has_text='Estudo importado')).to_be_visible()
    actual=page.evaluate(f'{STATE}.editsToDefs()[0].overrides')
    for k,v in study['scenarios'][0]['overrides'].items(): assert actual[k]==v, f'import must preserve {k}'
    # A new property reference must leave the previous saved study untouched.
    old=page.evaluate("localStorage.getItem('imovue_calculadoras')")
    page.goto(BASE+'/ferramentas/viabilidade?uf=SC&imovel=8444402057032')
    expect(page.get_by_role('heading',name='Viabilidade de revenda',exact=True)).to_be_visible()
    page.wait_for_timeout(350)
    assert page.evaluate("localStorage.getItem('imovue_calculadoras')")==old,'new-property entry must not overwrite saved study'
    assert page.evaluate(f'{STATE}.saveLocal') is False
    page.goto(BASE+'/ferramentas/custo-total')
    expect(page.get_by_role('heading',name='Custo total de aquisição',exact=True)).to_be_visible()
    page.locator('#aq-preco').fill('100000')
    state_select=page.get_by_role('combobox',name='Estado de ITBI')
    state_select.select_option('confirmed')
    card=state_select.locator('..').locator('..')
    amount=card.locator('input').first
    expect(amount).to_have_value('')
    assert page.evaluate(f'{STATE}.result') is None, 'choosing confirmed must not invent zero'
    amount.fill('0')
    expect(page.locator('section[aria-label="Resultado"]')).to_be_visible()
    amount.fill('abc')
    assert page.evaluate(f'{STATE}.result') is None, 'invalid acquisition edit removes stale result'
    amount.fill('100')
    page.get_by_role('checkbox',name='Salvar simulação neste navegador (opcional; apague quando quiser)').check()
    page.wait_for_timeout(100)
    assert page.evaluate("JSON.parse(localStorage.getItem('imovue_calculadoras')).acquisition.input.itens[0].amountCents")=='10000'
    page.get_by_role('checkbox',name='Salvar simulação neste navegador (opcional; apague quando quiser)').uncheck()
    amount.fill('200')
    page.get_by_role('button',name='Restaurar simulação salva',exact=True).click()
    expect(page.get_by_role('combobox',name='Estado de ITBI').locator('..').locator('..').locator('input').first).to_have_value('100.00')
    page.goto(BASE+'/ferramentas/viabilidade')
    expect(page.get_by_role('heading',name='Viabilidade de revenda',exact=True)).to_be_visible()
    page.evaluate("""async () => {
      const s=document.querySelector('h1').__vueParentComponent.setupState;
      const {modelFromResaleInput}=await import('/src/domain/investment/formState.ts');
      s.saveLocal=false;
      Object.assign(s.model,modelFromResaleInput({schemaVersion:1,
        compra:{precoCents:'10000000',entradaCents:'2000000',aquisicao:{schemaVersion:1,precoCents:'10000000',itens:[]},reformaCents:'0',reformaMes:0,desocupacaoCents:'0',desocupacaoMes:0,manutencaoMensalCents:'0',encargosMensaisCents:'0'},
        financiamento:{input:{schemaVersion:1,propertyPriceCents:'10000000',downPaymentCents:'2000000',rate:{kind:'effective-monthly',value:'0'},termMonths:10,system:'SAC'}},
        venda:{precoCents:'5000000',mes:1,despesasFixasCents:'0',despesasPercentual:'0',impostoCents:'0'}}));
    }""")
    expect(page.locator('section[aria-label="Resultado do cenário base"]')).to_contain_text('-R$ 50.000,00')
    expect(page.locator('section[aria-label="Fluxo de caixa"]')).to_contain_text('-R$ 22.000,00')
    browser.close()
    print('PASS: opt-in, scenarios, identification, full print, invalid input, import overrides and new property')
