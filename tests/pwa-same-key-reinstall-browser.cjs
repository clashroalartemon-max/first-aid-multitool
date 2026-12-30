"use strict";
// Native same-scope re-registration with the same signed worker key. The
// original controller must never lose its offline namespace on install failure.
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path"),crypto=require("node:crypto");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),record=JSON.parse(fs.readFileSync(path.join(root,"release.json")));
const scope="/first-aid-multitool/",prefix=fs.readFileSync(path.join(root,"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
const name=prefix+"-first-aid-"+scope+"-"+record.key.slice(-25),sibling=prefix+"-first-aid-/unrelated-scope/-"+record.key.slice(-25),image=Object.keys(record.payload.images)[0];
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let fault=null,altered=0,assetRequests=0;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");
 if(u.pathname==="/__qa_harness.html"||u.pathname===scope+"__qa_client.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>Isolated native worker test</title>");
 if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html",p=record.payload;
 if(rel!=="release.json"&&!Object.hasOwn(p.files,rel)&&!Object.hasOwn(p.images,rel)&&!Object.hasOwn(p.speech||{},rel))return res.writeHead(404).end();
 if(rel!=="sw.js"&&rel!=="release.json")assetRequests++;
 let raw=fs.readFileSync(path.join(root,rel));
 if(fault==="network-asset"&&rel==="css/main.css"){raw=Buffer.concat([raw,Buffer.from("\n/* synthetic changed bytes */")]);altered++;}
 if(fault==="manifest"&&rel==="release.json"){const r=JSON.parse(raw),sig=Buffer.from(r.signature,"base64");sig[0]^=1;r.signature=sig.toString("base64");raw=Buffer.from(JSON.stringify(r));altered++;}
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(raw);
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,base=origin+scope;
 b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});const c=await b.newContext(),h=await c.newPage(),p=await c.newPage();await h.goto(origin+"/__qa_harness.html");await p.goto(base+"__qa_client.html");
 const start=async suffix=>{const url=base+"sw.js"+suffix;await h.evaluate(async ([url,base])=>{window._qaW=null;const pick=r=>{for(const w of [r.installing,r.waiting,r.active])if(w?.scriptURL===url)window._qaW=w;};const old=await navigator.serviceWorker.getRegistration(base);if(old)old.addEventListener("updatefound",()=>pick(old));const r=await navigator.serviceWorker.register(url,{scope:base,updateViaCache:"none"});pick(r);r.addEventListener("updatefound",()=>pick(r));},[url,base]);await h.waitForFunction(()=>window._qaW&&["activated","redundant"].includes(window._qaW.state),null,{timeout:90000});return h.evaluate(()=>window._qaW.state);};
 assert.equal(await start(""),"activated");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});
 const controller=()=>p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL);
 // Fetch a signed on-demand image through the active worker, not a synthetic cache write.
 const imgHash=await p.evaluate(async url=>{const r=await fetch(url);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))));},base+image);assert.equal(imgHash,record.payload.images[image]);
 await h.evaluate(async ([sibling,origin])=>{await(await caches.open(sibling)).put(origin+"/synthetic-sentinel",new Response("unrelated"));localStorage.setItem("qa-signed-reinstall-sentinel","preserve");},[sibling,origin]);
 const snapshot=()=>h.evaluate(async n=>{const names=await caches.keys();if(!names.includes(n))return {names:names.sort(),assets:[]};const cache=await caches.open(n),keys=await cache.keys(),assets=[];for(let i=0;i<keys.length;i+=8){assets.push(...await Promise.all(keys.slice(i,i+8).map(async key=>{const r=await cache.match(key),sha=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))));return [key.url,key.method,r.url,r.status,r.type,sha];})));}return {names:names.sort(),assets:assets.sort((a,b)=>a[0].localeCompare(b[0]))};},name);
 const original=await snapshot(),expected=Object.keys(record.payload.files).length+2;assert.equal(original.assets.length,expected);console.log("initial complete signed cache including native optional",expected);
 const beforeController=await controller();fault="network-asset";const count0=assetRequests;const outcome=await start("?qa-reinstall=1");const post=await snapshot();console.log("same-key reinstall",outcome,"entries",post.assets.length,"network asset requests",assetRequests-count0,"altered",altered);
 if(process.env.QA_EXPECT_BASELINE==="1"){
   assert.equal(outcome,"redundant");assert.equal(await controller(),beforeController);assert.equal(post.assets.length,0);assert.ok(altered>0);await c.setOffline(true);const ok=await p.evaluate(url=>fetch(url).then(r=>r.ok,()=>false),base+"guide.html");assert.equal(ok,false);console.log("BASELINE: rejected same-key reinstall deleted active signed cache and broke offline");return;
 }
 assert.equal(outcome,"activated");await p.waitForFunction(url=>navigator.serviceWorker.controller?.scriptURL===url,base+"sw.js?qa-reinstall=1");assert.equal(assetRequests,count0);assert.equal(altered,0);assert.deepEqual(post,original);fault=null;
 // Every invalid collision is rejected without touching any existing bytes or keys.
 const snapshots=[];const mutate=async(kind)=>h.evaluate(async ([n,b,image,kind])=>{const cache=await caches.open(n);window._qaRestore=[];const save=async url=>window._qaRestore.push([url,await cache.match(url)]);const core=b+"guide.html",optional=b+image,query=core+"?qa-unlisted=1",alias=b+"about.html";if(kind==="missing-core"){await save(core);await cache.delete(core)}else if(kind==="query"){await save(query);await cache.put(query,await cache.match(core))}else if(kind==="alias"){await save(core);await cache.put(core,await cache.match(alias))}else if(kind==="corrupt-optional"){await save(optional);await cache.put(optional,new Response("synthetic altered optional",{status:200}))}},[name,base,image,kind]);
 const restore=()=>h.evaluate(async n=>{const cache=await caches.open(n);for(const [url,r] of window._qaRestore){if(r)await cache.put(url,r);else await cache.delete(url)}window._qaRestore=[]},name);
 for(const [i,kind] of ["missing-core","query","alias","corrupt-optional"].entries()){
   await mutate(kind);const damaged=await snapshot(),active=await controller(),count=assetRequests;assert.equal(await start("?qa-invalid="+i),"redundant");assert.equal(await controller(),active);assert.equal(assetRequests,count);assert.deepEqual(await snapshot(),damaged);await restore();assert.deepEqual(await snapshot(),original);snapshots.push(kind);console.log("rejected existing",kind,"without writes/deletes; original controller retained");
 }
 fault="manifest";const n=altered,active=await controller();assert.equal(await start("?qa-invalid-manifest"),"redundant");assert.ok(altered>n);assert.equal(await controller(),active);assert.deepEqual(await snapshot(),original);fault=null;
 assert.equal(await h.evaluate(()=>localStorage.getItem("qa-signed-reinstall-sentinel")),"preserve");assert.equal(await h.evaluate(async ([n,url])=>(await(await caches.open(n)).match(url)).text(),[sibling,origin+"/synthetic-sentinel"]),"unrelated");
 await c.setOffline(true);const guide=await p.evaluate(async url=>{const r=await fetch(url);return {ok:r.ok,sha:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}},base+"guide.html");assert.equal(guide.ok,true);assert.equal(guide.sha,record.payload.files["guide.html"]);assert.equal(await p.evaluate(async url=>{const r=await fetch(url);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))},base+image),record.payload.images[image]);console.log("PASS native same-key valid reuse, malformed/corrupt collision rejection, unrelated cache+local data preserved, exact offline core and optional");
 await c.close();
 }finally{await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
