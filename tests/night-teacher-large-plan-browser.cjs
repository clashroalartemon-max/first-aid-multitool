"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises"),{execFileSync}=require("node:child_process");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const KEY="pp-teacher-lesson-plan-v1";
const withoutDate=({savedAt,...rest})=>rest;
async function file(p){const [d]=await Promise.all([p.waitForEvent("download"),p.click("#tl-export")]);return JSON.parse(await fs.readFile(await d.path(),"utf8"));}
async function importPlan(p,plan){
 p.once("dialog",d=>d.accept());await p.locator("#tl-import-file").setInputFiles({name:"qa-large-plan.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan,null,2))});
 await p.waitForFunction(()=>/План восстановлен из JSON|Импорт отклонён/.test(document.querySelector("#tl-status").textContent));
 assert.match(await p.locator("#tl-status").textContent(),/План восстановлен из JSON/);
}
function padded(prefix,middle,suffix,max){const len=max-prefix.length-suffix.length;return prefix+middle.repeat(Math.ceil(len/middle.length)).slice(0,len)+suffix;}
function longStage(n,minutes){
 const code=String(n).padStart(2,"0"),begin="QA-BEGIN-"+code,end="QA-END-"+code;
 // All content is synthetic marker text, never medical instruction.
 const title=padded("QA-T"+code+"-","Ж字Aé","-QA-TEND"+code,120);
 const description=padded("\n"+begin+"\n","Пример учебной записи. 教学记录. e\u0301 & <synthetic> \"quote\".\n", "\n"+end,700);
 return {title,description,minutes,href:"teachers.html"};
}
async function visibleControls(p){
 const info=await p.evaluate(()=>{
  const root=document.getElementById("tp-lesson-builder"),rect=root.getBoundingClientRect();
  const controls=[...root.querySelectorAll("#tl-plan-name,#tl-material-summary,#tl-assignment-export,#tl-print,#tl-export,#tl-status,.tp-builder-total")].map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className,client:e.clientWidth,scroll:e.scrollWidth,width:r.width,left:r.left,right:r.right};});
  return{viewport:innerWidth,scroll:document.documentElement.scrollWidth,rootRight:rect.right,controls};
 });
 assert.ok(info.scroll<=info.viewport+1,JSON.stringify(info));
 for(const control of info.controls)assert.ok(control.scroll<=control.client+1&&control.left>=-1&&control.right<=info.viewport+1,JSON.stringify(control));
 return info;
}
async function ready(p){await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:320,height:740},reducedMotion:"reduce"});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/teachers.html");await ready(p);
 await p.selectOption("#tl-duration","90");await p.selectOption("#tl-level","3");await p.click("#tl-generate");
 const first=p.locator('.tp-stage-card [data-field="description"]').first(),before="\n\nQA-start leading line\nУчебная запись 中文 e\u0301 <tag>\nQA-end";
 await first.fill(before);await p.locator('.tp-stage-card [data-action="down"]').first().click();
 assert.equal(await p.locator('.tp-stage-card [data-field="description"]').nth(1).inputValue(),before,"editing/reordering must not lose leading LF from the visible stage");
 const basePlan=await file(p),title=padded("QA-PLAN-BEGIN-","Уч字Aé","-QA-PLAN-END",120),group=padded("QA-GROUP-","组Ж","-QA-GROUP-END",60);
 const twelve={...basePlan,title,group,stages:Array.from({length:12},(_,i)=>longStage(i+1,i<6?7:8))};assert.equal(twelve.stages.reduce((s,x)=>s+x.minutes,0),90);
 await importPlan(p,twelve);
 const fields=await p.locator('.tp-stage-card').evaluateAll(cards=>cards.map(c=>[c.querySelector('[data-field="title"]').value,c.querySelector('[data-field="description"]').value]));
 assert.deepEqual(fields,twelve.stages.map(x=>[x.title,x.description]));
 assert.equal(await p.locator("#tl-title").inputValue(),title);assert.equal(await p.locator("#tl-group").inputValue(),group);
 assert.deepEqual(withoutDate(await file(p)),withoutDate(twelve));
 const beforeImport=await p.evaluate(k=>localStorage.getItem(k),KEY);
 for(const bad of [{...twelve,title:"QA title\nsecond line"},{...twelve,stages:[{...twelve.stages[0],title:"QA title\rsecond"},...twelve.stages.slice(1)]},{...twelve,stages:[{...twelve.stages[0],description:"QA line\r\nsecond"},...twelve.stages.slice(1)]}]){
  await p.locator("#tl-import-file").setInputFiles({name:"qa-invalid-line-ending.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(bad,null,2))});
  await p.waitForFunction(()=>/Импорт отклонён/.test(document.querySelector("#tl-status").textContent));
  assert.equal(await p.locator("#tl-title").inputValue(),title);assert.deepEqual(withoutDate(await file(p)),withoutDate(twelve));assert.equal(await p.evaluate(k=>localStorage.getItem(k),KEY),beforeImport);
 }
 await visibleControls(p);
 // Test text-only 200% computed font enlargement on constructor controls.
 await p.locator("#tp-lesson-builder").evaluate(root=>{const elements=[root,...root.querySelectorAll("*")],sizes=elements.map(e=>parseFloat(getComputedStyle(e).fontSize));elements.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px";}});});
 const resized=await visibleControls(p);
 await p.locator("#tp-lesson-builder").evaluate(root=>{[root,...root.querySelectorAll("[data-qa-font]")].forEach(e=>{if(Object.hasOwn(e.dataset,"qaFont")){e.style.fontSize=e.dataset.qaFont;delete e.dataset.qaFont;}});});
 console.log("12-stage mixed Unicode import, leading newline, unbroken 120/60-unit fields, 320px/200% text:",resized.scroll);
 await p.evaluate(()=>{window.__printCalled=0;window.print=()=>window.__printCalled++;});await p.locator("#tl-print").focus();await p.keyboard.press("Enter");await p.waitForFunction(()=>window.__printCalled===1);
 await p.emulateMedia({media:"print"});
 const pdf=await p.pdf({format:"A4",preferCSSPageSize:true}),txt=execFileSync("pdftotext",["-raw","-","-"],{input:pdf,encoding:"utf8"});
 const info=execFileSync("pdfinfo",["-"],{input:pdf,encoding:"utf8"});assert.match(info,/Page size:\s+59[45].*84[12].*A4/);
 const strip=s=>s.normalize("NFC").replace(/\s+/gu,""),collapsed=strip(txt);
 for(let i=1;i<=12;i++){const code=String(i).padStart(2,"0");for(const token of ["QA-BEGIN-"+code,"QA-END-"+code,"QA-TEND"+code])assert.ok(collapsed.includes(token),"PDF omitted "+token);}
 for(const token of [title,group])assert.ok(collapsed.includes(strip(token)),"PDF omitted long plan title/group");
 for(const stage of twelve.stages){assert.ok(collapsed.includes(strip(stage.title)),"PDF omitted content from full stage title");assert.ok(collapsed.includes(strip(stage.description)),"PDF omitted content from full 700-unit description");}
 assert.ok(txt.includes("教学记录"),"PDF must contain CJK source text, not a substituted glyph");
 assert.ok(txt.includes("<synthetic>"),"PDF must preserve literal harmless markup");
 const bbox=execFileSync("pdftotext",["-bbox","-","-"],{input:pdf,encoding:"utf8"});let bad=0;
 for(const m of bbox.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"/g))if(Number(m[1])<0||Number(m[2])<0||Number(m[3])>596||Number(m[4])>843)bad++;
 assert.equal(bad,0,"PDF words exceed A4 bounds");
 await p.evaluate(()=>window.dispatchEvent(new Event("afterprint")));await p.emulateMedia({media:"screen"});assert.equal(await p.locator('.tp-stage-card [data-field="description"]').first().inputValue(),twelve.stages[0].description);
 console.log("Actual A4 PDF all 12 long stage limits, markers, literal Unicode/CJK/markup, boundary, title/group:",pdf.length,info.match(/Pages:\s+(\d+)/)?.[1]);
 const ninety={...twelve,stages:Array.from({length:90},(_,i)=>longStage(i+1,1))};await importPlan(p,ninety);
 assert.equal(await p.locator(".tp-stage-card").count(),90);const max=await file(p);assert.deepEqual(withoutDate(max),withoutDate(ninety));
 await p.click("#tl-save");await p.waitForFunction(()=>document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");const raw=await p.evaluate(k=>localStorage.getItem(k),KEY);assert.deepEqual(withoutDate(JSON.parse(raw)),withoutDate(ninety));
 await p.reload();await ready(p);await p.click("#tl-load");await p.waitForFunction(()=>document.querySelectorAll(".tp-stage-card").length===90&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");assert.equal(await p.locator(".tp-stage-card").count(),90);assert.deepEqual(withoutDate(await file(p)),withoutDate(ninety));assert.equal(await p.evaluate(k=>localStorage.getItem(k),KEY),raw);
 assert.deepEqual(errors,[]);console.log("90-stage maximum valid 90-minute plan exact JSON export/import/save/reload:",Buffer.byteLength(raw),"bytes");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
