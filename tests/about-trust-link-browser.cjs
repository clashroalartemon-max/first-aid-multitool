'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const [lang,label,result] of [['ru','Открыть панель проверки подлинности сайта',/Подпись верна/],['en','Open site verification controls',/Signature valid/],['zh','打开网站验证面板',/签名有效/]]){
  const c=await b.newContext({viewport:{width:320,height:780},serviceWorkers:'block',reducedMotion:'reduce'});try{await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);const p=await c.newPage(),errors=[],outgoing=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
   assert.ok((await p.goto(base+'/about.html'))?.ok());const panel=p.locator('#site-trust details'),run=p.locator('#trust-controls button').first(),jump=p.locator('main a[href="#trust-controls"]');await run.waitFor({state:'attached'});assert.equal(await panel.evaluate(e=>e.open),false);assert.equal(await jump.innerText(),label);
   await jump.focus();await p.keyboard.press('Enter');await p.waitForURL(/#trust-controls$/);await p.waitForFunction(()=>document.querySelector('#site-trust details').open);await run.waitFor({state:'visible'});
   await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.querySelector('#trust-controls').contains(document.activeElement)),true); // sequential keyboard navigation starts in revealed controls
   await run.focus();await p.keyboard.press('Enter');await p.locator('#trust-controls [role=status]').filter({hasText:result}).waitFor();assert.match(await p.locator('#trust-controls [role=status]').innerText(),/\d+ \/ \d+ · /);
   assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);console.log(`${lang}: keyboard link reveals native verification details and sequential focus stays inside; explicit verification of signed local page succeeds.`);
  }finally{await c.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
