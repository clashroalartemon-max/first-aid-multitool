"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 const p=await b.newPage({viewport:{width:320,height:820},serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/lab/acceptance/index.html");
 await p.locator("#plan").selectOption("90");await p.locator("#scope").selectOption("all");assert.equal(await p.locator("#rows article").count(),90);
 const rows=await p.locator("#rows article").evaluateAll(xs=>xs.map(a=>({id:a.id,href:a.querySelector("a").getAttribute("href"),label:a.querySelector("a").textContent,info:a.innerText})));
 const map=Object.fromEntries(rows.map(x=>[x.id,x]));
 assert.equal(map["90-04.3"].href,"../../learner.html");assert.equal(map["90-09.3"].href,"../../search.html");assert.equal(map["90-08.5"].href,"../pilot/index.html");assert.equal(map["90-08.2"].href,"../index.html");assert.match(map["90-08.2"].info,/Нужна внешняя проверка/);
 const direct=rows.filter(x=>x.href!=="../index.html");assert.ok(direct.length>=60);for(const r of direct){assert.match(r.label,/Открыть связанный/);assert.match(r.info,/не доказательство выполнения|не подтверждает результат/);assert(fs.existsSync(path.resolve(__dirname,"../lab/acceptance",r.href.split("#")[0])),r.href)}
 await p.locator("#plan").selectOption("II");await p.locator("#scope").selectOption("all");assert.equal(await p.locator("#rows article").count(),120);assert.equal(await p.locator('[id="II-14.6"] a').getAttribute("href"),"../room/index.html");
 assert.deepEqual(errors,[]);console.log("PASS 90/90 Plan-90, "+direct.length+" relevant local route hints, preserved external distinction; all 120 Plan-II criteria unchanged");
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
