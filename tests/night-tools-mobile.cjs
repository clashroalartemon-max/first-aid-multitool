"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)))});
const fail=[],observations=[];
async function target(p,sel,context,center=true){
 const l=p.locator(sel).first();await l.waitFor();
 const data=await l.evaluate(async (el,center)=>{
  const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if(center){
   // A manual scroll target must fit in the visible area, not merely
   // the full viewport beneath the fixed navigation. Font resizing and
   // anchor adjustment can change the rect after scrollIntoView in Chromium.
   // Normalize only this deliberate center helper, never native Tab focus.
   await document.fonts.ready;await frames();
   el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
   for(let i=0;i<4;i++){
    await frames();const r=el.getBoundingClientRect();
    const header=document.querySelector(".topbar")?.getBoundingClientRect();
    const nav=document.querySelector(".tabbar")?.getBoundingClientRect();
    const top=header&&header.height>0?Math.max(0,header.bottom):0;
    const bottom=nav&&nav.height>0?Math.min(innerHeight,nav.top):innerHeight;
    if(r.top>=top&&r.bottom<=bottom){await frames();const settled=el.getBoundingClientRect();if(settled.top>=top&&settled.bottom<=bottom)break;}
    const fresh=el.getBoundingClientRect();
    if(fresh.height<=bottom-top)window.scrollBy({top:(fresh.top+fresh.bottom-top-bottom)/2,behavior:"instant"});
   }
  }else await frames();
  const r=el.getBoundingClientRect();let pts=[];for(const fx of [.1,.5,.9])for(const fy of [.15,.5,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,n=document.elementFromPoint(x,y);if(!n||!el.contains(n))pts.push(n?.id||n?.className||n?.tagName||"out")};return {w:r.width,h:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,pts,overflow:document.documentElement.scrollWidth-innerWidth,nav:document.querySelector(".tabbar")?.getBoundingClientRect().top,viewport:innerHeight}
 },center);
 observations.push({context,sel,...data});if(data.w<43.9||data.h<43.9||data.pts.length||data.overflow>1)fail.push({context,sel,...data});
 return l;
}
(async()=>{let b;try{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});
const errors=[],external=[];
for(const width of [320,360,390])for(const locale of ["ru","en","zh"]){const c=await b.newContext({viewport:{width,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:"block",reducedMotion:"reduce"});await c.addInitScript(locale=>localStorage.setItem("pp-lang",locale),locale);c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"tools.html");await p.locator("#met-start").waitFor();
for(const scale of [100,200]){const key=width+"/"+locale+"/"+scale;await p.evaluate(scale=>document.documentElement.style.fontSize=scale+"%",scale);await p.evaluate(()=>document.fonts.ready);
await (await target(p,"#met-start",key+"/initial")).tap();await p.waitForFunction(()=>Number(document.querySelector("#met-count").textContent)>=1);
await target(p,"#met-btn",key+"/active");await target(p,"#met-start",key+"/active");await (await target(p,"#met-reset",key+"/active")).tap();assert.equal(await p.locator("#met-count").innerText(),"0");assert.equal(await p.locator("#met-btn").getAttribute("aria-pressed"),"false");
await (await target(p,"#tq-start",key+"/initial")).tap();await p.waitForFunction(()=>document.querySelector("#tq-panel").classList.contains("is-running"));await target(p,"#tq-start",key+"/active");await (await target(p,"#tq-reset",key+"/active")).tap();assert.equal(await p.locator("#tq-clock").innerText(),"00:00");
await p.locator("#met-start").focus();await p.keyboard.press("Enter");await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement.id),"met-reset");await target(p,"#met-reset",key+"/native-tab",false);await p.keyboard.press("Enter");assert.equal(await p.locator("#met-count").innerText(),"0");
await p.locator("#tq-start").focus();await p.keyboard.press("Enter");await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement.id),"tq-reset");await target(p,"#tq-reset",key+"/native-tab",false);await p.keyboard.press("Enter");assert.equal(await p.locator("#tq-clock").innerText(),"00:00");
}
await p.evaluate(()=>document.documentElement.style.fontSize="100%");
await p.locator("#tq-start").tap();await p.keyboard.press("Control+k");await p.locator(".cmdk-panel").waitFor();const activeWhileModal=await p.evaluate(()=>document.querySelector("#tq-panel").classList.contains("is-running"));assert.equal(activeWhileModal,true);await p.keyboard.press("Escape");await p.locator(".cmdk-panel").waitFor({state:"hidden"});assert.equal(await p.locator("#tq-panel").evaluate(el=>el.classList.contains("is-running")),true);await p.locator("#tq-reset").tap();
await p.goto(base+"scenarios.html?case=k06");await p.locator("#scn-choices [data-choice]").first().waitFor();const first=await target(p,"#scn-choices [data-choice]",width+"/"+locale+"/scenario");await first.tap();const next=p.locator("#scn-next"),correction=p.locator("[data-correct-step]").first();await Promise.race([next.waitFor(),correction.waitFor()]);if(await correction.isVisible())await target(p,"[data-correct-step]",width+"/"+locale+"/correction");if(await next.isVisible())await target(p,"#scn-next",width+"/"+locale+"/next");await c.close();}
// Browser-emulated inset only, not a physical-device claim. Force the
// preceding button close to the fixed navigation; native Tab must reveal the
// complete Reset target, not merely the center.
for(const [width,height] of [[320,480],[360,640],[390,844]]){
 const c=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",serviceWorkers:"block"});
 const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"tools.html");const cdp=await c.newCDPSession(p);
 try{await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:20,left:0,bottom:34,right:0}})}catch(e){if(!/wasn't found|not found|not supported/i.test(e.message))throw e;console.log("SKIP safe area CDP unsupported",width,e.message);await c.close();continue}
 const nav=await p.evaluate(()=>({padding:parseFloat(getComputedStyle(document.querySelector(".tabbar")).paddingBottom),top:document.querySelector(".tabbar").getBoundingClientRect().top}));assert.ok(nav.padding>=34);
 for(const [start,reset] of [["#met-start","#met-reset"],["#tq-start","#tq-reset"]]){
  await p.locator(start).tap();await p.locator(start).evaluate(el=>{const r=el.getBoundingClientRect();window.scrollBy({top:r.top-(innerHeight-150),behavior:"instant"});el.focus({preventScroll:true})});
  await p.keyboard.press("Tab");assert.equal(await p.evaluate(()=>document.activeElement.id),reset.slice(1));
  await target(p,reset,width+"/"+height+"/safe-area-native-tab",false);
  const bounds=await p.locator(reset).evaluate(el=>({bottom:el.getBoundingClientRect().bottom,nav:document.querySelector(".tabbar").getBoundingClientRect().top}));
  if(bounds.bottom>bounds.nav+1)fail.push({context:"safe-area-native-tab",width,height,reset,...bounds});
  await p.keyboard.press("Enter");
 }
 await c.close();
}
console.log(JSON.stringify({version:m.version,measurements:observations.length,fail,errors,external},null,2));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(fail,[]);
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
