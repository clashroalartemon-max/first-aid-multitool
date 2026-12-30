"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),scope="/first-aid-multitool/",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"},aliases=Object.keys(rec.payload.files).filter(p=>p.endsWith("/index.html")).map(p=>p.slice(0,-"index.html".length));
assert.ok(aliases.includes("lab/")&&aliases.includes("lab/bank/")&&aliases.length>2);
const cacheKey=fs.readFileSync(path.join(root,"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1]+"-first-aid-"+scope+"-"+rec.key.slice(-25);
let network=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 let rel=u.pathname.slice(scope.length);if(!rel||rel.endsWith("/"))rel+="index.html";network.push({path:u.pathname,rel});
 if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(fs.readFileSync(path.join(root,rel)));
});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const port=server.address().port,origin="http://127.0.0.1:"+port,base=origin+scope;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext({viewport:{width:360,height:800}}),p=await c.newPage(),errors=[],outside=[];
 c.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)outside.push(r.url())});
 p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"feedback.html");
 await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated"&&PP_PWA_UPDATE?.snapshot()?.phase==="unchanged",null,{timeout:90000});assert.equal(await p.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);
 const keys=()=>p.evaluate(async name=>(await(await caches.open(name)).keys()).map(q=>q.url).sort(),cacheKey),before=await keys();assert.equal(before.length,Object.keys(rec.payload.files).length+1);
 for(const a of aliases){assert.ok(before.includes(base+a+"index.html"));assert.ok(!before.includes(base+a));}
 const q=await c.newPage();q.on("pageerror",e=>errors.push(e.message));const online=await q.goto(base+"lab/");assert.equal(online.status(),200);assert.equal(online.fromServiceWorker(),true);assert.equal(new URL(q.url()).pathname,scope+"lab/");
 // Stop the actual origin, not merely page-emulated connectivity (native
 // worker script refresh can outlive page offline emulation).
 await new Promise(r=>{server.close(r);server.closeAllConnections?.();});
 const networkBefore=network.length;await c.setOffline(true);
 const results=await p.evaluate(async ({base,aliases})=>{
  const out=[];for(const alias of aliases){const r=await fetch(base+alias,{cache:"no-store"});out.push({alias,status:r.status,hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))});}return out;
 },{base,aliases});
 for(const row of results){assert.equal(row.status,200);assert.equal(row.hash,rec.payload.files[row.alias+"index.html"],row.alias);}
 for(const alias of ["lab/","lab/bank/"]){
  const suffix="?qa=directory#anchor",css=[];const observe=r=>{if(r.url().endsWith(".css")||/\.css\?/.test(r.url()))css.push({url:r.url(),status:r.status(),sw:r.fromServiceWorker()});};q.on("response",observe);
  const r=await q.goto(base+alias+suffix);q.off("response",observe);assert.equal(r.status(),200);assert.equal(r.fromServiceWorker(),true);
  assert.equal(createHash("sha256").update(await r.body()).digest("base64"),rec.payload.files[alias+"index.html"]);
  const location=new URL(q.url());assert.equal(location.pathname,scope+alias);assert.equal(location.search,"?qa=directory");assert.equal(location.hash,"#anchor");
  const relative=await q.locator("link[rel=stylesheet]").first().evaluate(el=>({raw:el.getAttribute("href"),resolved:el.href}));assert.equal(relative.resolved,new URL(relative.raw,base+alias+suffix).href);assert.ok(css.some(x=>x.sw&&x.status===200),"relative stylesheet served by signed offline cache");
  const canonical=await q.goto(base+alias+"index.html");assert.equal(canonical.status(),200);assert.equal(canonical.fromServiceWorker(),true);
 }
 assert.equal(network.length,networkBefore,"known signed aliases require no origin request offline");
 const unknown=base+"qa-directory-not-signed/";const absent=await p.evaluate(async u=>{try{return (await fetch(u,{cache:"no-store"})).ok}catch{return false}},unknown);assert.equal(absent,false);
 let failed=false;try{await q.goto(unknown)}catch(e){failed=/ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(e.message);}assert.equal(failed,true);
 assert.deepEqual(await keys(),before,"no alias/query/unknown entries added to canonical signed cache");
 await new Promise(r=>server.listen(port,"127.0.0.1",r));await c.setOffline(false);const missing=await q.goto(unknown);assert.equal(missing.status(),404);assert.equal(missing.fromServiceWorker(),false);
 await c.setOffline(true);assert.equal(await p.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),rec.payload.version);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log("PASS all",aliases.length,"exact signed nested directory aliases offline return matching canonical body SHA; native lab/bank alias navigation with query/hash preserves location and relative CSS; canonical indexes/root trust unchanged, cache keys unchanged, unknown offline rejects/online404 network, no errors/external");
 await c.close();
 }finally{await b?.close();if(server.listening)await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
