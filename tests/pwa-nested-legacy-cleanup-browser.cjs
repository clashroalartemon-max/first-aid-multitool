"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),primary="/primary/",nested=primary+"lab/",mixed="pp-v90.0",owned="pp-v91.0",ambiguous="pp-v92.0",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};
for(const rel of ["index.html","lab/index.html","lab/bank/index.html"])assert.ok(rec.payload.files[rel],rel);
// Synthetic legacy worker format with actual signed current paths shared by
// the parent and a more specific nested scope. No historical deployment claim.
const legacySW=`const KEY="${mixed}";self.addEventListener("install",e=>e.waitUntil((async()=>{const c=await caches.open(KEY);await c.addAll(["index.html","bank/index.html"]);await self.skipWaiting()})()));self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>{if(e.request.method==="GET"&&new URL(e.request.url).pathname.startsWith("${nested}"))e.respondWith((async()=>{const c=await caches.open(KEY);return await c.match(e.request)||fetch(e.request)})())});`;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/harness.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>uncontrolled</title>");
 if(u.pathname===nested+"sw.js")return res.writeHead(200,{"Content-Type":"application/javascript","Cache-Control":"no-store"}).end(legacySW);
 if(!u.pathname.startsWith(primary))return res.writeHead(404).end();
 const rel=u.pathname.slice(primary.length)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(fs.readFileSync(path.join(root,rel)));
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext(),h=await c.newPage(),s=await c.newPage(),p=await c.newPage(),outside=[],errors=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))outside.push(r.url())});for(const page of [h,s,p])page.on("pageerror",e=>errors.push(e.message));
 await h.goto(origin+"/harness.html");await s.goto(origin+nested+"index.html");
 await h.evaluate(async scope=>{window.__legacy=await navigator.serviceWorker.register(scope+"sw.js",{scope})},nested);
 await s.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});
 const oldController=await s.evaluate(()=>navigator.serviceWorker.controller.scriptURL);assert.equal(oldController,origin+nested+"sw.js");
 await h.evaluate(async ({origin,primary,nested,mixed,owned,ambiguous})=>{
  const put=async(name,url)=>{const c=await caches.open(name);await c.put(url,await fetch(url,{cache:"reload"}));};
  await put(mixed,origin+primary+"index.html");
  for(const url of [origin+primary,origin+primary+"guide.html",origin+primary+"index.html"])await put(owned,url);
  await put(ambiguous,origin+primary+"index.html");await put(ambiguous,origin+nested+"index.html");
  localStorage.setItem("qa-nested-legacy-sentinel","unchanged");
 },{origin,primary,nested,mixed,owned,ambiguous});
 const snapshot=name=>h.evaluate(async k=>{
  if(!await caches.has(k))return null;const cache=await caches.open(k),keys=await cache.keys();
  return Promise.all(keys.sort((a,b)=>a.url.localeCompare(b.url)).map(async q=>{const r=await cache.match(q);return [q.url,q.method,r.status,r.url,btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))]}));
 },name);
 const mixedBefore=await snapshot(mixed),ambiguousBefore=await snapshot(ambiguous);assert.equal(mixedBefore.length,3);assert.equal(ambiguousBefore.length,2);assert.equal((await snapshot(owned)).length,3);
 assert.deepEqual(mixedBefore.map(x=>x[0]),[origin+primary+"index.html",origin+nested+"bank/index.html",origin+nested+"index.html"]);
 const nestedGuide=()=>s.evaluate(async u=>{try{const r=await fetch(u);return {status:r.status,hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}}catch{return false}},origin+nested+"bank/index.html");
 const signedNested={status:200,hash:rec.payload.files["lab/bank/index.html"]};await c.setOffline(true);assert.deepEqual(await nestedGuide(),signedNested);await c.setOffline(false);
 await p.goto(origin+primary+"feedback.html");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated"&&PP_PWA_UPDATE?.snapshot()?.phase==="unchanged",null,{timeout:90000});
 assert.equal(await p.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);
 assert.equal(await snapshot(owned),null,"clearly owned canonical root legacy namespace removed");
 assert.deepEqual(await snapshot(mixed),mixedBefore,"nested worker shared known-path namespace retained");assert.deepEqual(await snapshot(ambiguous),ambiguousBefore,"secondary nested index by itself is ambiguous");
 assert.equal(await h.evaluate(()=>localStorage.getItem("qa-nested-legacy-sentinel")),"unchanged");
 assert.equal(await s.evaluate(()=>navigator.serviceWorker.controller.scriptURL),oldController);assert.equal(await s.evaluate(()=>navigator.serviceWorker.controller.state),"activated");
 await c.setOffline(true);assert.deepEqual(await nestedGuide(),signedNested);
 const cold=await c.newPage();cold.on("pageerror",e=>errors.push(e.message));assert.equal((await cold.goto(origin+primary+"feedback.html")).fromServiceWorker(),true);
 assert.equal(await cold.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);assert.equal(await cold.locator("#fb-survey-form").count(),1);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log("PASS actual more-specific nested legacy worker uses overlapping primary CORE paths, mixed shared and ambiguous nested-index legacy stores byte-exact retained, nested signed offline content remains available; clearly owned root legacy removed, primary cold signed offline trust/feedback, no errors/external");
 await c.close();
 }finally{await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
