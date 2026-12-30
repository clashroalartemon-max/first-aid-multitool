'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4291').replace(/\/$/,'');
const pages=['reference','special-conditions','international'],reps=Number(process.env.REPS||1),baseline=process.env.MEASURE_BASELINE==='1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});
 try{
  const jobs=pages.flatMap(route=>['ru','en','zh'].flatMap(lang=>[320,390].flatMap(width=>Array.from({length:reps},(_,rep)=>({route,lang,width,rep})))));let i=0;
  await Promise.all([0,1].map(async()=>{while(i<jobs.length){
   const {route,lang,width,rep}=jobs[i++],c=await b.newContext({viewport:{width,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    const p=await c.newPage(),errors=[],external=[];
    p.on('pageerror',e=>errors.push(e.message));
    await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0');window.shifts=[];new PerformanceObserver(o=>o.getEntries().forEach(e=>{if(!e.hadRecentInput)window.shifts.push({v:e.value,t:e.startTime,src:e.sources.map(s=>({node:s.node?.nodeName,cl:typeof s.node?.className==='string'?s.node.className:null,before:[s.previousRect.x,s.previousRect.y,s.previousRect.width,s.previousRect.height],after:[s.currentRect.x,s.currentRect.y,s.currentRect.width,s.currentRect.height]}))})})).observe({type:'layout-shift',buffered:true});},lang);
    await p.route(/^https?:\/\//,async r=>{let u=new URL(r.request().url());if(u.origin!==new URL(base).origin){external.push(r.request().url());return r.abort()}if(/\.(woff2?|ttf|otf)$/.test(u.pathname)||/\/js\/(i18n\.js|i18n-zh\.json)$/.test(u.pathname))await new Promise(r2=>setTimeout(r2,500));return r.continue();});
    await p.goto(base+'/'+route+'.html',{waitUntil:'networkidle'});await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);
    const measure=()=>p.evaluate(()=>({doc:document.documentElement.scrollWidth,tabs:[...document.querySelectorAll('.knowledge-tabs a')].map(a=>{const b=a.getBoundingClientRect(),s=a.querySelector('span'),r=document.createRange();r.selectNodeContents(s);return {label:a.textContent,href:a.getAttribute('href'),current:a.getAttribute('aria-current'),font:parseFloat(getComputedStyle(s).fontSize),anchor:[b.left,b.top,b.right,b.bottom],glyphs:[...r.getClientRects()].map(g=>[g.left,g.top,g.right,g.bottom])}})}));
    const cold=await p.evaluate(()=>window.shifts),cls=cold.reduce((s,e)=>s+e.v,0),normal=await measure();
    await p.evaluate(()=>{const es=[...document.querySelectorAll('body,body *')],sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>{if(Number.isFinite(sizes[i]))e.style.fontSize=sizes[i]*2+'px'})});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.waitForTimeout(250);const enlarged=await measure();
    for(const state of baseline?[normal]:[normal,enlarged]){assert.equal(state.doc,width);assert.equal(state.tabs.length,3);
     for(const t of state.tabs){const [l,y,r,b]=t.anchor;assert.ok(t.glyphs.length);for(const [x,top,right,bottom] of t.glyphs){assert.ok(x>=l-.5&&right<=r+.5&&top>=y-.5&&bottom<=b+.5,[route,lang,width,'tab label escaped',t.label].join(' '));assert.ok(x>=-.5&&right<=width+.5);}}
    }
    assert.deepEqual(normal.tabs.map(t=>[t.label,t.href,t.current]),enlarged.tabs.map(t=>[t.label,t.href,t.current]));assert.ok(enlarged.tabs.every((t,n)=>Math.abs(t.font-normal.tabs[n].font*2)<.01));
    const next=pages[(pages.indexOf(route)+1)%pages.length],tab=p.locator('.knowledge-tabs a[href="'+next+'.html"]');
    await tab.focus();assert.equal(await tab.evaluate(e=>e===document.activeElement),true);
    await p.keyboard.press('Enter');await p.waitForURL(base+'/'+next+'.html');await p.waitForFunction(l=>document.documentElement.lang===l,lang);assert.equal(await p.locator('.knowledge-tabs a[aria-current=page]').getAttribute('href'),next+'.html');
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log(JSON.stringify({route,lang,width,rep,normal,enlarged,cls,cold,keyboard:true,errors,external}));
   }finally{await c.close()}
  }}));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
