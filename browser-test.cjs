const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
try{
const ctx=await browser.newContext({...devices['Pixel 7'],reducedMotion:'no-preference',serviceWorkers:'allow'});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8765/');
const animation = selector => page.locator(selector).first().evaluate(node => getComputedStyle(node).animationName);
assert.equal(await animation('#view > .card'), 'riverbound-enter');
const jump=page.getByRole('button',{name:'Jump to next action'});
assert.equal(await jump.isVisible(),false);
await page.locator('#name').fill('Test Traveler');await page.locator('button[type=submit]').tap();
await page.setViewportSize({width:320,height:640});
assert.equal(await animation('.suggestion'), 'riverbound-enter');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await jump.tap();
assert.equal(await page.evaluate(()=>document.activeElement.id),'turn-actions');
await page.locator('.suggestion').first().tap();
assert.equal(await page.locator('.message.player').count(),1);
assert.equal(await animation('.gm:last-of-type .narration'), 'riverbound-enter');
const responsePosition=await page.evaluate(()=>{
 const reply=document.querySelector('.message.gm:last-of-type');
 return {focused:document.activeElement===reply,top:reply.getBoundingClientRect().top,header:document.querySelector('header').getBoundingClientRect().bottom};
});
assert.equal(responsePosition.focused,true);
assert.ok(responsePosition.top>=responsePosition.header && responsePosition.top<120);
await jump.tap();
assert.equal(await page.evaluate(()=>document.activeElement.id),'turn-actions');
await page.setViewportSize(devices['Pixel 7'].viewport);
await page.locator('textarea').fill('Ask about the reward');await page.locator('#send').tap();
assert.equal(await page.locator('.message.player').count(),2);
assert.match(await page.locator('.message.gm').last().innerText(),/Twelve crowns/);
await page.locator('.tabs [data-tab=character]').tap();
assert.equal(await jump.isVisible(),false);
assert.match(await page.locator('.character-summary').innerText(),/XP/);
assert.equal(await animation('.character-summary'), 'riverbound-enter');
await page.emulateMedia({reducedMotion:'reduce'});
assert.equal(await animation('.character-summary'), 'none');
await page.emulateMedia({reducedMotion:'no-preference'});
await page.locator('.tabs [data-tab=story]').tap();
await page.evaluate(()=>navigator.serviceWorker.ready);
await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
await ctx.setOffline(true);await page.reload();
assert.equal(await page.locator('.message.player').count(),2);
const savedBeforeNavigation=await page.evaluate(()=>localStorage.getItem('ogtState'));
await page.locator('.tabs [data-tab=inventory]').tap();
assert.equal(await page.evaluate(()=>localStorage.getItem('ogtState')),savedBeforeNavigation);
await page.reload();
await page.getByRole('heading',{name:'Satchel'}).waitFor();
await page.setViewportSize({width:320,height:640});
await page.locator('.tabs [data-tab=menu]').tap();
await page.getByRole('button',{name:/Quest Log/}).tap();
await page.getByRole('heading',{name:'Quest Log'}).waitFor();
assert.match(await page.getByRole('region',{name:'Current objective'}).innerText(),/Follow the road from/);
assert.equal(await page.getByText('Heard the patron’s request').isVisible(),true);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await page.reload();
await page.getByRole('heading',{name:'Quest Log'}).waitFor();
assert.equal(await page.evaluate(()=>localStorage.getItem('ogtState')),savedBeforeNavigation);
await page.getByRole('button',{name:'Back to Campaign'}).tap();
await page.getByRole('heading',{name:'Campaign'}).waitFor();
await page.setViewportSize(devices['Pixel 7'].viewport);
await page.locator('.tabs [data-tab=story]').tap();
await page.locator('.suggestion').last().tap();assert.equal(await page.locator('.message.player').count(),3);
assert.equal(await page.evaluate(()=>localStorage.getItem('ogtTab')),null);
assert.equal(await page.evaluate(()=>document.activeElement.matches('.message.gm:last-of-type')),true);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
assert.deepEqual(errors,[]);console.log('Pixel 7 emulation: touch, custom action, character navigation, no horizontal overflow, offline reload and offline action passed.');

await page.locator('.tabs [data-tab=menu]').tap();
const [download]=await Promise.all([
 page.waitForEvent('download'),
 page.getByRole('button',{name:'Download campaign backup'}).tap()
]);
assert.match(download.suggestedFilename(),/^riverbound-campaign-\d{4}-\d{2}-\d{2}\.json$/);
const buffer=await readFile(await download.path());
const backup=JSON.parse(buffer);
assert.deepEqual(backup.campaign,await page.evaluate(()=>({...JSON.parse(localStorage.getItem('ogtState')),tab:'menu'})));
assert.equal(await page.locator('#restore-backup').count(),0);

const fresh=await browser.newContext({...devices['Pixel 7'],reducedMotion:'no-preference',serviceWorkers:'allow'});
const restore=await fresh.newPage();
restore.on('pageerror',e=>errors.push(e.message));
await restore.goto('http://127.0.0.1:8765/');
await restore.evaluate(()=>navigator.serviceWorker.ready);
await restore.reload();
await restore.waitForFunction(()=>!!navigator.serviceWorker.controller);
await fresh.setOffline(true);
await restore.reload();
assert.equal(await restore.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await restore.locator('#backup-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{')});
await restore.getByRole('status').filter({hasText:'not readable JSON'}).waitFor();
assert.equal(await restore.evaluate(()=>localStorage.getItem('ogtState')),null);
await restore.evaluate(()=>localStorage.setItem('ogtTab','menu'));
const [chooser]=await Promise.all([
 restore.waitForEvent('filechooser'),
 restore.getByRole('button',{name:'Restore campaign backup'}).tap()
]);
await chooser.setFiles({name:download.suggestedFilename(),mimeType:'application/json',buffer});
await restore.locator('.message.player').first().waitFor();
assert.deepEqual(await restore.evaluate(()=>JSON.parse(localStorage.getItem('ogtState'))),{...backup.campaign,tab:'story'});
assert.equal(await restore.evaluate(()=>localStorage.getItem('ogtTab')),null);
await restore.reload();
assert.equal(await restore.locator('.message.player').count(),3);
await restore.locator('.suggestion').first().tap();
assert.equal(await restore.locator('.message.player').count(),4);
assert.deepEqual(errors,[]);
console.log('Pixel 7 emulation: offline download, invalid file rejection, touch file chooser, restore, reload and continued play passed.');

