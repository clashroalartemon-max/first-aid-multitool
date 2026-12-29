"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path"),{createHash}=require("node:crypto");
const {chromium}=require("playwright");
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const rec=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));
const scopes=["/primary/","/sibling/"];
const pic="zh/scenarios/media/k06-e2-o2.svg";
for(const r of rec){assert.ok(r.payload.images[pic]);assert.ok(!r.payload.files[pic])}
const prefix=i=>fs.readFileSync(path.join(roots[i],"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
const store=(i,scope)=>prefix(i)+"-first-aid-"+scope+"-"+rec[i].key.slice(-25);
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let current=[0,0],fault=false,arrivals=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(url.pathname==="/uncontrolled.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>QA cache control</title>");
 const which=scopes.findIndex(s=>url.pathname.startsWith(s));if(which<0)return res.writeHead(404).end();
 const rel=url.pathname.slice(scopes[which].length)||"index.html",i=current[which],p=rec[i].payload;
 if(rel!=="release.json"&&!Object.hasOwn(p.files,rel)&&!Object.hasOwn(p.images,rel)&&!Object.hasOwn(p.speech||{},rel))return res.writeHead(404).end();
 let bytes=fs.readFileSync(path.join(roots[i],rel));
 if(rel===pic){arrivals++;if(fault&&which===0)bytes=Buffer.concat([bytes,Buffer.from("\n<!-- synthetic incorrect optional image -->")]);}
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"});res.end(bytes);
});
const digest=b=>createHash("sha256").update(b).digest("base64");
const phase=(p,value)=>p.waitForFunction(v=>window.PP_PWA_UPDATE?.snapshot().phase===v,value,{timeout:90000});
const version=p=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
const bytes=(p,url)=>p.evaluate(async u=>{try{const r=await fetch(u,{cache:"no-store"});return{ok:r.ok,bytes:Array.from(new Uint8Array(await r.arrayBuffer()))}}catch{return{ok:false}}},url);
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const host="http://127.0.0.1:"+server.address().port,A=host+scopes[0],B=host+scopes[1];
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const c=await b.newContext({serviceWorkers:"allow",reducedMotion:"reduce",viewport:{width:320,height:800}});
  const a=await c.newPage(),s=await c.newPage(),q=await c.newPage();
  const JS=[],external=[];for(const p of [a,s,q])p.on("pageerror",e=>JS.push(e.message));
  c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(host+"/"))external.push(r.url())});
  await q.goto(host+"/uncontrolled.html");assert.equal(await q.evaluate(()=>!!navigator.serviceWorker.controller),false);
  for(const [p,base] of [[a,A],[s,B]]){
   await p.goto(base+"index.html");await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});await phase(p,"unchanged");assert.equal(await version(p),rec[0].payload.version);
  }
  const ka=store(0,scopes[0]),kb=store(0,scopes[1]),kn=store(1,scopes[0]);
  const first=await a.evaluate(async ([key,url])=>!!(await (await caches.open(key)).match(url)),[ka,A+pic]);assert.equal(first,false,"optional asset excluded from initial precache");
  await c.setOffline(true);assert.equal((await bytes(a,A+pic)).ok,false);
  await c.setOffline(false);fault=true;
  const before=arrivals;assert.equal((await bytes(a,A+pic)).ok,false);assert.ok(arrivals>before,"new invalid bytes were fetched");
  assert.equal(await a.evaluate(async ([key,url])=>!!(await (await caches.open(key)).match(url)),[ka,A+pic]),false);
  fault=false;const good=await bytes(a,A+pic+"?sample=ephemeral");assert.equal(good.ok,true);assert.equal(digest(Buffer.from(good.bytes)),rec[0].payload.images[pic]);
  assert.equal(await a.evaluate(async ([key,url])=>!!(await (await caches.open(key)).match(url+"?sample=ephemeral")),[ka,A+pic]),false,"no query-string cache keys");
  await c.setOffline(true);assert.equal(digest(Buffer.from((await bytes(a,A+pic)).bytes)),rec[0].payload.images[pic]);
  await c.setOffline(false);fault=true;
  // This page is deliberately uncontrolled, so its bad same-origin fetch
  // reaches the synthetic HTTP server; seed exactly that response and URL.
  assert.equal(await q.evaluate(async ([key,url])=>{const r=await fetch(url,{cache:"no-store"});await(await caches.open(key)).put(url,r);return r.url},[ka,A+pic]),A+pic);
  await c.setOffline(true);assert.equal((await bytes(a,A+pic)).ok,false,"a cached response at the proper URL still fails independent SHA");
  await c.setOffline(false);assert.equal((await bytes(a,A+pic)).ok,false,"bad network replacement never unlocks corrupted cache");
  fault=false;assert.equal(digest(Buffer.from((await bytes(a,A+pic)).bytes)),rec[0].payload.images[pic]);
  await c.setOffline(true);assert.equal(digest(Buffer.from((await bytes(a,A+pic)).bytes)),rec[0].payload.images[pic]);
  console.log("PASS missing optional image offline, malformed signed image online, exact URL poisoned cache offline/online rejected, repair verified SHA, no query-string keys");
  await c.setOffline(false);
  // Two legacy cache names with distinct owned index entries.
  await q.evaluate(async ([a,b])=>{for(const [k,u] of [["pp-v10.0",a],["pp-v11.0",b]])await(await caches.open(k)).put(u,new Response("<!doctype html><title>legacy fixture</title>"));},[A+"index.html",B+"index.html"]);
  current[0]=1;await a.locator("#site-update-panel").getByRole("button",{name:"Проверить обновление"}).click();await phase(a,"available");
  assert.equal(await version(a),"rejected");assert.equal(await version(s),rec[0].payload.version);assert.notEqual(await s.evaluate(()=>PP_PWA_UPDATE.snapshot().phase),"available");
  // controllerchange can fire during activation; wait for the active worker
  // and its event.waitUntil cache cleanup before inspecting cache keys.
  await a.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==="activated");
  const expectedCaches=[kb,kn,"pp-v11.0"].sort();
  const cleanupDeadline=Date.now()+30000;
  while(Date.now()<cleanupDeadline){
    const currentCaches=(await q.evaluate(()=>caches.keys())).sort();
    if(JSON.stringify(currentCaches)===JSON.stringify(expectedCaches))break;
    // CacheStorage visibility may lag in a different already-open renderer.
    await new Promise(r=>setTimeout(r,100));
  }
  assert.deepEqual((await q.evaluate(()=>caches.keys())).sort(),expectedCaches);
  const nav=a.waitForNavigation();a.once("dialog",d=>d.accept());await a.locator("#site-update-panel").getByRole("button",{name:"Обновить страницу"}).click();await nav;
  assert.equal(await version(a),rec[1].payload.version);
  await c.setOffline(true);
  for(const [p,base,expected] of [[a,A,rec[1].payload.version],[s,B,rec[0].payload.version]]){
   const r=await p.goto(base+"search.html?q="+encodeURIComponent("турникет"));assert.ok(r?.ok()&&r.fromServiceWorker());assert.equal(await version(p),expected);
   await p.locator('.study-links a[href="scenarios.html?case=k06"]').click();await p.locator("[data-choice]").first().waitFor();assert.equal(await version(p),expected);
  }
  assert.deepEqual(JS,[]);assert.deepEqual(external,[]);
  console.log("PASS same-origin independent service worker scopes, upgrade primary only, sibling signed + legacy caches preserved, both scopes' deep links remain functional offline");
 } finally {if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
