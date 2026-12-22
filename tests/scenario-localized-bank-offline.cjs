"use strict";
const a=require("node:assert/strict"), fs=require("node:fs"), os=require("node:os"), path=require("node:path"),
  http=require("node:http"), {createHash}=require("node:crypto"), {chromium}=require("playwright");
const root=path.resolve(process.argv[2]), expected=process.argv[3], wantFallback=process.argv[4]==="expect-fallback";
const raw=fs.readFileSync(path.join(root,"release.json")), release=JSON.parse(raw);
const digest=b=>createHash("sha256").update(b).digest("hex");
a.equal(digest(raw),expected);
const scope="/first-aid/", localeKey="en/scenarios/bank.json", rootKey="scenarios/bank.json";
const profile=fs.mkdtempSync(path.join(os.tmpdir(),"pp-locale-bank-"));
const types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json; charset=utf-8",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const origin=http.createServer((q,s)=>{
 const url=new URL(q.url,"http://127.0.0.1"), file=url.pathname.slice(scope.length)||"index.html";
 if(!url.pathname.startsWith(scope)||(file!=="release.json"&&!Object.hasOwn(release.payload.files,file)&&!Object.hasOwn(release.payload.images,file)))return s.writeHead(404).end();
 const body=fs.readFileSync(path.join(root,file));
 s.writeHead(200,{"Content-Type":types[file.split(".").at(-1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close","Content-Length":body.length});
 s.end(body);
});
const close=()=>new Promise(r=>origin.close(r));
let ctx;
const launch=offline=>chromium.launchPersistentContext(profile,{offline,headless:true,
 executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
(async()=>{
 await new Promise(r=>origin.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+origin.address().port+scope;
 ctx=await launch(false);
 let page=await ctx.newPage();
 await page.goto(base+"index.html");
 let state;
 const deadline=Date.now()+90000;
 while(!state&&Date.now()<deadline){
   state=await page.evaluate(async ([base,loc,root])=>{
     const ctrl=navigator.serviceWorker.controller,keys=await caches.keys();
     if(!ctrl||ctrl.state!=="activated"||keys.length!==1)return null;
     const c=await caches.open(keys[0]);
     const manifest=await c.match(base+"release.json");
     if(!manifest||!await c.match(base+loc)||!await c.match(base+root))return null;
     localStorage.setItem("pp-lang","en");
     const data=await manifest.arrayBuffer();
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
     const deleted=await c.delete(base+loc);
     return {hash,deleted,en:!!await c.match(base+loc),ru:!!await c.match(base+root)};
   },[base,localeKey,rootKey]);
   if(!state)await new Promise(r=>setTimeout(r,150));
 }
 a.deepEqual(state,{hash:expected,deleted:true,en:false,ru:true});
 await ctx.close();ctx=null;
 await close();
 await a.rejects(fetch(base+"release.json"));
 ctx=await launch(true);
 await ctx.setOffline(true);
 page=await ctx.newPage();
 await page.addInitScript(()=>{
   const old=fetch;window.qaBanks=[];
   window.fetch=(asset,options)=>{
     const p=new URL(typeof asset==="string"?asset:asset.url,location.href).pathname;
     if(p.endsWith("/scenarios/bank.json"))window.qaBanks.push(p);
     return old.call(window,asset,options);
   };
 });
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 const response=await page.goto(base+"scenarios.html",{waitUntil:"domcontentloaded"});
 a.ok(response.ok()&&response.fromServiceWorker());
 const list=page.locator("#scn-list");
 await page.waitForFunction(()=>["ready","error"].includes(document.getElementById("scn-list").dataset.catalogState));
 a.equal(await page.locator("html").getAttribute("lang"),"en");
 a.equal(await page.evaluate(()=>localStorage.getItem("pp-lang")),"en");
 const paths=await page.evaluate(()=>window.qaBanks);
 const cards=list.locator("button[data-open]");
 if(wantFallback){
   a.equal(await list.getAttribute("data-catalog-state"),"ready");
   a.ok(await cards.count()>0);a.ok(paths.includes(scope+rootKey));
 }else{
   a.equal(await list.getAttribute("data-catalog-state"),"error");
   a.equal(await cards.count(),0);
   a.match(await list.getByRole("alert").innerText(),/Could not load scenarios/);
   await list.getByRole("button",{name:"Try loading again"}).waitFor();
   a.ok(paths.includes(scope+localeKey));
   a.ok(!paths.includes(scope+rootKey));
 }
 a.deepEqual(errors,[]);
 console.log(release.payload.version, "from SW, server stopped, EN entry removed only, cached RU available; requests:",JSON.stringify(paths),
   "state:",await list.getAttribute("data-catalog-state"),"cards:",await cards.count());
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{if(ctx)await ctx.close();if(origin.listening)await close();fs.rmSync(profile,{recursive:true,force:true});});