await restore.evaluate(()=>{
 localStorage.setItem('ogtProvider','ollama');
 const originalFetch=window.fetch;
 window.fetch=(url,options)=>{
  if(url!==OGTModel.ollama.endpoint)return originalFetch(url,options);
  window.ollamaRequest=JSON.parse(options.body);
  window.ollamaSignal=options.signal;
  const encoder=new TextEncoder();
  return Promise.resolve(new Response(new ReadableStream({start(controller){
   const write=(content,done)=>controller.enqueue(encoder.encode(JSON.stringify({message:{content},done})+'\n'));
   write('The narrator begins.',false);
   window.finishNarration=()=>{
    write(' The narrator finishes.',true);
    controller.close();
   };
  }})));
 };
});
await restore.locator('.suggestion').first().tap();
await restore.getByText('The narrator begins.',{exact:true}).waitFor();
await restore.getByRole('status').filter({hasText:'The narrator is writing'}).waitFor();
assert.equal(await restore.evaluate(()=>window.ollamaRequest.stream),true);
await restore.getByRole('button',{name:'Jump to next action'}).tap();
const scrollBefore=await restore.evaluate(()=>scrollY);
await restore.evaluate(()=>window.finishNarration());
await restore.getByText('The narrator begins. The narrator finishes.',{exact:true}).waitFor();
assert.equal(await restore.evaluate(()=>JSON.parse(localStorage.getItem('ogtState')).messages.at(-1).text),
 'The narrator begins. The narrator finishes.');
