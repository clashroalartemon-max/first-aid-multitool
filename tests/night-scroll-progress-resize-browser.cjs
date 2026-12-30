'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const baseline=process.env.MEASURE_BASELINE==='1';
const read=p=>p.evaluate(()=>{let h=document.documentElement,e=document.querySelector('.scroll-progress i'),outer=e.parentElement.getBoundingClientRect().width,actual=parseFloat(e.style.width),max=h.scrollHeight-h.clientHeight;return {y:scrollY,h:h.scrollHeight,v:h.clientHeight,actual,expected:max>0?(h.scrollTop||document.body.scrollTop)/max*100:0,rendered:outer?e.getBoundingClientRect().width/outer*100:0,viewport:[innerWidth,innerHeight]}});
// Responsive DOM can reflow in a later frame after the first valid ratio.
// Require the same measured geometry and correct bar on three consecutive
// animation frames; return that exact sampled state, not a second later read.
let settleToken=0;
async function settled(p,wait=true){
 if(!wait){await p.waitForTimeout(500);return read(p)}
 const handle=await p.waitForFunction(token=>{
  let h=document.documentElement,e=document.querySelector('.scroll-progress i'),outer=e.parentElement.getBoundingClientRect().width,actual=parseFloat(e.style.width),max=h.scrollHeight-h.clientHeight;
  const x={y:scrollY,h:h.scrollHeight,v:h.clientHeight,actual,expected:max>0?(h.scrollTop||document.body.scrollTop)/max*100:0,rendered:outer?e.getBoundingClientRect().width/outer*100:0,viewport:[innerWidth,innerHeight]};
  const prev=window.__qaScrollSettled;
  const valid=outer>0&&Math.abs(x.actual-x.expected)<.02&&Math.abs(x.rendered-x.expected)<.15;
  const same=prev&&prev.token===token&&x.y===prev.x.y&&x.h===prev.x.h&&x.v===prev.x.v&&x.viewport[0]===prev.x.viewport[0]&&x.viewport[1]===prev.x.viewport[1];
  const count=valid?(same?prev.count+1:1):0;
  window.__qaScrollSettled={token,x,count};
  return count>=3?x:false;
 },++settleToken,{polling:'raf'});
 try{return await handle.jsonValue()}finally{await handle.dispose()}
}
async function run(b,route,lang){const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[],foreign=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))foreign.push(r.url())});await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
 try{await p.goto(base+'/'+route+'.html',{waitUntil:'networkidle',timeout:60000});await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.evaluate(()=>document.fonts.ready);await p.mouse.move(350,550);await p.mouse.wheel(0,1000);await p.waitForFunction(()=>scrollY>0);const normalStart=await settled(p);
 await p.setViewportSize({width:980,height:600});const normalResize=await settled(p,!baseline);
 await p.evaluate(()=>{const es=[...document.querySelectorAll('body,body *')],sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>{if(Number.isFinite(sizes[i]))e.style.fontSize=sizes[i]*2+'px'})});await p.mouse.move(880,500);await p.mouse.wheel(0,550);await p.waitForTimeout(180);const largeStart=await settled(p);
 await p.setViewportSize({width:568,height:320});const landscape=await settled(p,!baseline);await p.setViewportSize({width:320,height:760});const small=await settled(p,!baseline);
 await p.mouse.move(300,600);await p.mouse.wheel(0,400);await p.waitForTimeout(150);const scrollAgain=await settled(p);
 console.log(JSON.stringify({route,lang,normalStart,normalResize,largeStart,landscape,small,scrollAgain,errors,foreign}));assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);if(!baseline){for(const s of [normalStart,normalResize,largeStart,landscape,small,scrollAgain]){assert.ok(Math.abs(s.actual-s.expected)<.02);assert.ok(Math.abs(s.rendered-s.expected)<.15)}assert.ok(normalResize.y===normalStart.y,'ordinary resize fixture preserves real native scroll position')}
 }finally{await c.close()}}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{for(const route of ['guide','teachers','reference'])for(const lang of ['ru','en','zh'])await run(b,route,lang)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
