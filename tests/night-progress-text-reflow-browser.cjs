"use strict";
const assert=require("node:assert/strict"),fs=require("fs"),{chromium}=require("playwright");
const root=process.argv[2]||require("node:path").resolve(__dirname,".."),base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const t=Date.now()-600000;
const stateKeys=["pp-progress-v1","pp-adaptive-learning-v1","pp-progress-consent","pp-progress-generation-v1"];
async function stored(p){return p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),stateKeys);}
async function restore(p){await p.evaluate(()=>{for(const [e,v] of window.__qaFont||[])e.style.fontSize=v;window.__qaFont=[];});}
async function measure(p,lang,stage){
 await restore(p);
 for(const w of [320,390]){
 await p.setViewportSize({width:w,height:800});
 for(const enlarged of [false,true]){
  if(enlarged)await p.evaluate(()=>{const es=[...document.querySelectorAll("body,body *")],sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));window.__qaFont=es.map(e=>[e,e.style.fontSize]);es.forEach((e,i)=>{if(Number.isFinite(sizes[i]))e.style.fontSize=sizes[i]*2+"px"})});
  await p.evaluate(()=>document.fonts.ready);
  const data=await p.evaluate(()=>({doc:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,inner:innerWidth,
   bad:[...document.querySelectorAll("main *")].filter(e=>e.getClientRects().length&&!e.closest(".pp-table-wrap,.pp-learning-status")).map(e=>{const r=e.getBoundingClientRect();return {id:e.id,tag:e.tagName,cls:String(e.className),right:r.right,left:r.left,client:e.clientWidth,scroll:e.scrollWidth,text:e.textContent.trim().slice(0,70)}}).filter(e=>e.right>document.documentElement.clientWidth+1||e.client>0&&e.scroll>e.client+2&&e.tag!=="INPUT").sort((a,b)=>b.right-a.right).slice(0,12),
   table:[...document.querySelectorAll(".pp-table-wrap")].map(e=>({width:e.clientWidth,scroll:e.scrollWidth,right:e.getBoundingClientRect().right})),
   links:[...document.querySelectorAll(".adaptive-route a")].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);return {right:r.right,left:r.left,glyphs:[...range.getClientRects()].filter(x=>x.width&&x.height).map(x=>({left:x.left,right:x.right}))};})}));
  const badGlyphs=data.links.flatMap(e=>e.glyphs.filter(g=>g.right>e.right+1||g.left<e.left-1));assert.equal(data.viewport,w);console.log(JSON.stringify({lang,stage,w,enlarged,...data,links:data.links.length,badGlyphs}));assert.ok(data.doc<=w+1&&data.inner<=w+1);assert.deepEqual(data.bad,[]);assert.deepEqual(badGlyphs,[]);assert.ok(data.table.every(t=>t.right<=w+1));
  const long=p.locator(".adaptive-route a:visible").filter({hasText:"UNBROKENSYNTHETICTITLE"}).first();const link=await long.count()?long:p.locator(".adaptive-route a:visible").first();await link.scrollIntoViewIfNeeded();await link.focus();await link.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const hit=await link.evaluate(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {active:document.activeElement===e,hit:e.contains(t),r:{x:r.x,y:r.y,w:r.width,h:r.height},target:t&&[t.tagName,t.id,t.className],viewport:innerHeight,scrollY:scrollY};});assert.ok(hit.active&&hit.hit,JSON.stringify(hit));
  await restore(p);
 }
 }
 await p.setViewportSize({width:320,height:800});
}
(async()=>{const b=await chromium.launch({headless:true});try{for(const lang of ["ru","en","zh"]){
 const c=await b.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:true});await c.addInitScript(l=>{localStorage.setItem("pp-lang",l);localStorage.setItem("pp-splash","0")},lang);
 const p=await c.newPage();await p.goto(base+"/progress.html");await p.locator("#pp-consent-toggle").waitFor();await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1"&&PP_PROGRESS.pending()===0);
 const bank=JSON.parse(fs.readFileSync(root+"/"+(lang==="ru"?"":lang+"/")+"scenarios/bank.json")).items;
 const aa=Array.from({length:120},(_,i)=>{const a=bank[i%bank.length];return {kind:"scenario",id:a.id,title:i===119?"UNBROKENSYNTHETICTITLE".repeat(8):a.title,topic:a.topic,level:a.level,correct:0,total:1,elapsedSeconds:10,at:t+i,attemptId:"synthetic-layout-"+i,decisions:[{sceneId:"start",correct:false,elapsedSeconds:10}]};});
 const core={xp:180,scn:{done:60,perfect:0,chains:0,completed:Object.fromEntries(bank.slice(0,60).map(a=>[a.id,t]))},history:Array.from({length:60},(_,i)=>({t:t+1000-i,type:"scenario",title:i===0?"W".repeat(160):"Synthetic title "+i,xp:3})),ach:{},tests:{},reviews:{}};
 await p.evaluate(({core,aa})=>{const generation=localStorage.getItem("pp-progress-generation-v1");localStorage.setItem("pp-progress-v1",JSON.stringify({...core,generation}));localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify({version:1,generation,attempts:aa}));},{core,aa});await p.reload();await p.waitForFunction(()=>PP_ADAPTIVE.snapshot().length===120);
 const original=await stored(p);await measure(p,lang,"populated");
 for(const d of ["due","later","unmeasured","mistakes","history"]){const s=p.locator('summary[data-adaptive-focus="'+d+'-details"]');if(await s.count()){await s.focus();await p.keyboard.press("Enter");assert.ok(await s.evaluate(e=>e.parentElement.open));}}
 assert.ok(await p.locator(".adaptive-route a:visible").filter({hasText:"UNBROKENSYNTHETICTITLE"}).count(),"opened real plan contains long link");
 await measure(p,lang,"all-history");
 // Preview actual downloaded local backups without applying them.
 for(const name of ["pp-backup","pp-core-backup"]){const btn=p.locator("#"+name+"-export"),promise=p.waitForEvent("download");await btn.click();const d=await promise,buffer=fs.readFileSync(await d.path());await p.locator("#"+name+"-file").setInputFiles({name:"synthetic.json",mimeType:"application/json",buffer});await p.locator("#"+name+"-restore").waitFor();assert.deepEqual(await stored(p),original);await measure(p,lang,name+"-preview");await p.locator("#"+name+"-cancel").click();}
 assert.deepEqual(await stored(p),original);
 const longLink=p.locator(".adaptive-route a:visible").filter({hasText:"UNBROKENSYNTHETICTITLE"}).first();const href=await longLink.getAttribute("href");assert.ok(href.startsWith("scenarios.html?case="));await longLink.focus();await p.keyboard.press("Enter");await p.locator("#scn-choices [data-choice]").first().waitFor();assert.equal(new URL(p.url()).search,new URL(href,base+"/").search);assert.deepEqual(await stored(p),original);
 await c.close();
}console.log("Populated personal progress text reflow, two actual backup previews/cancel and real long-link keyboard navigation PASS in three locales.");}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