assert.equal(await restore.evaluate(()=>document.activeElement.id),'turn-actions');
assert.ok(await restore.evaluate(()=>scrollY)<=scrollBefore+2);
assert.deepEqual(errors,[]);
console.log('320 CSS px and Pixel 7: new response in view, one-tap Actions shortcut, visible Ollama text before completion, correct save, and stable focus and scroll passed.');

await restore.setViewportSize({width:320,height:640});
await restore.locator('.suggestion').first().tap();
await restore.getByText('The narrator begins.',{exact:true}).waitFor();
const rulesText=await restore.evaluate(()=>JSON.parse(window.ollamaRequest.messages[1].content).currentTurn.resolved.narration);
await restore.getByRole('button',{name:'Continue with rules'}).tap();
await restore.getByText('Continued with offline rules.',{exact:true}).waitFor();
assert.equal(await restore.evaluate(()=>window.ollamaSignal.aborted),true);
assert.equal(await restore.locator('.message.gm .narration').last().innerText(),rulesText);
assert.equal(await restore.locator('.suggestion').first().isEnabled(),true);
assert.equal(await restore.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await restore.evaluate(()=>window.finishNarration());
const saveAfterSkip=await restore.evaluate(()=>JSON.parse(localStorage.getItem('ogtState')).messages.at(-1));
assert.equal(saveAfterSkip.text,rulesText);
assert.equal(saveAfterSkip.note,'Continued with offline rules.');
await restore.reload();
assert.equal(await restore.locator('.message.gm .narration').last().innerText(),rulesText);
assert.deepEqual(errors,[]);
console.log('320 CSS px touch: skip active Ollama narration, abort fetch, restore rules text, and retain the resolved turn after offline reload passed.');

await restore.evaluate(()=>{
 const campaign={...OGT.createCampaign({name:'Roll Traveler',class:'Spellsword',seed:5}),
  created:true,tab:'story',messages:[],autoRoll:false};
 OGT.resolve(campaign,'Travel to '+campaign.world.sites.wild.name);
 OGT.resolve(campaign,'Ask for help');
 OGT.resolve(campaign,'Travel to '+campaign.world.sites.ruin.name);
 localStorage.setItem('ogtState',JSON.stringify(campaign));
 localStorage.removeItem('ogtTab');
 localStorage.setItem('ogtProvider','mock');
});
await restore.reload();
await restore.locator('.suggestion').first().tap();
await restore.getByRole('button',{name:'Roll d20'}).waitFor();
const beforeCombat=await restore.evaluate(()=>localStorage.getItem('ogtState'));
await restore.reload();
await restore.evaluate(()=>{Math.random=()=>0.99});
await restore.getByRole('button',{name:'Roll d20'}).tap();
await restore.getByRole('button',{name:'Roll d6'}).waitFor();
assert.equal(await restore.locator('.die-art').evaluate(node => getComputedStyle(node).animationName), 'riverbound-die');
assert.equal(await restore.evaluate(()=>localStorage.getItem('ogtState')),beforeCombat);
await restore.reload();
assert.match(await restore.locator('.dice-prior').innerText(),/Hit confirmed: d20 20/);
await restore.evaluate(()=>{Math.random=()=>0.5});
await restore.getByRole('button',{name:'Roll d6'}).tap();
const combat=await restore.evaluate(()=>JSON.parse(localStorage.getItem('ogtState')));
assert.equal(combat.turn,4);
assert.deepEqual(combat.messages.at(-2).dice.slice(0,2),[20,4]);
assert.equal(await restore.evaluate(()=>localStorage.getItem('ogtManualRoll')),null);
await restore.locator('.suggestion').first().tap();
await restore.getByRole('button',{name:'Cancel',exact:true}).tap();
await restore.reload();
assert.equal(await restore.locator('#roll-panel').count(),0);
assert.equal(await restore.locator('.message.player').count(),1);
assert.deepEqual(errors,[]);
console.log('320 CSS px offline touch: skill and damage rolls resume after reload, commit one turn, and canceled rolls stay cleared.');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
