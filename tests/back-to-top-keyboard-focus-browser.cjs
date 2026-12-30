'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});
 try{for(const lang of ['ru','en','zh'])for(const width of [320,1365])for(const route of ['about.html','guide.html','index.html']){
  const c=await browser.newContext({viewport:{width,height:780},reducedMotion:'reduce',serviceWorkers:'block'});try{
   await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   assert.ok((await p.goto(base+'/'+route))?.ok());await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.evaluate(()=>document.fonts.ready);
   const top=p.locator('#to-top'),brand=p.locator('.topbar .brand');
   const startTabindex=await brand.getAttribute('tabindex');
   const scroll=async()=>{await p.evaluate(()=>window.scrollTo(0,Math.min(2000,document.documentElement.scrollHeight-innerHeight)));await p.locator('#to-top.show').waitFor();};
   const settled=()=>p.waitForFunction(()=>scrollY===0&&!document.querySelector('#to-top').classList.contains('show'));
   const trace=()=>p.evaluate(()=>{window.qaTop=[];document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')window.qaTop.push(['key',e.isTrusted,e.target.id])},true);document.addEventListener('click',e=>{if(e.target.id==='to-top')window.qaTop.push(['click',e.isTrusted,e.detail])},true)});
   await trace();
   for(const key of ['Enter','Space']){
    await scroll();await top.focus();assert.equal(await top.evaluate(e=>document.activeElement===e),true);
    await p.keyboard.press(key);await settled();
    assert.equal(await brand.evaluate(e=>document.activeElement===e),true);
    assert.equal(await brand.getAttribute('tabindex'),startTabindex);
    assert.equal(await brand.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight}),true);
    await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>{const e=document.activeElement,r=e.getBoundingClientRect();return e!==document.body&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight}),true);
    assert.equal(await p.evaluate(()=>scrollY),0);
   }
   await scroll();await top.click();await settled();assert.equal(await brand.evaluate(e=>document.activeElement===e),false,'pointer focus behavior must remain unchanged');
   const events=await p.evaluate(()=>window.qaTop);assert.deepEqual(events.filter(e=>e[0]==='click'),[['click',true,0],['click',true,0],['click',true,1]]);assert.deepEqual(errors,[]);
   console.log(JSON.stringify({lang,width,route,keyboardEnterAndSpace:true,brandVisibleAndTabContinues:true,pointerUnchanged:true,events}));
  }finally{await c.close()}
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
