'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const variants=[['ru','Развернуть все','Свернуть все','Найдено:'],['en','Expand all','Collapse all','Found:'],['zh','全部展开','全部收起','找到：']];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const [lang,expand,collapse,count] of variants)for(const width of [320,1024]){
  const context=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block',reducedMotion:'reduce'});
  try{await context.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
   const page=await context.newPage(),errors=[],outgoing=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
   assert.ok((await page.goto(base+'/faq.html'))?.ok());const details=page.locator('#faq-list details'),button=page.locator('#faq-open'),search=page.locator('#faq-search');await details.first().waitFor();
   const check=async(total,opened,label,disabled=false)=>{await page.waitForFunction(({total,opened,label,disabled})=>{const el=document.querySelector('#faq-open');return document.querySelectorAll('#faq-list details').length===total&&document.querySelectorAll('#faq-list details[open]').length===opened&&el.innerText===label&&el.disabled===disabled;},{total,opened,label,disabled});assert.equal(await button.getAttribute('data-open'),total>0&&total===opened?'1':'0');assert.equal(await page.locator('#faq-count').textContent(),count+(lang==='zh'?'':' ')+total);};
   await check(14,0,expand);const firstQ=await details.first().locator('summary').innerText();
   // Bulk action and filtering keep the surviving question open and the action truthful.
   await button.focus();await page.keyboard.press('Enter');await check(14,14,collapse);
   await search.fill(firstQ);await check(1,1,collapse);await button.focus();await page.keyboard.press('Enter');await check(1,0,expand);
   // Native summary keyboard action must update bulk state, not just pointer actions.
   await details.first().locator('summary').focus();await page.keyboard.press('Space');await check(1,1,collapse);await page.keyboard.press('Space');await check(1,0,expand);
   // Empty search disables meaningless action and announces zero; clearing re-enables it.
   await search.fill('NO_FAQ_MATCH_123456789');await check(0,0,expand,true);await search.fill('');await check(14,0,expand);
   // A manually opened single question is kept when it remains in the next result.
   await details.first().locator('summary').click();await check(14,1,expand);await search.fill(firstQ);await check(1,1,collapse);await search.fill('');await check(14,1,expand);
   await button.click();await check(14,14,collapse);await details.first().locator('summary').click();await check(14,13,expand);await button.click();await check(14,14,collapse);
   // Mobile 200% root text remains operable and no horizontal scrolling.
   if(width===320){await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);await search.fill(firstQ);await check(1,1,collapse);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);await button.click();await check(1,0,expand);}
   assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);console.log(`${lang} ${width}px PASS: filtered/manual/bulk state, keyboard, disabled empty count, reflow, no JS/external.`);
  }finally{await context.close();}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
