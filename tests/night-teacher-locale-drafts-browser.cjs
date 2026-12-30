"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const LK="pp-teacher-lesson-plan-v1",IK="pp-teacher-incidents-v1",LANG="pp-lang";
const stored=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[LK,IK,LANG]);
async function settle(p,id){await p.waitForFunction(id=>document.getElementById(id).dataset.storagePending!=="true",id);}
async function ready(p){await p.waitForFunction(()=>{const topic=document.querySelector("#tl-topic"),save=document.querySelector("#ib-save");return document.readyState!=="loading"&&!!topic&&!!save&&topic.options.length>1&&!save.disabled;});}
async function download(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);return JSON.parse(await fs.readFile(await d.path(),"utf8"));}
async function change(p,next,decision){
 const pick=p.locator("[data-lang-select]");await pick.focus();
 let message="",dialogs=0;const listener=async d=>{dialogs++;message=d.message();await d[decision]();};
 p.on("dialog",listener);try{await pick.selectOption(next);await p.waitForTimeout(150);}finally{p.off("dialog",listener);}
 return {message,dialogs};
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:844}});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/teachers.html");await ready(p);
 const picker=p.locator("[data-lang-select]");assert.equal(await picker.inputValue(),"ru");
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.fill("#tl-title","QA unsaved before build");await p.fill("#tl-group","QA GROUP");let before=await stored(p);
 let rejected=await change(p,"en","dismiss");assert.equal(rejected.dialogs,1,"RU pre-build input should trigger one native discard dialog");assert.match(rejected.message,/несохранённ/i);
 assert.equal(await picker.inputValue(),"ru");assert.equal(await picker.evaluate(e=>e===document.activeElement),true);assert.deepEqual(await stored(p),before);assert.equal(await p.locator("#tl-title").inputValue(),"QA unsaved before build");
 await p.click("#tl-generate");
 await p.evaluate(key=>{window.__release=null;navigator.locks.request(key,{mode:"exclusive"},()=>new Promise(resolve=>{window.__release=resolve;}));},LK);await p.waitForFunction(()=>typeof window.__release==="function");await p.click("#tl-save");await p.waitForFunction(()=>document.querySelector("#tp-lesson-builder").dataset.storagePending==="true");
 const pending=await change(p,"en","accept");assert.equal(pending.dialogs,0);assert.equal(await picker.inputValue(),"ru");assert.match(await p.locator(".pp-toast[role=status]").textContent(),/дождитесь/);assert.deepEqual(await stored(p),before);
 await p.evaluate(()=>window.__release());await settle(p,"tp-lesson-builder");await p.selectOption("#pc-jump","tp-incident-builder");await p.fill("#ib-title","QA saved incident");await p.click("#ib-save");await settle(p,"tp-incident-builder");
 const saves=await stored(p);assert.ok(saves[0]&&saves[1]);
 // Clean saved forms do not prompt; each underlying Russian source stays
 // exact, and stored drafts can be explicitly recovered in each locale.
 let switched=await change(p,"en","dismiss");assert.equal(switched.dialogs,0);await p.waitForFunction(()=>document.documentElement.lang==="en");await ready(p);
 await p.waitForFunction(()=>document.querySelector('#tp-lesson-builder [data-atlas-en^="Constructor templates"]')?.textContent.includes("Russian"));
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.click("#tl-load");await p.waitForFunction(()=>document.querySelector("#tl-title").value==="QA unsaved before build"&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");assert.equal(await p.locator("#tl-title").inputValue(),"QA unsaved before build");
 await p.selectOption("#pc-jump","tp-incident-builder");await p.locator('[data-template-action="edit"]').click();assert.equal(await p.locator("#ib-title").inputValue(),"QA saved incident");
 assert.deepEqual((await stored(p)).slice(0,2),saves.slice(0,2));
 await p.fill("#ib-title","QA edited English incident");rejected=await change(p,"zh","dismiss");assert.equal(rejected.dialogs,1);assert.match(rejected.message,/unsaved/i);assert.equal(await p.locator("#ib-title").inputValue(),"QA edited English incident");assert.equal(await picker.inputValue(),"en");
 const draft=await download(p,"#ib-export");assert.equal(draft.template.title,"QA edited English incident");assert.deepEqual((await stored(p)).slice(0,2),saves.slice(0,2));
 await p.click("#ib-save");await settle(p,"tp-incident-builder");const savedEnglish=await stored(p);
 switched=await change(p,"zh","dismiss");assert.equal(switched.dialogs,0);await p.waitForFunction(()=>document.documentElement.lang==="zh");await ready(p);
 await p.waitForFunction(()=>document.querySelector('#tp-lesson-builder [data-atlas-en^="Constructor templates"]')?.textContent.includes("俄语"));
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.click("#tl-load");await p.waitForFunction(()=>document.querySelector("#tl-title").value==="QA unsaved before build"&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");await p.fill("#tl-title","QA Chinese unsaved plan");await p.selectOption("#pc-jump","tp-incident-builder");await p.locator('[data-template-action="edit"]').click();await p.fill("#ib-briefing","QA Chinese unsaved briefing");
 rejected=await change(p,"ru","dismiss");assert.equal(rejected.dialogs,1,"both drafts produce exactly one decision");assert.match(rejected.message,/未保存/);assert.equal(await picker.inputValue(),"zh");assert.equal(await p.locator("#tl-title").inputValue(),"QA Chinese unsaved plan");assert.equal(await p.locator("#ib-briefing").inputValue(),"QA Chinese unsaved briefing");assert.deepEqual(await stored(p),savedEnglish.slice(0,2).concat("zh"));
 // Manual reload is a distinct native beforeunload path; dismissing retains
 // current document and both forms. Chrome only shows the generic browser
 // warning (not custom wording), with automation dismiss as cancel semantics.
 let unload=0;const cancelUnload=async d=>{if(d.type()==="beforeunload")unload++;await d.dismiss();};p.on("dialog",cancelUnload);await p.reload({timeout:3000}).catch(()=>{});p.off("dialog",cancelUnload);
 assert.equal(unload,1);assert.equal(await p.locator("#tl-title").inputValue(),"QA Chinese unsaved plan");assert.equal(await p.locator("#ib-briefing").inputValue(),"QA Chinese unsaved briefing");
 switched=await change(p,"ru","accept");assert.equal(switched.dialogs,1,"explicit discard triggers one confirmation, not double beforeunload");await p.waitForFunction(()=>document.documentElement.lang==="ru");await ready(p);assert.deepEqual((await stored(p)).slice(0,2),savedEnglish.slice(0,2));
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.click("#tl-load");await p.waitForFunction(()=>document.querySelector("#tl-title").value==="QA unsaved before build"&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");assert.equal(await p.locator("#tl-title").inputValue(),"QA unsaved before build");
 await p.selectOption("#pc-jump","tp-incident-builder");await p.locator('[data-template-action="edit"]').click();assert.equal(await p.locator("#ib-title").inputValue(),"QA edited English incident");assert.equal(await p.locator("#ib-briefing").inputValue(),"");
 // A constructor's explicit discard must never override the existing
 // temporary journal guard. Inject only journal quota failure, then verify
 // the original language preference and both independent editable stores.
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==="pp-classroom-v1")throw new DOMException("QA quota","QuotaExceededError");return set.call(this,k,v);};});
 await p.selectOption("#pc-jump","pp-classroom");await p.check("#pc-consent");await p.fill("#pc-group","QA-JOURNAL");await p.fill("#pc-title","QA temporary journal");await p.click("#pc-session-form button");await p.waitForFunction(()=>window.PP_CLASSROOM_APP.isTemporary()&&window.PP_CLASSROOM_APP.getState().sessions.length===1);await p.selectOption("#pc-jump","tp-lesson-builder");await p.fill("#tl-title","QA dirty with temporary journal");
 const veto=await change(p,"en","accept");assert.equal(veto.dialogs,1);assert.equal(await picker.inputValue(),"ru");assert.equal(await p.locator("#tl-title").inputValue(),"QA dirty with temporary journal");assert.match(await p.locator("#pc-status").textContent(),/Резервная копия JSON/);assert.equal(await p.evaluate(()=>window.PP_CLASSROOM_APP.getState().sessions[0].title),"QA temporary journal");assert.deepEqual((await stored(p)).slice(0,2),savedEnglish.slice(0,2));
 assert.deepEqual(errors,[]);
 console.log("RU→EN→ZH→RU: pending-save veto, localized source disclosure, journal veto after explicit draft discard, cancel or save recover exact bytes, drafts before build and both editors, one native dialog, picker focus, manual reload cancellation, explicit discard and saved recovery PASS");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
