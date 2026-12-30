"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),primary="/primary/",sibling="/sibling/",mixed="pp-v90.0",owned="pp-v91.0",siblingOnly="pp-v92.0",unknown="pp-v93.0",query="pp-v94.0",shaped="pp-v95.0",foreign="pp-v96.0",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};
// Synthetic legacy scope fixture uses actual historical shared cache-name format;
// not a claim that this exact tiny script was a deployed historical release.
const legacySW=`const KEY="${mixed}";self.addEventListener("install",e=>e.waitUntil((async()=>{const c=await caches.open(KEY);await c.addAll(["index.html","guide.html"]);await self.skipWaiting()})()));self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>{if(e.request.method==="GET"&&new URL(e.request.url).pathname.startsWith("/sibling/"))e.respondWith((async()=>{const c=await caches.open(KEY);return await c.match(e.request)||fetch(e.request)})())});`;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/harness.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>uncontrolled</title>");
 if(u.pathname===sibling+"sw.js")return res.writeHead(200,{"Content-Type":"application/javascript","Cache-Control":"no-store"}).end(legacySW);
 if(u.pathname===sibling+"index.html"||u.pathname===sibling+"guide.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>Synthetic legacy sibling</title><p>Sibling offline guide</p>");
 if(!u.pathname.startsWith(primary))return res.writeHead(404).end();
 const rel=u.pathname.slice(primary.length)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(fs.readFileSync(path.join(root,rel)));
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext(),h=await c.newPage(),s=await c.newPage(),p=await c.newPage(),outside=[],errors=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))outside.push(r.url())});for(const page of [h,s,p])page.on("pageerror",e=>errors.push(e.message));
 await h.goto(origin+"/harness.html");await s.goto(origin+sibling+"index.html");
 await h.evaluate(async scope=>{window.__legacy=await navigator.serviceWorker.register(scope+"sw.js",{scope})},sibling);
 await s.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});
 const signedKey=rec.key.slice(-25),oldSigned="pp-v98.0-first-aid-"+primary+"-"+signedKey,siblingSigned="pp-v98.0-first-aid-"+sibling+"-"+signedKey,nestedSigned="pp-v98.0-first-aid-"+primary+"nested/-"+signedKey;
 await h.evaluate(async ({origin,primary,sibling,mixed,owned,siblingOnly,unknown,query,shaped,foreign,oldSigned,siblingSigned,nestedSigned})=>{
  const put=async(name,url,response=null)=>{const c=await caches.open(name);await c.put(url,response||await fetch(url,{cache:"reload"}));};
  const index=origin+primary+"index.html";
  await put(mixed,index);
  for(const url of [origin+primary,origin+primary+"guide.html",index])await put(owned,url);
  await put(siblingOnly,origin+sibling+"index.html");await put(siblingOnly,origin+sibling+"guide.html");
  await put(unknown,index);await put(unknown,origin+primary+"retired-legacy.html",new Response("unknown local path retained"));
  await put(query,index);await put(query,origin+primary+"guide.html?old=1");
  await put(shaped,index);await put(shaped,origin+primary+"scenarios/media/qa-unsigned.svg",new Response("unknown optional-shaped path retained"));
  await put(foreign,index);await put(foreign,"https://outside.invalid/synthetic-no-request",new Response("foreign synthetic key retained"));
  await put(oldSigned,index);await put(siblingSigned,origin+sibling+"index.html");await put(nestedSigned,origin+primary+"nested/index.html",new Response("nested signed sibling sentinel"));
  localStorage.setItem("qa-legacy-mixed-sentinel","unchanged");
 },{origin,primary,sibling,mixed,owned,siblingOnly,unknown,query,shaped,foreign,oldSigned,siblingSigned,nestedSigned});
 const snapshot=name=>h.evaluate(async k=>{
  if(!await caches.has(k))return null;const cache=await caches.open(k),keys=await cache.keys();
  return Promise.all(keys.sort((a,b)=>a.url.localeCompare(b.url)).map(async q=>{const r=await cache.match(q);return [q.url,q.method,r.status,r.url,btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))]}));
 },name);
 const keep=[mixed,siblingOnly,unknown,query,shaped,foreign,siblingSigned,nestedSigned],before=new Map();
 for(const k of keep){const snap=await snapshot(k);assert.ok(snap?.length,k);before.set(k,snap);}
 assert.equal(before.get(mixed).length,3);assert.equal((await snapshot(owned)).length,3);assert.equal((await snapshot(oldSigned)).length,1);
 const siblingGuide=()=>s.evaluate(async u=>{try{const r=await fetch(u);return r.ok&&(await r.text()).includes("Sibling offline guide")}catch{return false}},origin+sibling+"guide.html");
 await c.setOffline(true);assert.equal(await siblingGuide(),true);await c.setOffline(false);
 await p.goto(origin+primary+"feedback.html");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated"&&PP_PWA_UPDATE?.snapshot()?.phase==="unchanged",null,{timeout:90000});
 assert.equal(await p.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);
 assert.equal(await snapshot(owned),null,"clearly owned canonical legacy namespace removed");assert.equal(await snapshot(oldSigned),null,"old exact signed primary namespace cleanup unchanged");
 for(const k of keep)assert.deepEqual(await snapshot(k),before.get(k),k+" retained exactly");
 assert.equal(await h.evaluate(()=>localStorage.getItem("qa-legacy-mixed-sentinel")),"unchanged");
 assert.equal(await s.evaluate(()=>navigator.serviceWorker.controller?.state),"activated");
 await c.setOffline(true);assert.equal(await siblingGuide(),true);
 const cold=await c.newPage();cold.on("pageerror",e=>errors.push(e.message));assert.equal((await cold.goto(origin+primary+"feedback.html")).fromServiceWorker(),true);
 assert.equal(await cold.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);assert.equal(await cold.locator("#fb-survey-form").count(),1);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log("PASS actual mixed legacy shared cache, still-active sibling offline guide, unknown retired/optional-shaped/query/foreign and signed nested+sibling stores preserved exact; clearly owned legacy and old primary signed caches removed; current signed primary cold offline trust/feedback works; no external requests/errors");
 await c.close();
 }finally{await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
