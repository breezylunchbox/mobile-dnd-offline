from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
os.chdir(Path(__file__).resolve().parent)
# In-memory browser fixture: no server access or service worker needed.
# For real offline-cache verification, serve the app separately.
def load(page, saved=None):
    markup=Path('index.html').read_text()
    markup=markup.replace('<link rel="manifest" href="manifest.json">','').replace('<link rel="stylesheet" href="styles.css">','<style>'+Path('styles.css').read_text()+'</style>')
    storage=json.dumps(saved or {})
    markup=markup.replace('<script src="engine.js"></script>', '<script>const storage='+storage+';Object.defineProperty(window,"localStorage",{value:{getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=String(v)}});</script><script>'+Path('engine.js').read_text()+'</script>')
    for name in ['model-adapter.js','app.js']:
        markup=markup.replace('<script src="'+name+'"></script>', '<script>'+Path(name).read_text()+'</script>')
    page.set_content(markup)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [360,412,800]:
        ctx=browser.new_context(viewport={'width':width,'height':800},device_scale_factor=2,has_touch=True,is_mobile=True)
        page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
        load(page)
        page.locator('#name').fill('Test Adventurer')
        page.locator('.role').nth(2).tap()
        page.locator('button[type=submit]').tap()
        assert page.locator('.suggestion').count()==3
        assert page.evaluate('s.class')=='Wanderer'
        page.evaluate('Math.random=()=>0')
        page.locator('.suggestion').nth(0).tap()
        assert page.evaluate('s.turn')==1
        assert page.locator('.status.failure').count()==1
        page.evaluate('Math.random=()=>0.99')
        page.locator('.suggestion').nth(0).tap()
        assert page.evaluate('s.turn')==2
        assert page.locator('.status.success').count()==1
        page.locator('#action').fill('Read the ferryman’s letter')
        page.locator('[data-tab=character]').tap()
        assert page.get_by_text('Test Adventurer',exact=True).is_visible()
        assert page.locator('.skill-row').count()==10
        assert page.locator('.skill-row').filter(has_text='Perception').inner_text().find('+5')>=0
        assert page.locator('.skill-row').filter(has_text='Perception').inner_text().find('3/4')>=0
        page.locator('.contact summary').first.tap()
        assert page.get_by_text('You followed the first clue to the missing passenger.').is_visible()
        page.locator('[data-tab=story]').tap()
        assert page.locator('#action').input_value()=='Read the ferryman’s letter'
        page.locator('#send').tap()
        assert page.evaluate('s.turn')==3
        page.locator('.suggestion').nth(2).tap()
        page.locator('.suggestion').nth(2).tap()
        assert page.evaluate('s.flags.rescued')
        assert page.locator('.roll').last.inner_text().find('+12 crowns')>=0
        for _ in range(16):page.locator('.suggestion').nth(2).tap()
        assert page.evaluate('s.turn')==21
        page.locator('[data-tab=inventory]').tap()
        assert page.get_by_text('Hollow Oak Longbow',exact=True).is_visible()
        page.locator('[data-tab=story]').tap()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        state=page.evaluate("storage")
        page.close();page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)));load(page,state)
        assert page.evaluate('s.turn')==21
        page.locator('.suggestion').nth(2).tap()
        assert page.evaluate('s.turn')==22
        assert not errors,errors
        print(f'PASS {width}px: real touch taps, checks, draft, tab navigation, 22 turns, restored save',flush=True)
        ctx.close()
    ctx=browser.new_context(viewport={'width':1280,'height':800})
    page=ctx.new_page(); load(page)
    page.locator('button[type=submit]').click(); page.locator('.suggestion').nth(2).click()
    assert page.evaluate('s.turn')==1
    legacy=page.evaluate('JSON.stringify({created:true,name:"Legacy",class:"Spellsword",stats:{HP:17,maxHP:36,level:3},flags:{cellar:true},messages:[],inventory:[],turn:8,rounds:0})')
    page.close();page=ctx.new_page();load(page,{'ogtState':legacy}); assert page.evaluate('s.stats.hp')==17;assert page.evaluate('s.turn')==8
    page.locator('.suggestion').nth(2).click(); assert page.evaluate('s.turn')==9
    print('PASS desktop click, legacy save migration, old zero rounds does not prevent play')
    browser.close()

