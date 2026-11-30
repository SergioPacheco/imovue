"""Preserve existing favorites/search and add comparison/map continuation."""
import json, os, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('IMOVUE_TEST_URL','http://127.0.0.1:4325').rstrip('/')
data=json.loads((Path(__file__).resolve().parents[1]/'public/data/SC.json').read_text())
saved=dict(data[0]);saved['precoVenda']=1
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':390,'height':844})
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
    page=context.new_page();page.goto(BASE+'/')
    raw=json.dumps({saved['numeroImovel']:saved})
    page.evaluate('(raw)=>localStorage.setItem("imovue_favoritos",raw)',raw)
    page.goto(BASE+'/favoritos');page.reload()
    expect(page.get_by_role('status').filter(has_text='O catálogo mudou')).to_be_visible()
    assert json.loads(page.evaluate('localStorage.getItem("imovue_favoritos")'))[saved['numeroImovel']]['precoVenda']==1
    page.goto(BASE+'/imoveis?uf=SC&precoMax=300000')
    first=page.get_by_role('button',name=re.compile('^Comparar imóvel ')).first
    expect(first).to_be_visible(timeout=20000)
    first.click();page.get_by_role('button',name=re.compile('^Comparar imóvel ')).first.click()
    page.get_by_role('button',name='Comparar selecionados').click()
    expect(page.get_by_role('heading',name='Comparar imóveis',exact=True)).to_be_visible()
    page.get_by_role('button',name=re.compile('Voltar.*contexto preservado')).click()
    expect(page.get_by_role('button',name='Ver estes resultados no mapa')).to_be_visible()
    page.get_by_role('button',name='Ver estes resultados no mapa').click()
    expect(page.get_by_role('heading',name='Explorar no mapa',exact=True)).to_be_visible()
    assert 'precoMax=300000' in page.url
    assert page.evaluate("document.querySelector('h1').__vueParentComponent.setupState.exp.compare.value.length")==2
    # National entry loads the light summary without downloading state datasets.
    requested=[]
    page.on('request',lambda request:requested.append(request.url))
    page.goto(BASE+'/mapa')
    expect(page.get_by_role('region',name='Resumo do Brasil no mapa')).to_be_visible()
    assert not [url for url in requested if re.search('/data/[A-Z]{2}\\.json',url)],requested
    browser.close()
    print('PASS: legacy favorite preserved, changes identified, list comparison/map filters and lightweight national entry')
