"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const roots=process.argv.slice(2,4).map(x=>path.resolve(x));assert.equal(roots.length,2);
const records=roots.map(r=>JSON.parse(fs.readFileSync(path.join(r,"release.json"))));assert.notEqual(records[0].key,records[1].key);
const scope="/first-aid-multitool/",bad="js/site-trust.js",pic="zh/scenarios/media/k06-e2-o2.svg";
const key=i=>fs.readFileSync(path.join(roots[i],"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1]+"-first-aid-"+scope+"-"+records[i].key.slice(-25);
const types={html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav",webm:"video/webm"};
function goodMime(rel){if(rel===bad)return "application/javascript; charset=utf-8";if(rel==="js/common.js")return "application/x-javascript";return types[path.extname(rel).slice(1)]||"application/octet-stream";}
let serving=0,wrong=null,traffic=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/harness.html"||u.pathname===scope+"__qa_client.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>inert native worker fixture</title>");
 if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html",rec=records[serving];
 if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 const raw=fs.readFileSync(path.join(roots[serving],rel)),mime=rel===wrong?"text/plain":goodMime(rel);traffic.push({serving,rel,mime});
 res.writeHead(200,{"Content-Type":mime,"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"}).end(raw);
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,base=origin+scope;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext(),h=await c.newPage(),p=await c.newPage();await h.goto(origin+"/harness.html");
 // Open an inert in-scope client BEFORE native registration. A real app page
 // also requests background updates, which can race the explicit wrong-MIME
 // installation and make its two retry requests an ambiguous total.
 await p.goto(base+"__qa_client.html");
 const oldDraft=await p.evaluate(()=>{
  window.__qaBoot=Math.random();
  const field=document.createElement("textarea");field.id="qa-draft";field.value="SYNTHETIC unsaved response";document.body.append(field);
  return {boot:window.__qaBoot,value:field.value};
 });
 const inspectDraft=()=>p.evaluate(()=>({boot:window.__qaBoot,value:document.querySelector("#qa-draft").value}));
 const start=async suffix=>{const url=base+"sw.js"+suffix;await h.evaluate(async ([url,base])=>{window._qaW=null;const pick=r=>{for(const w of [r.installing,r.waiting,r.active])if(w?.scriptURL===url)window._qaW=w;};const old=await navigator.serviceWorker.getRegistration(base);if(old)old.addEventListener("updatefound",()=>pick(old));const r=await navigator.serviceWorker.register(url,{scope:base,updateViaCache:"none"});pick(r);r.addEventListener("updatefound",()=>pick(r));},[url,base]);await h.waitForFunction(()=>window._qaW&&["activated","redundant"].includes(window._qaW.state),null,{timeout:90000});return h.evaluate(()=>window._qaW.state);};
 assert.equal(await start(""),"activated");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});
 await h.evaluate(async ([k,url])=>{localStorage.setItem("qa-mime-sentinel","unchanged");await(await caches.open(k)).put(url,new Response("sibling untouched"));},[key(0).replace(scope,"/sibling/"),origin+"/sibling/synthetic"]);
 const snapshot=k=>h.evaluate(async k=>{const cache=await caches.open(k),keys=await cache.keys(),a=[];for(let i=0;i<keys.length;i+=8)a.push(...await Promise.all(keys.slice(i,i+8).map(async q=>{const r=await cache.match(q);return [q.url,r.url,r.status,r.headers.get("content-type"),btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))]})));return a.sort((a,b)=>a[0].localeCompare(b[0]));},k);
 const original=await snapshot(key(0)),oldController=await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL);assert.equal(original.length,Object.keys(records[0].payload.files).length+1);
 serving=1;wrong=bad;const n=traffic.length;assert.equal(await start("?qa-mime-wrong=1"),"redundant");
 assert.equal(await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),oldController);assert.deepEqual(await snapshot(key(0)),original);assert.equal(await h.evaluate(k=>caches.has(k),key(1)),false);assert.deepEqual(await inspectDraft(),oldDraft);
 assert.equal(traffic.slice(n).filter(t=>t.rel===bad&&t.mime==="text/plain").length,2,"one forced reload attempted after wrong MIME");
 // The old application is still verified in a real cold offline document,
 // but only AFTER measuring the isolated native installation fault.
 serving=0;wrong=null;await c.setOffline(true);const oldPage=await c.newPage();
 assert.equal((await oldPage.goto(base+"feedback.html")).fromServiceWorker(),true);
 assert.equal(await oldPage.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),records[0].payload.version);
 await oldPage.close();await c.setOffline(false);
 console.log("PASS wrong-MIME signed JS target refused after two native requests, prior signed cache/controller exact, no target cache, old offline trust still works");
 // The rejected candidate uses a synthetic query URL. Recover through the
 // real canonical registration, observing changed native worker identity.
 // Leaving a query-suffixed worker active makes the app's normal cold-page
 // canonical registration try a different script URL while offline.
 serving=1;await p.evaluate(()=>{window.__qaOldController=navigator.serviceWorker.controller});
 await h.evaluate(async base=>{const r=await navigator.serviceWorker.getRegistration(base),old=r.active;window._qaW=null;const pick=()=>{for(const w of [r.installing,r.waiting,r.active])if(w&&w!==old)window._qaW=w;};r.addEventListener("updatefound",pick);await r.update();pick();},base);
 await h.waitForFunction(()=>window._qaW?.state==="activated",null,{timeout:90000});
 await p.waitForFunction(url=>navigator.serviceWorker.controller?.scriptURL===url&&navigator.serviceWorker.controller!==window.__qaOldController,base+"sw.js",{timeout:90000});assert.deepEqual(await inspectDraft(),oldDraft);
 const errors=[],pageErrors=[];const q=await c.newPage();q.on("console",m=>{if(m.type()==="error")errors.push(m.text())});q.on("pageerror",e=>pageErrors.push(e.message));
 await c.setOffline(true);assert.equal((await q.goto(base+"feedback.html")).fromServiceWorker(),true);
 assert.equal(await q.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),records[1].payload.version);assert.equal(await q.locator("#site-update-panel").count(),1);assert.equal(await q.locator("#fb-survey-form").count(),1);assert.deepEqual(errors,[]);assert.deepEqual(pageErrors,[]);
 await c.setOffline(false);
 const detail=rel=>h.evaluate(async ([k,u])=>{const r=await (await caches.open(k)).match(u);return r?{status:r.status,mime:r.headers.get("content-type"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}:null},[key(1),base+rel]);
 const drop=rel=>h.evaluate(async ([k,u])=>(await caches.open(k)).delete(u),[key(1),base+rel]);
 const seed=rel=>h.evaluate(async ([k,u])=>{const r=await fetch(u,{cache:"reload"});await(await caches.open(k)).put(u,r);return r.url},[key(1),base+rel]);
 const fetchDetails=rel=>q.evaluate(async url=>{try{const r=await fetch(url,{cache:"reload"});return {status:r.status,mime:r.headers.get("content-type"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}}catch{return false}},base+rel);
 assert.equal((await detail(bad)).mime,goodMime(bad));assert.equal((await detail("js/pwa.js")).mime,goodMime("js/pwa.js"));assert.equal((await detail("js/common.js")).mime,goodMime("js/common.js"));
 for(const rel of [bad,"css/main.css","feedback.html",pic]){
  const expected={status:200,mime:goodMime(rel),hash:records[1].payload.files[rel]||records[1].payload.images[rel]};
  await drop(rel);wrong=rel;assert.equal(await fetchDetails(rel),false);assert.equal(await detail(rel),null);
  assert.equal(await seed(rel),base+rel);const poisoned=await detail(rel);assert.equal(poisoned.mime,"text/plain");assert.equal(poisoned.hash,expected.hash);
  await c.setOffline(true);assert.equal(await fetchDetails(rel),false);await c.setOffline(false);
  assert.equal(await fetchDetails(rel),false);assert.deepEqual(await detail(rel),poisoned);
  wrong=null;assert.deepEqual(await fetchDetails(rel),expected);assert.deepEqual(await detail(rel),expected);
  await c.setOffline(true);assert.deepEqual(await fetchDetails(rel),expected);await c.setOffline(false);
 }
 assert.equal(await h.evaluate(()=>localStorage.getItem("qa-mime-sentinel")),"unchanged");
 assert.equal(await h.evaluate(async ([k,u])=>await(await(await caches.open(k)).match(u)).text(),[key(0).replace(scope,"/sibling/"),origin+"/sibling/synthetic"]),"sibling untouched");
 assert.deepEqual(pageErrors,[]);
 console.log("PASS production-compatible HTML/CSS/JS aliases+charset/SVG install and offline trust/feedback page; wrong MIME fresh/cached runtime for JS,CSS,HTML,SVG rejected, healthy repair retains exact signed bytes offline");
 await c.close();
 }finally{await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
