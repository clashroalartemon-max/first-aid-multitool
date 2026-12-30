"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
async function enter(p,id){await p.locator(id).focus();assert.equal(await p.evaluate(()=>document.activeElement.id),id.slice(1));await p.keyboard.press("Enter");}
async function restore(p){await p.evaluate(()=>{for(const [e,v] of window.__reflowFonts||[])e.style.fontSize=v;window.__reflowFonts=[];});}
async function enlarge(p){await restore(p);await p.evaluate(()=>{const es=[...document.querySelectorAll("body,body *")],values=es.map(e=>parseFloat(getComputedStyle(e).fontSize));window.__reflowFonts=es.map(e=>[e,e.style.fontSize]);es.forEach((e,i)=>{if(Number.isFinite(values[i]))e.style.fontSize=2*values[i]+"px"});});}
async function layout(p,lang,stage){
 await restore(p);
 for(const w of [320,390,1365]){
  await p.setViewportSize({width:w,height:800});await p.evaluate(()=>document.fonts.ready);
  for(const enlarged of [false,true]){
   if(enlarged)await enlarge(p);
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const m=await p.evaluate(()=>{const viewport=document.documentElement.clientWidth,main=document.querySelector("main");return {viewport,scroll:document.documentElement.scrollWidth,inner:innerWidth,main:main.scrollWidth,mainClient:main.clientWidth,
    bad:[...main.querySelectorAll("label,button,select,input:not([type=hidden]),a,fieldset,legend,h2,h3,.q-opt,.review-item,.rv-opts,.rv-opt,.rv-opt span:not(.rv-opt-mark),summary")].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden").flatMap(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>viewport+1||r.width<=0||e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&e.tagName!=="SELECT"&&e.tagName!=="INPUT"?[{tag:e.tagName,id:e.id,cls:e.className,right:r.right,left:r.left,client:e.clientWidth,scroll:e.scrollWidth,text:e.textContent.trim().slice(0,80)}]:[]})};});
   console.log(JSON.stringify({lang,stage,w,enlarged,...m}));assert.equal(m.viewport,w);assert.ok(m.scroll<=w+1&&m.inner<=w+1&&m.main<=m.mainClient+1,JSON.stringify(m));assert.deepEqual(m.bad,[]);
   await restore(p);
  }
 }
 await p.setViewportSize({width:320,height:800});await enlarge(p);
}
async function checkHit(p,id){const e=p.locator(id);await e.scrollIntoViewIfNeeded();await e.evaluate(e=>e.scrollIntoView({block:"center",inline:"nearest"}));assert.ok(await e.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}),id);}
async function saved(p){return p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1"),localStorage.getItem("pp-progress-consent")]);}
async function answer(p){if(await p.locator("#q-input").count())await p.locator("#q-input").fill("TEST");else{const input=p.locator(".q-opt input").first();await input.focus();await p.keyboard.press("Space");}await checkHit(p,"#q-next");await enter(p,"#q-next");}
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{for(const lang of ["ru","en","zh"]){
 const c=await b.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",serviceWorkers:"block"});await c.addInitScript(l=>{localStorage.setItem("pp-lang",l);localStorage.setItem("pp-splash","0")},lang);
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/tests.html");await p.locator("#pair-build").waitFor();const initial=await saved(p);await layout(p,lang,"initial");
 await enter(p,"#pick");await layout(p,lang,"topic-picker");await enter(p,"#whole");
 await p.locator("#pair-count").selectOption("12");for(let i=1;i<=12;i++){const e=p.locator('[data-pair-topic][value="'+i+'"]');await e.focus();await p.keyboard.press("Space");assert.equal(await e.isChecked(),true);}
 await p.locator("#pair-seed").fill("4294967295");await checkHit(p,"#pair-build");await enter(p,"#pair-build");await p.locator("#pair-start-A").waitFor();await p.locator("#pair-output summary").focus();await p.keyboard.press("Enter");assert.equal(await p.locator("#pair-output code").count(),24);await layout(p,lang,"paired-preview");
 await checkHit(p,"#pair-scn-load");await enter(p,"#pair-scn-load");await p.locator("#pair-scn-topic").waitFor();await p.locator("#pair-scn-topic").selectOption("bleed");await p.locator("#pair-scn-level").selectOption("1");await p.locator("#pair-scn-A").selectOption("s031");await p.locator("#pair-scn-B").selectOption("s034");await layout(p,lang,"scenario-pair");
 await checkHit(p,"#pair-scn-open-A");await checkHit(p,"#pair-scn-open-B");assert.deepEqual(await saved(p),initial);
 await checkHit(p,"#pair-start-A");await enter(p,"#pair-start-A");await p.locator("#question").waitFor();await layout(p,lang,"paired-question");
 for(let i=0;i<12;i++){await answer(p);}await p.locator(".result-head").waitFor();await layout(p,lang,"paired-review");assert.equal(await p.locator(".review-item").count(),12);await enter(p,"#r-close");
 assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-A");await p.locator('[data-size="5"]').click();await checkHit(p,"#generate");await enter(p,"#generate");await p.locator("#question").waitFor();await layout(p,lang,"ordinary-question");
 for(let i=0;i<5;i++)await answer(p);await p.locator(".result-head").waitFor();await layout(p,lang,"ordinary-review");assert.equal(await p.locator(".review-item").count(),5);assert.deepEqual(await saved(p),initial);assert.deepEqual(errors,[]);
 await c.close();}console.log("All three locales, 3 widths, exact computed text 200%, keyboard and actual quiz results PASS.");}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
