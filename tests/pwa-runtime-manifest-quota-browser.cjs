"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),scope="/first-aid-multitool/",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};const cacheKey=fs.readFileSync(path.join(root,"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1]+"-first-aid-"+scope+"-"+rec.key.slice(-25),sibling=cacheKey.replace(scope,"/unrelated/");
let manifestGets=0,fault=null;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/harness.html")return res.writeHead(200,{"Content-Type":"text/html","Cache-Control":"no-store"}).end("<!doctype html><title>uncontrolled</title>");
 if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 let raw=fs.readFileSync(path.join(root,rel)),status=200;const headers={"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"};
 if(rel==="release.json"){manifestGets++;if(fault==="status")status=201;if(fault==="partial")headers["Content-Range"]="bytes 0-"+(raw.length-1)+"/"+raw.length;if(fault==="signature"){const bad=JSON.parse(raw),sig=Buffer.from(bad.signature,"base64");sig[0]^=1;bad.signature=sig.toString("base64");raw=Buffer.from(JSON.stringify(bad));}}
 res.writeHead(status,headers).end(raw);
});
(async()=>{let b,cdp,origin;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));origin="http://127.0.0.1:"+server.address().port;const base=origin+scope;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext(),h=await c.newPage(),p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await h.goto(origin+"/harness.html");assert.equal(await h.evaluate(()=>!!navigator.serviceWorker.controller),false);
 await p.goto(base+"feedback.html");await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated"&&PP_PWA_UPDATE?.snapshot()?.phase==="unchanged",null,{timeout:90000});
 const inspect=page=>page.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
 const authorize=page=>page.evaluate(async()=>{try{await PP_TRUST.authorize();return true}catch{return false}});
 const detail=rel=>h.evaluate(async ([k,u])=>{const r=await (await caches.open(k)).match(u);return r?{status:r.status,url:r.url,partial:r.headers.has("content-range"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}:null},[cacheKey,base+rel]);
 const fetchDetails=(page,rel)=>page.evaluate(async u=>{try{const r=await fetch(u,{cache:"no-store"});return {status:r.status,url:r.url,partial:r.headers.has("content-range"),hash:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await r.arrayBuffer()))))}}catch{return false}},base+rel);
 const signedManifest={status:200,url:base+"release.json",partial:false,hash:createHash("sha256").update(fs.readFileSync(path.join(root,"release.json"))).digest("base64")};
 const signedGuide={status:200,url:base+"guide.html",partial:false,hash:rec.payload.files["guide.html"]};
 assert.equal(await inspect(p),rec.payload.version);assert.deepEqual(await detail("release.json"),signedManifest);assert.deepEqual(await detail("guide.html"),signedGuide);
 const oldController=await p.evaluate(()=>navigator.serviceWorker.controller.scriptURL);
 await h.evaluate(async ([k,u])=>{localStorage.setItem("qa-manifest-quota","unchanged");await(await caches.open(k)).put(u,new Response("sibling untouched"));},[sibling,origin+"/unrelated/sentinel"]);
 await h.evaluate(async ([k,u])=>(await caches.open(k)).delete(u),[cacheKey,base+"release.json"]);assert.equal(await detail("release.json"),null);await new Promise(r=>setTimeout(r,300));
 cdp=await c.newCDPSession(h);const usage=await cdp.send("Storage.getUsageAndQuota",{origin}),quotaSize=Math.ceil(usage.usage)+1024;
 await cdp.send("Storage.overrideQuotaForOrigin",{origin,quotaSize});assert.equal((await cdp.send("Storage.getUsageAndQuota",{origin})).quota,quotaSize);
 const put=await h.evaluate(async ([k,u])=>{try{const r=await fetch(u,{cache:"reload"});await(await caches.open(k)).put(u,r);return "stored"}catch(e){return e.name}},[cacheKey,base+"release.json"]);
 assert.equal(put,"QuotaExceededError");assert.equal(await detail("release.json"),null);
 const n=manifestGets;
 assert.equal(await inspect(p),rec.payload.version);assert.deepEqual(await fetchDetails(p,"release.json"),signedManifest);assert.deepEqual(await fetchDetails(p,"guide.html"),signedGuide);
 assert.equal(manifestGets-n,2,"each release request obtains a fresh verified response; signed core uses the in-memory file map");
 assert.equal(await detail("release.json"),null);assert.deepEqual(await detail("guide.html"),signedGuide);
 console.log("PASS actual QuotaExceededError prevents persistent manifest write, online exact signed response and intact core remain usable; no false persisted record");
 await c.setOffline(true);assert.equal(await inspect(p),"rejected");assert.equal(await authorize(p),false);assert.equal(await detail("release.json"),null);await c.setOffline(false);
 console.log("PASS missing persistent manifest remains unavailable offline, no ephemeral response or authorization reused");
 for(const bad of ["status","partial","signature"]){
  fault=bad;const count=manifestGets;assert.equal(await inspect(p),"rejected");assert.equal(await authorize(p),false);assert.equal(await fetchDetails(p,"guide.html"),false);
  assert.ok(manifestGets-count>=3,"actual invalid origin requests reached worker");assert.equal(await detail("release.json"),null);assert.deepEqual(await detail("guide.html"),signedGuide);
 }
 fault=null;assert.equal(await inspect(p),rec.payload.version);assert.deepEqual(await fetchDetails(p,"guide.html"),signedGuide);assert.equal(await detail("release.json"),null);
 console.log("PASS quota cannot make 201/partial/signature-tampered manifest succeed, old intact core retained and healthy verified online retry works");
 await cdp.send("Storage.overrideQuotaForOrigin",{origin});assert.equal(await inspect(p),rec.payload.version);assert.deepEqual(await detail("release.json"),signedManifest);assert.deepEqual(await detail("guide.html"),signedGuide);
 assert.equal(await p.evaluate(()=>navigator.serviceWorker.controller.scriptURL),oldController);assert.equal(await h.evaluate(()=>localStorage.getItem("qa-manifest-quota")),"unchanged");
 assert.equal(await h.evaluate(async ([k,u])=>await(await(await caches.open(k)).match(u)).text(),[sibling,origin+"/unrelated/sentinel"]),"sibling untouched");
 await c.setOffline(true);const cold=await c.newPage();assert.equal((await cold.goto(base+"feedback.html")).fromServiceWorker(),true);assert.equal(await inspect(cold),rec.payload.version);assert.equal(await authorize(cold),true);assert.deepEqual(await fetchDetails(cold,"guide.html"),signedGuide);assert.deepEqual(errors,[]);
 console.log("PASS quota released, exact persistent manifest repaired/read back, cold offline signature/authorization/core verify, controller and sibling/local state unchanged");
 await c.close();
 }finally{if(cdp&&origin)try{await cdp.send("Storage.overrideQuotaForOrigin",{origin})}catch{}try{await cdp?.detach()}catch{}await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
