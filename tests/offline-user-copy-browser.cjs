'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const variants={ru:[/Первое открытие с сетью.*не гарантирует завершение загрузки/u,/без сети|без интернета/u,/изображения.*предварительного открытия/u],en:[/first online visit.*does not guarantee that the download has completed/i,/without a network connection/i,/images.*opened beforehand/i],zh:[/首次联网打开.*不保证下载已经完成/u,/无网络连接/u,/图片可能需要提前打开/u]};
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const [lang,assertions] of Object.entries(variants)){
  const c=await b.newContext({viewport:{width:320,height:780},serviceWorkers:'block',reducedMotion:'reduce'});try{await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);const p=await c.newPage(),errors=[],outgoing=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
   assert.ok((await p.goto(base+'/guide.html'))?.ok());const guide=p.locator('#guide-offline-readiness');await guide.waitFor();for(const rule of assertions)assert.match(await guide.innerText(),rule);await p.evaluate(()=>document.documentElement.style.fontSize='200%');await p.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   assert.ok((await p.goto(base+'/faq.html'))?.ok());const question=p.locator('#f-faq-registraciya'),summary=question.locator('summary');await summary.waitFor();assert.equal(await p.locator('#faq-list details').count(),14);assert.ok(!(await question.evaluate(e=>e.open)));await summary.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#f-faq-registraciya').open);
   const bank=require('../'+(lang==='ru'?'':lang+'/')+'data/faq.json');const answer=question.locator('.pp-acc-body p').first();assert.equal(await answer.innerText(),bank.items[0].a[0]);for(const rule of assertions)assert.match(await answer.innerText(),rule);
   // The new explanatory wording is discoverable in the localized FAQ, not just static text.
   const term={ru:'не гарантирует',en:'does not guarantee',zh:'不保证'}[lang];await p.locator('#faq-search').fill(term);await p.waitForFunction(()=>document.querySelectorAll('#faq-list details').length===1);assert.equal(await p.locator('#faq-list details').first().getAttribute('id'),'f-faq-registraciya');assert.ok(await question.evaluate(e=>e.open));assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);
   console.log(`${lang}: Guide and FAQ explicitly distinguish initial online visit from completed offline loading, prior image access and offline user check; 14 entries, keyboard + search, 320px root200; no JS/external.`);
  }finally{await c.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
