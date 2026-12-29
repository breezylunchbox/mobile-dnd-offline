const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
try{
const ctx=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'allow'});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8765/');
await page.locator('#name').fill('Test Traveler');await page.locator('button[type=submit]').tap();
await page.locator('.suggestion').first().tap();
assert.equal(await page.locator('.message.player').count(),1);
await page.locator('textarea').fill('Ask about the reward');await page.locator('#send').tap();
assert.equal(await page.locator('.message.player').count(),2);
assert.match(await page.locator('.message.gm').last().innerText(),/Twelve crowns/);
await page.locator('.tabs [data-tab=character]').tap();
assert.match(await page.locator('.character-summary').innerText(),/XP/);
await page.locator('.tabs [data-tab=story]').tap();
await page.evaluate(()=>navigator.serviceWorker.ready);
await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
await ctx.setOffline(true);await page.reload();
assert.equal(await page.locator('.message.player').count(),2);
await page.locator('.suggestion').last().tap();assert.equal(await page.locator('.message.player').count(),3);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
assert.deepEqual(errors,[]);console.log('Pixel 7 emulation: touch, custom action, character navigation, no horizontal overflow, offline reload and offline action passed.');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
