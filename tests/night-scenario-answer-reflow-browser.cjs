'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const bank=require(process.env.SCENARIO_BANK||path.resolve(__dirname,'../scenarios/bank.json'));
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4308').replace(/\/$/,'');
const baseline=process.env.MEASURE_BASELINE==='1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const lang of ['ru','en','zh'])for(const width of [320,390]){
   const c=await b.newContext({viewport:{width,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
    for(const id of ['k06','s001']){
     const p=await c.newPage(),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));
     await p.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===new URL(base).origin)return r.continue();external.push(r.request().url());return r.abort()});
     await p.goto(base+'/scenarios.html?case='+id,{waitUntil:'networkidle'});await p.waitForFunction(l=>document.documentElement.lang===l,lang);
     await p.locator('#scn-choices [data-choice]').first().waitFor();await p.evaluate(()=>document.fonts.ready);
     const measure=()=>p.evaluate(()=>({doc:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('#scn-choices .choice-btn')].map(e=>{
      const b=e.getBoundingClientRect(),label=e.querySelector('span:not(.choice-num)')||e,r=document.createRange();r.selectNodeContents(label);
      const num=e.querySelector('.choice-num'),n=num?.getBoundingClientRect();
      return {id:e.dataset.choice??e.dataset.correctStep,label:label.textContent,button:[b.left,b.top,b.right,b.bottom],font:parseFloat(getComputedStyle(label).fontSize),num:n?[n.left,n.top,n.right,n.bottom]:null,glyphs:[...r.getClientRects()].filter(g=>g.width&&g.height).map(g=>[g.left,g.top,g.right,g.bottom])};
     })}));
     const unzoom=()=>p.evaluate(()=>{if(window.__fontBackup)for(const [e,s] of window.__fontBackup)if(e.isConnected)e.style.fontSize=s;window.__fontBackup=null});
     const zoom=()=>p.evaluate(()=>{const es=[...document.querySelectorAll('body,body *')],sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));window.__fontBackup=es.map(e=>[e,e.style.fontSize]);es.forEach((e,i)=>{if(Number.isFinite(sizes[i]))e.style.fontSize=sizes[i]*2+'px'})});
     const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const states=[];
     async function state(name){
      await unzoom();await settle();await p.waitForTimeout(100);const normal=await measure();await zoom();await settle();await p.waitForTimeout(200);const enlarged=await measure();
      assert.equal(normal.doc,width);assert.equal(enlarged.doc,width);
      for(const m of baseline?[normal]:[normal,enlarged]){
       assert.ok(m.buttons.length>0);
       for(const q of m.buttons){const [l,t,r,b]=q.button;assert.ok(q.glyphs.length>0);for(const g of q.glyphs){assert.ok(g[0]>=l-.5&&g[1]>=t-.5&&g[2]<=r+.5&&g[3]<=b+.5,[id,lang,width,name,q.id,'glyph escapes button'].join(' '));assert.ok(g[0]>=-.5&&g[2]<=width+.5);if(q.num)assert.ok(g[0]>=q.num[2]-.5,'text overlaps choice number');}}
      }
      assert.deepEqual(normal.buttons.map(q=>[q.id,q.label]),enlarged.buttons.map(q=>[q.id,q.label]));
      assert.ok(enlarged.buttons.every((q,i)=>Math.abs(q.font-normal.buttons[i].font*2)<.01));
      states.push({name,normal,enlarged});
     }
     const item=bank.items.find(s=>s.id===id),initial=item.scenes[item.start].choices;
     const wrong=initial.findIndex(x=>!x.correct),right=initial.findIndex(x=>x.correct);
     async function enter(selector){const el=p.locator(selector).first();await el.focus();assert.ok(await el.evaluate(e=>e===document.activeElement));await p.keyboard.press('Enter')}
     await state('initial');
     await enter('[data-choice="'+wrong+'"]');
     if(id==='k06'){
      const notice=p.locator('#scn-choices .notice[role=status]');await notice.waitFor();assert.ok(await notice.evaluate(e=>e===document.activeElement));
      await state('correction');await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement.matches('[data-correct-step]')));
      await enter('[data-correct-step="'+right+'"]');
      const fail=p.locator('#scn-choices .verdict.fail');await fail.waitFor();assert.ok(await fail.evaluate(e=>e===document.activeElement));
      await enter('#scn-next');assert.ok(await p.locator('#scn-caption').evaluate(e=>e===document.activeElement));
      await state('next');await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement.matches('[data-choice]')));
      const nextCorrect=item.scenes[item.steps[1]].choices.findIndex(x=>x.correct);await enter('[data-choice="'+nextCorrect+'"]');
      const ok=p.locator('#scn-choices .verdict.ok');await ok.waitFor();assert.ok(await ok.evaluate(e=>e===document.activeElement));
     }else{
      const fail=p.locator('#scn-choices .verdict.fail');await fail.waitFor();assert.ok(await fail.evaluate(e=>e===document.activeElement));
     }
     assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
     console.log(JSON.stringify({id,lang,width,states,keyboard:true}));await p.close();
    }
   }finally{await c.close()}
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
