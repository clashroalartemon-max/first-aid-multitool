'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:4467',fixture=path.join(process.env.SMALLCELL_FIXTURE_DIR||path.join(__dirname,'fixtures','study-v7-cancel'),'v7-old-710.json'),v7=fs.readFileSync(fixture),v7id=JSON.parse(v7).id,receipt='a'.repeat(24),v6=JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode:'trio',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2),file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.isBuffer(raw)?raw:Buffer.from(raw)});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{
 for(const route of ['lab/study/index.html','plan2-study.html'])for(const kind of ['desk','group']){
 const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));const v7mode=kind==='desk',marker=v7mode?v7id:receipt,input=p.locator('#'+(v7mode?'import7':'reports')),status=p.locator('#'+(v7mode?'status7':'import-status'));
 await p.addInitScript(marker=>{const original=Map.prototype.set;window.__qaMaps=[];Map.prototype.set=function(key,val){const result=original.call(this,key,val);if(key===marker&&!window.__qaMaps.includes(this))window.__qaMaps.push(this);return result}},marker);
 await p.goto(base+'/'+route+'#'+kind);if(route==='plan2-study.html')await p.locator('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});await input.setInputFiles(file('first.json',v7mode?v7:v6));await status.getByText(v7mode?/В подборке — 1/:/Всего принято — 1/).waitFor();
 await p.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name!=='held.json')return original.call(this);return new Promise(()=>{window.__qaHeld=true})}});
 await input.setInputFiles(file('held.json',v7mode?v7:v6));await p.waitForFunction(()=>window.__qaHeld===true);
 const before=await p.evaluate(marker=>window.__qaMaps.filter(m=>m.has(marker)).length,marker);assert.ok(before>=2,'actual accepted and staged maps tracked');
 // Register after app's own pagehide listener. On genuine navigation, capture only booleans/counts after it has executed.
 await p.evaluate(marker=>{addEventListener('pagehide',()=>{sessionStorage.setItem('__qa-lifecycle-proof',JSON.stringify({remaining:window.__qaMaps.filter(m=>m.has(marker)).length,tracked:window.__qaMaps.length}))},{once:true})},marker);
 await p.goto(base+'/lab/index.html');const after=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('__qa-lifecycle-proof')||'null'));assert.ok(after);console.log(JSON.stringify({route,kind,before,after}));assert.equal(after.remaining,0);
 assert.deepEqual(errs,[]);await c.close();}
 console.log('PASS actual native pagehide both V6/V7 accepted and staged maps cleared; test retains references solely to verify explicit clear, no GC/external leak claim');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
