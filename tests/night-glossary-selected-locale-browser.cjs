'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4299').replace(/\/$/,'');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{
 for(const lang of ['ru','en','zh'])for(const width of [320,390]){
  const c=await b.newContext({viewport:{width,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'});
  try{
   const p=await c.newPage(),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));
   await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
   let release,arrival;const hold=new Promise(r=>release=r),arrived=new Promise(r=>arrival=r);
   await p.route(/^https?:\/\//,async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(base).origin){external.push(route.request().url());return route.abort()}if(/\/js\/side-rails\.js$/.test(u.pathname)){arrival();await hold;}return route.continue()});
   try{
    await p.goto(base+'/glossary.html',{waitUntil:'commit'});await arrived;await p.locator('#glossary-list .pp-term').first().waitFor();
    const measure=()=>p.evaluate(()=>({lang:document.documentElement.lang,pref:window.PP.getLang(),count:document.querySelectorAll('#glossary-list .pp-term').length,azHidden:document.querySelector('#glossary-az').hidden,buttons:[...document.querySelectorAll('#glossary-az button')].map(x=>({label:x.textContent,id:x.dataset.l,disabled:x.disabled,selected:x.getAttribute('aria-pressed')})),cards:[...document.querySelectorAll('#glossary-list .pp-term')].map(e=>({id:e.id,term:e.querySelector('h3').textContent,definition:e.querySelector('p').textContent}))}));
    const validate=m=>{
      assert.equal(m.pref,lang);assert.ok(m.count>20);
      if(lang==='zh'){assert.equal(m.azHidden,true);assert.deepEqual(m.buttons,[]);}
      else{assert.equal(m.azHidden,false);const expected=new Set(m.cards.map(e=>e.term.charAt(0).toUpperCase()));const enabled=m.buttons.filter(b=>!b.disabled&&b.id!=='all');assert.ok(enabled.length>1);assert.deepEqual([...new Set(enabled.map(b=>b.id))].sort(),[...expected].sort());assert.equal(m.buttons[0].id,'all');assert.equal(m.buttons[0].selected,'true');assert.equal(m.buttons.filter(b=>b.selected==='true').length,1);}
    };
    const before=await measure();assert.equal(before.lang,'ru','locale UI init deliberately held');validate(before);
    release();await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.waitForLoadState('networkidle');await p.waitForTimeout(250);const after=await measure();validate(after);
    assert.deepEqual(after.cards,before.cards,'localized source cards unchanged across UI dictionary initialization');
    const input=p.locator('#glossary-search');
    await p.evaluate(()=>{const es=[...document.querySelectorAll('body,body *')],f=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>{if(Number.isFinite(f[i]))e.style.fontSize=f[i]*2+'px'})});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.waitForTimeout(200);
    if(lang!=='zh'){
      const az=p.locator('#glossary-az'), all=az.locator('[data-l=all]'), letter=az.locator('button:not([disabled]):not([data-l=all])').first();
      const id=await letter.getAttribute('data-l');await letter.focus();assert.ok(await letter.evaluate(e=>e===document.activeElement));await p.keyboard.press('Enter');assert.ok(await letter.evaluate(e=>e===document.activeElement));assert.equal(await letter.getAttribute('aria-pressed'),'true');
      assert.ok(await p.locator('#glossary-list .pp-term h3').evaluateAll(a=>a.length>0&&a.every(e=>e.textContent.charAt(0).toUpperCase()===a[0].textContent.charAt(0).toUpperCase())));
      assert.equal((await p.locator('#glossary-list .pp-term h3').first().textContent()).charAt(0).toUpperCase(),id);
      await all.focus();await p.keyboard.press('Enter');assert.ok(await all.evaluate(e=>e===document.activeElement));assert.equal(await p.locator('#glossary-list .pp-term').count(),after.count);
    }
    await input.focus();await input.fill(after.cards[0].term);await p.waitForFunction(n=>document.querySelectorAll('#glossary-list .pp-term').length<n,after.count);assert.ok(await input.evaluate(e=>e===document.activeElement));
    await input.fill('');await p.waitForFunction(n=>document.querySelectorAll('#glossary-list .pp-term').length===n,after.count);assert.ok(await input.evaluate(e=>e===document.activeElement));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log(JSON.stringify({lang,width,before,after,keyboard:true}));
   }finally{release()}
  }finally{await c.close()}
 }
 // Storage unavailable: same existing RU fallback used by the data loader.
 const c=await b.newContext({viewport:{width:320,height:640},serviceWorkers:'block'});
 try{
  const p=await c.newPage();await p.addInitScript(()=>{Storage.prototype.getItem=function(){throw new DOMException('Blocked','SecurityError')}});
  await p.goto(base+'/glossary.html',{waitUntil:'networkidle'});await p.locator('#glossary-list .pp-term').first().waitFor();
  assert.equal(await p.evaluate(()=>PP.getLang()),'ru');
  assert.ok(await p.locator('#glossary-az button:not([disabled]):not([data-l=all])').count()>1);
  assert.equal(await p.locator('#glossary-az [data-l=all]').textContent(),'Все');
  console.log(JSON.stringify({storageBlocked:true,locale:'ru',filter:true}));
 }finally{await c.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
