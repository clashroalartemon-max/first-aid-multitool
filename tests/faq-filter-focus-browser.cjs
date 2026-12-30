'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const lang of ['ru','en','zh']){
  const c=await b.newContext({viewport:{width:320,height:780},serviceWorkers:'block',reducedMotion:'reduce'});try{await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);const p=await c.newPage(),errors=[],outgoing=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
   assert.ok((await p.goto(base+'/faq.html'))?.ok());const search=p.locator('#faq-search'),list=p.locator('#faq-list'),expand=p.locator('#faq-open'),first=list.locator('details').first();await first.waitFor();const firstQ=await first.locator('summary').innerText(),secondQ=await list.locator('details').nth(1).locator('summary').innerText();await p.clock.install({time:new Date("2030-01-01T00:00:00Z")});await p.clock.pauseAt(new Date("2030-01-01T00:01:00Z"));await search.focus();
   const active=()=>p.evaluate(()=>({tag:document.activeElement?.tagName,id:document.activeElement?.id,detail:document.activeElement?.closest('details')?.id,href:document.activeElement?.getAttribute('href'),count:document.querySelectorAll('#faq-list details').length}));
   const input=async(value)=>{await search.focus();await p.keyboard.press('Control+A');if(value)await p.keyboard.insertText(value);else await p.keyboard.press('Backspace');};
   const tabs=async(n)=>{for(let i=0;i<n;i++)await p.keyboard.press('Tab')};
   const step=async()=>p.clock.runFor(200);
   // Actual keyboard can reach the old summary before the debounce fires.
   await input(firstQ);await tabs(2);let pre=await active();assert.equal(pre.detail,'f-faq-registraciya');assert.equal(pre.tag,'SUMMARY');assert.equal(pre.count,14);await step();let post=await active();assert.equal(post.detail,pre.detail);assert.equal(post.tag,'SUMMARY');assert.equal(post.count,1);await p.keyboard.press('Space');assert.ok(await first.evaluate(e=>e.open));
   // The open answer contains two real links; the matching one stays focused.
   await search.focus();await p.keyboard.press('End');await p.keyboard.press('Backspace');await tabs(3);pre=await active();assert.equal(pre.detail,'f-faq-registraciya');assert.equal(pre.tag,'A');assert.equal(pre.href,'guide.html');await step();post=await active();assert.equal(post.tag,'A');assert.equal(post.href,pre.href);assert.equal(post.detail,pre.detail);
   // If the focused question is removed by the query, recover to the search.
   await input('');await step();assert.equal(await list.locator('details').count(),14);await input(secondQ);await tabs(2);assert.equal((await active()).detail,'f-faq-registraciya');await step();post=await active();assert.equal(post.id,'faq-search');assert.equal(post.count,1);
   // If no result remains and the currently focused bulk action becomes disabled,
   // recover to the search rather than losing native keyboard focus to body.
   await input('');await step();await input('SYNTHETIC_NO_MATCH_789');await tabs(1);assert.equal((await active()).id,'faq-open');await step();post=await active();assert.equal(post.id,'faq-search');assert.equal(post.count,0);assert.ok(await expand.isDisabled());
   // A person who has moved outside the result area keeps their actual target.
   await input('');await step();await input(firstQ);let outside=null;for(let i=0;i<35;i++){await tabs(1);const x=await active();if(x.tag==='A'&&!x.detail){outside=await p.evaluateHandle(()=>document.activeElement);break;}}assert.ok(outside,'Actual Tab navigation must reach a link outside the FAQ list');await step();assert.ok(await outside.evaluate(e=>e.isConnected&&document.activeElement===e));
   // Enter on a preserved link still performs its real route navigation.
   await input('');await step();await input(firstQ);await tabs(2);await step();if(!await first.evaluate(e=>e.open))await p.keyboard.press('Space');await tabs(1);assert.equal((await active()).href,'guide.html');await p.clock.resume();await p.keyboard.press('Enter');await p.waitForURL(/guide\.html$/);
   assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);console.log(`${lang}: controlled debounce + native keyboard, matching summary/link focus, removed result and empty bulk recover to search, outside target retained, actual preserved link navigation.`);
  }finally{await c.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
