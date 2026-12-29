'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL,baseline=process.env.ROOM_BASELINE==='1';assert.ok(base.startsWith('http://127.0.0.1:'));
(async()=>{const b=await chromium.launch({args:[]});try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:600},reducedMotion:'reduce'}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});// Unknown, never cached non-navigation path bypasses SW. Verify transport online then actual network failure offline (not navigator.onLine hint).
 const probe=await p.evaluate(()=>new URL('__group-offline-transport-probe-'+Date.now()+'.txt',location.href).href);
 const online=await p.evaluate(async url=>{try{return (await fetch(url,{cache:'no-store'})).status}catch{return null}},probe);assert.equal(online,404);
 await c.setOffline(true);
 await p.waitForFunction(async url=>{try{await fetch(url+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});

 const res=await p.goto(base+'/lab/room/index.html');assert.equal(res.fromServiceWorker(),true);const q=id=>p.locator('#'+id);await p.waitForFunction(()=>document.querySelector('#view').textContent.includes('из 4'));
 if(await q('mode').isVisible()){await q('mode').focus();await p.keyboard.press('Enter');}
 assert.equal(await q('description').isVisible(),true);
 await p.evaluate(()=>{document.documentElement.style.fontSize='200%';document.body.style.fontSize='32px';document.body.style.letterSpacing='.12em';document.querySelectorAll('button,select').forEach(e=>e.style.letterSpacing='.12em')});
 const dimensions=()=>p.evaluate(()=>{const guide=[...document.querySelectorAll('#observe p')].find(e=>e.textContent.startsWith('Для WebXR'));return {viewport:innerWidth,doc:document.documentElement.scrollWidth,root:getComputedStyle(document.documentElement).fontSize,body:getComputedStyle(document.body).fontSize,guide:{client:guide.clientWidth,scroll:guide.scrollWidth},observe:{client:document.getElementById('observe').clientWidth,scroll:document.getElementById('observe').scrollWidth}}});
 const dim=await dimensions();assert.equal(dim.root,'32px');assert.equal(dim.body,'32px');assert.equal(dim.doc,320);console.log('PORTRAIT',JSON.stringify(dim));
 // Actual keyboard rotation while focus remains on the control. Inspect live-container attributes and Chromium AX tree.
 const focus=()=>p.evaluate(()=>document.activeElement.id);const semantic=()=>p.evaluate(()=>{const h=document.getElementById('view'),d=document.getElementById('description'),a=h.closest('[aria-live]'),b=d.closest('[aria-live]');return {heading:h.textContent,description:d.textContent,shared:!!a&&a===b,live:a?.getAttribute('aria-live')||null,atomic:a?.getAttribute('aria-atomic')||null,focus:document.activeElement.id}});
 await q('next').focus();await p.keyboard.press('Enter');assert.match(await q('view').innerText(),/столы.*2 из 4/);assert.match(await q('description').innerText(),/зелёный блокнот/);assert.equal(await focus(),'next');const sem=await semantic();console.log('VIEW_LIVE',JSON.stringify(sem));
 if(baseline){assert.equal(sem.live,null);assert.ok(dim.guide.scroll>dim.guide.client);console.log('REPRODUCED old room no view/description live container; oversized guidance exceeds card at true 200% + .12em');}
 else{
  assert.equal(dim.guide.client,dim.guide.scroll);assert.equal(dim.observe.client,dim.observe.scroll);assert.deepEqual({shared:sem.shared,live:sem.live,atomic:sem.atomic},{shared:true,live:'polite',atomic:'true'});
  // DOM semantics do not certify assistive technology. AX tree can confirm Chromium exposes the live attributes.
  const cdp=await c.newCDPSession(p),dom=await cdp.send('DOM.getDocument'),node=await cdp.send('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#view-announcement'});
  const ax=await cdp.send('Accessibility.getPartialAXTree',{nodeId:node.nodeId,fetchRelatives:false});const properties=Object.fromEntries((ax.nodes[0].properties||[]).map(x=>[x.name,x.value.value]));assert.equal(properties.live,'polite');assert.equal(properties.atomic,true);console.log('CHROMIUM_AX',JSON.stringify({live:properties.live,atomic:properties.atomic}));
  // Actual resize triggers update but must not re-write unchanged live text. Count mutations in live region.
  await p.evaluate(()=>{window.__roomAnnounceMut=0;const obs=new MutationObserver(records=>window.__roomAnnounceMut+=records.length);obs.observe(document.getElementById('view-announcement'),{subtree:true,childList:true,characterData:true,attributes:true});});
  await p.setViewportSize({width:568,height:320});await p.evaluate(()=>new Promise(requestAnimationFrame));assert.equal(await p.evaluate(()=>window.__roomAnnounceMut),0);const land=await dimensions();assert.equal(land.doc,568);assert.equal(land.guide.client,land.guide.scroll);assert.equal(land.observe.client,land.observe.scroll);
  await q('next').focus();await p.keyboard.press('Enter');assert.match(await q('view').innerText(),/полку.*3 из 4/);assert.match(await q('description').innerText(),/синяя коробка/);assert.ok(await p.evaluate(()=>window.__roomAnnounceMut)>0);assert.equal(await focus(),'next');
  await q('next').focus();await p.keyboard.press('Enter');assert.match(await q('view').innerText(),/окно.*4 из 4/);await q('next').focus();await p.keyboard.press('Enter');assert.match(await q('view').innerText(),/доску.*1 из 4/);
  // Existing quiz/score uses unchanged fixed neutral content and current mode, actual focus transitions.
  await q('recall').focus();await p.keyboard.press('Enter');assert.equal(await focus(),'title');const answers=['Два','Зелёный','Вверху','Фиолетовый'];for(let i=0;i<4;i++)await p.locator('#questions select').nth(i).selectOption({label:answers[i]});
  await p.locator('#questions button').focus();await p.keyboard.press('Enter');assert.equal(await focus(),'score');assert.match(await q('score').innerText(),/Текст\. Верно 4 из 4\. Пропущено 0/);await q('again').focus();await p.keyboard.press('Enter');assert.equal(await focus(),'prev');assert.match(await q('view').innerText(),/доску.*1 из 4/);assert.equal(await q('description').isVisible(),true);
  console.log('PASS actual offline room portrait + landscape, visible 200% text/spacing fits, keyboard rotation live region AX semantics, no repeat on resize, quiz focus/score and replay unchanged');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual signed SW navigation, JS/external0; no physical screen reader/WebXR device claim');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
