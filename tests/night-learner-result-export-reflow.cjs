"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const requests=[];
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";requests.push([req.method,req.url]);if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)))});
const K="pp-learner-checkpoint-v1",locals=["pp-learner-history-v1","pp-progress-v1","pp-progress-consent","pp-adaptive-learning-v1"];
const local=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),locals);
const checkpoint=p=>p.evaluate(k=>sessionStorage.getItem(k),K);
async function large(p){await p.evaluate(()=>{const elements=[...document.querySelectorAll("body,body *")],sizes=elements.map(e=>parseFloat(getComputedStyle(e).fontSize));elements.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOriginalFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px"}})})}
async function normal(p){await p.evaluate(()=>document.querySelectorAll("[data-qa-original-font]").forEach(e=>{e.style.fontSize=e.dataset.qaOriginalFont;delete e.dataset.qaOriginalFont}))}
async function press(p,l,k="Enter"){await l.focus();await p.keyboard.press(k)}
async function layout(p){return p.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:innerWidth}))}
async function edge(p,l){
 // Only vertical document motion, no scrollIntoView and no internal
 // horizontal scroll; ensure the unshifted initial control can be hit.
 return l.evaluate(async e=>{const ancestors=[];for(let n=e.parentElement;n;n=n.parentElement)ancestors.push(n);const before=ancestors.map(n=>n.scrollLeft);const rect=e.getBoundingClientRect();window.scrollTo({left:0,top:Math.max(0,window.scrollY+rect.top-(innerHeight-rect.height)/2),behavior:"instant"});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const r=e.getBoundingClientRect();const after=ancestors.map(n=>n.scrollLeft);const hits=[];for(const fx of [.05,.5,.95])for(const fy of [.15,.5,.85]){const x=r.left+r.width*fx,y=r.top+r.height*fy,n=document.elementFromPoint(x,y);hits.push(!!n&&e.contains(n))}
 return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height,before,after,hits,viewport:innerWidth,scroll:document.documentElement.scrollWidth};
 });
}
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});const observations=[],failures=[];
 for(const [lang,ch] of [["ru","Т"],["en","W"],["zh","中"]]){const c=await b.newContext({viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:true});await c.addInitScript(lang=>localStorage.setItem("pp-lang",lang),lang);const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});await p.goto(base+"learner.html");assert.equal(await p.locator("html").getAttribute("lang"),lang);
 const assignment={kind:"pp-learner-assignment",version:1,assignmentId:"qa-long-"+lang,lessonId:"qa-lesson",groupLabel:ch.repeat(60),title:ch.repeat(120),briefing:ch.repeat(600),scenarioIds:["s001","s002"],mode:"practice",createdAt:1797200000000};
 await p.locator("#learner-assignment-file").setInputFiles({name:"qa-long-"+lang+".json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(assignment))});await p.locator("#learner-code").fill("QA-CODE-"+lang);await p.locator("#learner-start:enabled").waitFor();assert.equal(await p.locator("#learner-save").isChecked(),false);
 assert.deepEqual(await local(p),[null,null,null,null]);assert.equal(await checkpoint(p),null);await large(p);const initial=await layout(p);assert.equal(initial.client,320);if(initial.scroll>321||initial.inner>321)failures.push({lang,initial});await normal(p);
 await press(p,p.locator("#learner-start"));await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);await p.locator("#scn-choices [data-choice]").first().waitFor();await press(p,p.locator("#scn-choices [data-choice]").first());await p.locator("#scn-mission-next").waitFor();const first=await checkpoint(p);assert.deepEqual(JSON.parse(first).results.map(x=>x.id),["s001"]);
 // A separately opened tab on the same origin has no session assignment;
 // it must not see the originating tab's title, code, checkpoint or report.
 const other=await c.newPage();other.on("pageerror",e=>errors.push(e.message));await other.goto(base+"scenarios.html?learnerAssignment=1");await other.locator('#scn-list .notice a[href="learner.html"]').waitFor();assert.equal(await other.evaluate(()=>sessionStorage.getItem("pp-learner-assignment-v1")),null);assert.equal(await checkpoint(other),null);assert.equal(await other.locator("[data-mission-export]").count(),0);assert.doesNotMatch(await other.locator("body").innerText(),/QA-CODE|qa-long-/);assert.deepEqual(await local(other),[null,null,null,null]);await other.close();
 // A fresh direct URL to the assigned scenario in the same tab should use
 // the first accepted checkpoint, not duplicate it or create history/XP.
 await p.goto(base+"scenarios.html?learnerAssignment=1");await p.locator("#scn-choices [data-choice]").first().waitFor();assert.equal(await checkpoint(p),first);assert.deepEqual(await local(p),[null,null,null,null]);await press(p,p.locator("#scn-choices [data-choice]").first());await p.locator("#scn-mission-next").waitFor();await press(p,p.locator("#scn-mission-next"));
 const report=p.locator("[data-mission-export]");await report.waitFor();assert.equal(await p.evaluate(()=>document.activeElement.id),"scn-title");const complete=JSON.parse(await checkpoint(p));assert.deepEqual(complete.results.map(x=>x.id),assignment.scenarioIds);
 await large(p);const geometry=await edge(p,report);observations.push({lang,initial,geometry});if(geometry.left<0||geometry.right>321||geometry.hits.some(x=>!x)||JSON.stringify(geometry.before)!==JSON.stringify(geometry.after)||geometry.after.some(x=>x!==0))failures.push({lang,exportGeometry:geometry});
 assert.equal(await p.evaluate(()=>document.activeElement.id),"scn-title");await normal(p);
 const [download]=await Promise.all([p.waitForEvent("download"),press(p,report)]);const receipt=JSON.parse(fs.readFileSync(await download.path(),"utf8"));assert.equal(receipt.assignmentId,assignment.assignmentId);assert.equal(receipt.studentCode,"QA-CODE-"+lang);assert.deepEqual(receipt.results.map(x=>x.scenarioId),assignment.scenarioIds);assert.ok(await report.evaluate(e=>document.activeElement===e));
 assert.deepEqual(await local(p),[null,null,null,null]);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await c.close();
 }
 console.log(JSON.stringify({version:m.version,observations,failures},null,2));assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-CODE/i.test(url)));if(process.env.PROBE_REFLOW!=="1")assert.deepEqual(failures,[]);
 }finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
