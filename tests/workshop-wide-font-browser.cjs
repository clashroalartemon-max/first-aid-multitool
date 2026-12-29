'use strict';
// Reproduce wider system font overflow without relying on a particular platform font package.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{const b=await chromium.launch({args:[]});try{
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:320,height:850},acceptDownloads:true}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 await p.goto(base+'/lab/classroom/workshop.html');
 const width=()=>p.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth,footer:document.querySelector('footer').scrollWidth,footerClient:document.querySelector('footer').clientWidth}));
 async function stress(spacing,font='system-ui,sans-serif'){
   await p.evaluate(({spacing,font})=>{document.documentElement.style.fontSize='200%';document.body.style.fontFamily=font;document.body.style.letterSpacing=spacing;document.querySelectorAll('button,select,input:not([type=checkbox])').forEach(el=>el.style.letterSpacing=spacing)}, {spacing,font});
   const info=await width();assert.equal(info.inner,320);assert.equal(info.scroll,320,JSON.stringify(info));assert.equal(info.footer,info.footerClient,'Footer text must wrap inside the card, not overflow invisibly.');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'32px');assert.equal(await p.evaluate(()=>getComputedStyle(document.body).overflowX),'visible');
 }
 await stress('0px');await stress('2px');await stress('4px');await stress('.12em');await stress('.12em','monospace');
 const q=id=>p.locator('#'+id);await q('qrInput').fill('ST-K7');await q('qrOpen').click();await q('qrPassport').waitFor({state:'visible'});await stress('.12em');
 await q('gateCode').fill('K7ABC1');await q('gateSizeA').fill('3');await q('gateSizeB').fill('4');await p.bringToFront();
 await Promise.all([p.waitForEvent('download'),q('gatePrepare').click()]);
 await q('gateReady').fill('2');await Promise.all([p.waitForEvent('download'),q('gateSave').click()]);
 await p.waitForFunction(()=>document.querySelector('#gateRows').textContent.includes('2 / 3'));
 const table=p.locator('[role=region][aria-label^="Готовность"]');
 assert.ok(await table.evaluate(e=>e.scrollWidth>e.clientWidth));await table.focus();await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('[role=region][aria-label^="Готовность"]').scrollLeft>0);
 await stress('2px');await stress('.12em','monospace');
 assert.deepEqual(errors,[]);console.log('PASS workshop reflow 320px at 200% plus 0px, 2px, 4px and .12em letter spacing, monospace, open QR and populated gate, visible footer fully wrapped, internal keyboard table scroll, JS/external 0');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
