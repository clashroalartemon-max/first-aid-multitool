"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path"),{createHash}=require("node:crypto"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),scope="/first-aid-multitool/",pic="zh/scenarios/media/k06-e2-o2.svg",manifest="release.json";
assert.ok(rec.payload.images[pic]&&!rec.payload.files[pic]);const prefix=fs.readFileSync(path.join(root,"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1],cacheKey=prefix+"-first-aid-"+scope+"-"+rec.key.slice(-25),siblingKey=prefix+"-first-aid-/sibling/-"+rec.key.slice(-25);
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};let fault=null,traffic=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/harness.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>uncontrolled</title>");
 if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html";if(rel!==manifest&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 let raw=fs.readFileSync(path.join(root,rel)),status=200;const headers={"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"};
 if(fault?.rel===rel){
  if(fault.mode==="wrong-status")status=201;
  if(fault.mode==="partial-header")headers["Content-Range"]="bytes 0-"+(raw.length-1)+"/"+raw.length;
  if(fault.mode==="wrong-body")raw=Buffer.concat([raw,Buffer.from("\n<!-- SYNTHETIC tamper -->")]);
  if(fault.mode==="signature"){const bad=JSON.parse(raw),sig=Buffer.from(bad.signature,"base64");sig[0]^=1;bad.signature=sig.toString("base64");raw=Buffer.from(JSON.stringify(bad));}
 }
 traffic.push({rel,status,mode:fault?.mode||"normal"});res.writeHead(status,headers).end(raw);
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,base=origin+scope;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext(),p=await c.newPage(),h=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await h.goto(origin+"/harness.html");assert.equal(await h.evaluate(()=>!!navigator.serviceWorker.controller),false);
 await p.goto(base+"index.html");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});await p.waitForFunction(()=>window.PP_PWA_UPDATE?.snapshot()?.phase==="unchanged");
 await h.evaluate(async ([k,url])=>{localStorage.setItem("qa-runtime-synthetic","unchanged");await(await caches.open(k)).put(url,new Response("sibling untouched"));},[siblingKey,origin+"/sibling/synthetic"]);
 const fetchDetails=rel=>p.evaluate(async r=>{try{const x=await fetch(r,{cache:"no-store"});return {status:x.status,partial:x.headers.has("content-range"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await x.arrayBuffer()))))}}catch{return false}},base+rel);
 const cacheDetails=rel=>h.evaluate(async ([k,u])=>{const x=await (await caches.open(k)).match(u);return x?{status:x.status,partial:x.headers.has("content-range"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await x.arrayBuffer()))))}:null},[cacheKey,base+rel]);
 const drop=rel=>h.evaluate(async ([k,u])=>(await caches.open(k)).delete(u),[cacheKey,base+rel]);
 const seed=rel=>h.evaluate(async ([k,u])=>{const r=await fetch(u,{cache:"reload"});await(await caches.open(k)).put(u,r);return {status:r.status,url:r.url}},[cacheKey,base+rel]);
 const inspect=()=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
 const controller=await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),signedPic={status:200,partial:false,hash:rec.payload.images[pic]},signedManifest={status:200,partial:false,hash:createHash("sha256").update(fs.readFileSync(path.join(root,manifest))).digest("base64")};
 assert.equal(await cacheDetails(pic),null);
 for(const mode of ["wrong-status","partial-header","wrong-body"]){
  const n=traffic.length;fault={rel:pic,mode};assert.equal(await fetchDetails(pic),false);assert.equal(await cacheDetails(pic),null);assert.ok(traffic.slice(n).some(t=>t.rel===pic&&t.mode===mode));
 }
 fault=null;assert.deepEqual(await fetchDetails(pic),signedPic);assert.deepEqual(await cacheDetails(pic),signedPic);
 await c.setOffline(true);assert.deepEqual(await fetchDetails(pic),signedPic);await c.setOffline(false);
 for(const mode of ["wrong-status","partial-header","wrong-body"]){
  fault={rel:pic,mode};assert.equal((await seed(pic)).url,base+pic);const invalid=await cacheDetails(pic);assert.notDeepEqual(invalid,signedPic);
  await c.setOffline(true);assert.equal(await fetchDetails(pic),false);await c.setOffline(false);
  assert.equal(await fetchDetails(pic),false);assert.deepEqual(await cacheDetails(pic),invalid,"failed replacement must not overwrite old bytes");
  fault=null;assert.deepEqual(await fetchDetails(pic),signedPic);assert.deepEqual(await cacheDetails(pic),signedPic);
 }
 console.log("PASS runtime optional 201/partial header/bad bytes rejected fresh or cached; healthy 200 repairs exact data, signed cached 200 offline");
 for(const mode of ["wrong-status","partial-header","signature"]){
  await drop(manifest);fault={rel:manifest,mode};assert.equal(await inspect(),"rejected");assert.equal(await cacheDetails(manifest),null);
  const seeded=await seed(manifest);assert.equal(seeded.url,base+manifest);const invalid=await cacheDetails(manifest);assert.notDeepEqual(invalid,signedManifest);
  await c.setOffline(true);assert.equal(await inspect(),"rejected");await c.setOffline(false);assert.equal(await inspect(),"rejected");assert.deepEqual(await cacheDetails(manifest),invalid);
  fault=null;assert.equal(await inspect(),rec.payload.version);assert.deepEqual(await cacheDetails(manifest),signedManifest);
 }
 assert.equal(await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),controller);
 assert.equal(await h.evaluate(()=>localStorage.getItem("qa-runtime-synthetic")),"unchanged");
 assert.equal(await h.evaluate(async ([k,url])=>await(await(await caches.open(k)).match(url)).text(),[siblingKey,origin+"/sibling/synthetic"]),"sibling untouched");
 await c.setOffline(true);assert.equal(await inspect(),rec.payload.version);assert.deepEqual(await fetchDetails(pic),signedPic);assert.deepEqual(errors,[]);
 console.log("PASS runtime manifest 201/partial header/invalid signature rejected fresh, cached, offline; canonical healthy manifest repairs and verifies; old controller, sibling/local synthetic bytes retained");
 await c.close();
 }finally{await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
