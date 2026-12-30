'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const variants={ru:[/английская и китайская/u,/неофициальные переводы.*только русская редакция/u],en:[/English and Chinese/u,/Unofficial English and Chinese translations.*only the Russian edition/u],zh:[/英文和中文版/u,/非官方英文和中文译本.*只有俄文版本/u]};
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const [lang,[query,caveat]] of Object.entries(variants)){
  const c=await b.newContext({viewport:{width:320,height:780},serviceWorkers:'block',reducedMotion:'reduce'});try{await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);const p=await c.newPage(),errors=[],outgoing=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
   assert.ok((await p.goto(base+'/faq.html'))?.ok());const item=p.locator('#f-faq-english'),summary=item.locator('summary');await summary.waitFor();assert.equal(await p.locator('#faq-list details').count(),14);assert.match(await summary.innerText(),query);await summary.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#f-faq-english').open);const bank=require('../'+(lang==='ru'?'':lang+'/')+'data/faq.json'),source=bank.items.find(i=>i.id==='faq-english');assert.equal(await item.locator('p').first().innerText(),source.a[0]);assert.match(await item.locator('p').first().innerText(),caveat);
   assert.ok((await p.goto(base+'/npa.html'))?.ok());const sections=p.locator('#npa-content .npa-doc');await sections.first().waitFor();assert.equal(await sections.count(),3);const titles=await sections.locator('h2').allTextContents();const npa=require('../'+(lang==='ru'?'':lang+'/')+'data/npa-323.json');assert.equal(titles[0],npa.title);assert.deepEqual(await p.locator('[data-lang-select] option').evaluateAll(a=>a.map(x=>x.value)),['ru','en','zh']);assert.equal(await p.locator('[data-lang-select]').inputValue(),lang);assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);
   console.log(`${lang}: FAQ advertises actual three language options, retains official Russian-only caveat, selected localized NPA source rendered; no legal content changed/external/JS.`);
  }finally{await c.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
