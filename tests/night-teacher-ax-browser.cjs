"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
async function ax(session,selector){
 const {root}=await session.send("DOM.getDocument");const {nodeId}=await session.send("DOM.querySelector",{nodeId:root.nodeId,selector});assert.ok(nodeId,"missing "+selector);
 const {node}=await session.send("DOM.describeNode",{nodeId});const {nodes}=await session.send("Accessibility.getPartialAXTree",{backendNodeId:node.backendNodeId,fetchRelatives:false});
 const info=nodes.find(n=>n.backendDOMNodeId===node.backendNodeId)||nodes[0];
 return{role:info.role?.value,name:info.name?.value,description:info.description?.value,ignored:info.ignored,props:Object.fromEntries((info.properties||[]).map(x=>[x.name,x.value.value]))};
}
async function key(p,s){const e=p.locator(s);await e.focus();assert.ok(await e.evaluate(e=>e===document.activeElement));await p.keyboard.press("Enter");}
async function focusIs(p,s){assert.ok(await p.locator(s).evaluate(e=>e===document.activeElement),JSON.stringify(await p.evaluate(()=>({id:document.activeElement.id,outer:document.activeElement.outerHTML.slice(0,200)}))));}
async function settled(p,id){await p.waitForFunction(id=>document.getElementById(id).dataset.storagePending!=="true",id);}
async function live(session,selector){const info=await ax(session,selector);assert.equal(info.role,"status");assert.equal(info.props.live,"polite");assert.equal(info.props.atomic,true);return info;}
async function distinct(session,selectors,role){const nodes=[];for(const s of selectors){const n=await ax(session,s);assert.equal(n.role,role,s);assert.ok(n.name&&!n.ignored,s);nodes.push(n.name);}assert.equal(new Set(nodes).size,nodes.length,JSON.stringify(nodes));return nodes;}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",viewport:{width:320,height:700},reducedMotion:"reduce",acceptDownloads:true});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),session=await c.newCDPSession(p),errors=[];p.on("pageerror",e=>errors.push(e.message));await session.send("Accessibility.enable");
 await p.goto(base+"/teachers.html");await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
 await key(p,"#tl-generate");const st=(i,s)=>'.tp-stage-card[data-stage="'+i+'"] '+s;
 const stageNames=await distinct(session,[st(0,'[data-field="title"]'),st(1,'[data-field="title"]')],"textbox");
 const descNames=await distinct(session,[st(0,'[data-field="description"]'),st(1,'[data-field="description"]')],"textbox");
 const minNames=await distinct(session,[st(0,'[data-field="minutes"]'),st(1,'[data-field="minutes"]')],"spinbutton");
 const removeNames=await distinct(session,[st(0,'[data-action="remove"]'),st(1,'[data-action="remove"]')],"button");
 const downNames=await distinct(session,[st(0,'[data-action="down"]'),st(1,'[data-action="down"]')],"button");
 assert.equal((await ax(session,st(0,'[data-action="up"]'))).props.disabled,true);assert.equal((await ax(session,st(5,'[data-action="down"]'))).props.disabled,true);
 let before=await p.locator(".tp-stage-card").count();await key(p,"#tl-add-stage");await focusIs(p,st(before,'[data-field="title"]'));await key(p,st(before,'[data-action="remove"]'));await focusIs(p,st(before-1,'[data-field="title"]'));assert.equal(await p.locator(".tp-stage-card").count(),before);
 await p.locator(st(0,'[data-field="minutes"]')).fill("0");await key(p,"#tl-save");assert.match(await p.locator("#tl-status").textContent(),/Сумма времени/);await live(session,"#tl-status");const invalid=await ax(session,st(0,'[data-field="minutes"]'));assert.equal(String(invalid.props.invalid),"true");assert.match(invalid.description,/Уточните/);
 await p.locator(st(0,'[data-field="minutes"]')).fill("3");await key(p,"#tl-save");await settled(p,"tp-lesson-builder");assert.match(await p.locator("#tl-status").textContent(),/План сохранён/);await live(session,"#tl-status");await focusIs(p,"#tl-save");
 await p.locator("#tp-lesson-builder").evaluate(root=>{const nodes=[root,...root.querySelectorAll("*")],sizes=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize));nodes.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px";}});});
 const mobile=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.ok(mobile,"lesson 320px/200% text overflows");
 await p.locator("#tp-lesson-builder").evaluate(root=>{[root,...root.querySelectorAll("[data-qa-font]")].forEach(e=>{if(Object.hasOwn(e.dataset,"qaFont")){e.style.fontSize=e.dataset.qaFont;delete e.dataset.qaFont;}});});
 console.log("Lesson AX repeated fields/action unique, bounds disabled, live error/recovery, add/remove/save focus and 320/200% PASS",JSON.stringify({stageNames,descNames,minNames,removeNames,downNames}));
 await p.selectOption("#pc-jump","tp-incident-builder");await p.locator("#ib-save:enabled").waitFor();
 await key(p,"#ib-add-casualty");await focusIs(p,'[data-casualty-index="2"]');await key(p,'[data-remove-casualty="2"]');await focusIs(p,'[data-casualty-index="1"]');
 await key(p,"#ib-add-event");await focusIs(p,'[data-event-text="0"]');await p.fill('[data-event-text="0"]',"QA first event");await key(p,"#ib-add-event");await focusIs(p,'[data-event-text="1"]');await p.fill('[data-event-text="1"]',"QA second event");
 const eventMins=await distinct(session,['[data-event-minute="0"]','[data-event-minute="1"]'],"spinbutton"),events=await distinct(session,['[data-event-text="0"]','[data-event-text="1"]'],"textbox"),eventRemoves=await distinct(session,['[data-remove-event="0"]','[data-remove-event="1"]'],"button");
 await key(p,'[data-remove-event="1"]');await focusIs(p,'[data-event-text="0"]');
 await key(p,'[data-remove-event="0"]');await focusIs(p,"#ib-add-event");
 await key(p,"#ib-save");assert.match(await p.locator("#ib-status").textContent(),/Укажите название/);await live(session,"#ib-status");
 await p.fill("#ib-title","QA template unique");await key(p,"#ib-save");await settled(p,"tp-incident-builder");await live(session,"#ib-status");await focusIs(p,"#ib-save");
 // Denied duplicate must return focus to the same re-enabled button
 // and keep the stored collection. Then a successful copy opens a safe
 // named edit action rather than a destructive control.
 const storedBefore=await p.evaluate(()=>localStorage.getItem("pp-teacher-incidents-v1"));
 await p.evaluate(()=>{window.__nativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==="pp-teacher-incidents-v1")throw new DOMException("QA quota","QuotaExceededError");return window.__nativeSet.call(this,k,v);};});
 await key(p,'[data-template-action="duplicate"]');await settled(p,"tp-incident-builder");await focusIs(p,'[data-template-action="duplicate"]');
 assert.match(await p.locator("#ib-status").textContent(),/Не удалось сохранить/);await live(session,"#ib-status");assert.equal(await p.evaluate(()=>localStorage.getItem("pp-teacher-incidents-v1")),storedBefore);
 await p.evaluate(()=>{Storage.prototype.setItem=window.__nativeSet;});
 await key(p,'[data-template-action="duplicate"]');await settled(p,"tp-incident-builder");
 const cards=await p.locator("#ib-saved .ib-saved-card").count();assert.equal(cards,2);
 const editNames=await distinct(session,["#ib-saved .ib-saved-card:nth-child(1) [data-template-action=edit]","#ib-saved .ib-saved-card:nth-child(2) [data-template-action=edit]"],"button");
 const copyNames=await distinct(session,["#ib-saved .ib-saved-card:nth-child(1) [data-template-action=duplicate]","#ib-saved .ib-saved-card:nth-child(2) [data-template-action=duplicate]"],"button");
 assert.ok(await p.evaluate(()=>!!document.activeElement.closest(".ib-saved-card")),"copy must restore focus to a safe next card control");
 assert.doesNotMatch(await p.evaluate(()=>document.activeElement.getAttribute("data-template-action")||""),/delete/);
 await p.locator("#tp-incident-builder").evaluate(root=>{const nodes=[root,...root.querySelectorAll("*")],sizes=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize));nodes.forEach((e,i)=>{if(Number.isFinite(sizes[i]))e.style.fontSize=sizes[i]*2+"px";});});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"incident 320px/200% text overflows");
 assert.deepEqual(errors,[]);console.log("Incident AX unique minute/text/remove/template actions; add/remove/save/duplicate focus, live error/recovery and 320/200% PASS",JSON.stringify({eventMins,events,eventRemoves,editNames,copyNames}));
 // Existing shared language picker reloads. Saved builders must not prompt.
 for(const lang of ["en","zh"]){
   await p.locator("[data-lang-select]").selectOption(lang);
   await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
   await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
   await p.click("#tl-load");await p.waitForFunction(()=>document.querySelector("#tl-plan [data-stage] [data-field=title]")&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");const stage=(await ax(session,st(0,'[data-field="title"]'))).name;
   assert.equal(stage,lang==="en"?"Stage title 1":"阶段标题 1");
   await p.selectOption("#pc-jump","tp-incident-builder");await p.locator('[data-template-action="edit"]').first().click();
   const savedAction=(await ax(session,'#ib-saved .ib-saved-card:nth-child(1) [data-template-action="edit"]')).name;
   assert.match(savedAction,lang==="en"?/^Edit template 1:/:/^编辑模板 1:/);
 }
 assert.deepEqual(errors,[]);console.log("EN/ZH actual AX dynamic field and saved action names PASS");

 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
