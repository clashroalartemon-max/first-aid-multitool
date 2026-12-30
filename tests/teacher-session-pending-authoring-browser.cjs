"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),LOCK="pp-classroom-journal-mutation-v2",KEY="pp-classroom-v1";
assert.ok(["localhost","127.0.0.1","[::1]"].includes(new URL(base).hostname));
const locales={ru:{wait:/Создание занятия ещё не завершено/,prerequisite:/Сначала создайте/,draft:/несохранённые коды/},en:{wait:/still being created/,prerequisite:/Create and select/,draft:/unsubmitted participant codes/},zh:{wait:/课程仍在创建中/,prerequisite:/请先创建/,draft:/仍有未提交/}};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});try{
for(const [lang,msg] of Object.entries(locales)){
 const c=await b.newContext({viewport:{width:320,height:844},serviceWorkers:"block",locale:lang,reducedMotion:"reduce"});try{
  await c.addInitScript(l=>{localStorage.setItem("pp-splash","0");localStorage.setItem("pp-lang",l)},lang);
  const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+"/"))external.push(r.url())});
  await p.goto(base+"/teachers.html");await p.check("#pc-consent");
  const settled=()=>p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending==="false");
  const pending=()=>p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending==="true");
  await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");
  const raw=()=>p.evaluate(k=>localStorage.getItem(k),KEY);
  const hold=async()=>{await p.evaluate(lock=>{window.releaseAudit=null;navigator.locks.request(lock,()=>new Promise(r=>window.releaseAudit=r))},LOCK);await p.waitForFunction(()=>typeof releaseAudit==="function");};
  const release=()=>p.evaluate(()=>releaseAudit());
  const controls=["#pc-student-code","#pc-student-form button","#pc-student-codes-bulk","#pc-student-bulk-add"];
  const checkControls=async disabled=>{for(const id of controls)assert.equal(await p.locator(id).isDisabled(),disabled,id);};
  const create=p.locator("#pc-session-form button"),waiting=p.locator("#pc-authoring-status"),note=p.locator("#pc-participant-prerequisite");
  const fillSession=async(title)=>{await p.fill("#pc-group","SYNTH");await p.fill("#pc-title",title);};
  const before=await raw();await checkControls(true);assert.match(await note.innerText(),msg.prerequisite);assert.equal(await waiting.getAttribute("role"),"status");assert.equal(await waiting.evaluate(e=>!!e.closest("#pp-classroom")),false);
  // First accepted session: real held native lock, no early participant input or submit.
  await hold();await fillSession("Session one");await create.focus();await p.keyboard.press("Enter");await pending();
  assert.equal(await p.locator("#pp-classroom").getAttribute("aria-busy"),"true");assert.equal(await create.isDisabled(),true);await checkControls(true);assert.match(await waiting.innerText(),msg.wait);assert.match(await note.innerText(),msg.wait);assert.equal(await raw(),before);
  await release();await settled();await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0]?.title==="Session one"&&!document.querySelector("#pc-student-code").disabled);
  assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector("#pc-session-form button")),true);assert.equal(await waiting.textContent(),"");assert.equal(await note.isVisible(),false);await checkControls(false);
  const one=JSON.parse(await raw()).sessions[0];assert.deepEqual(one.students,[]);
  // Existing active session: protect unsubmitted codes and the complete new-session draft.
  await p.fill("#pc-student-code","S-DRAFT");await p.fill("#pc-student-codes-bulk","S-BULK1\nS-BULK2");await fillSession("Session two");const old=await raw();await create.click();
  assert.match(await p.locator("#pc-status").innerText(),msg.draft);assert.equal(await raw(),old);assert.equal(await p.inputValue("#pc-title"),"Session two");assert.equal(await p.inputValue("#pc-student-code"),"S-DRAFT");assert.equal(await p.inputValue("#pc-student-codes-bulk"),"S-BULK1\nS-BULK2");await checkControls(false);
  // Deliberate submission of both draft inputs into old accepted session.
  await p.click("#pc-student-form button");await settled();await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.some(x=>x.code==="S-DRAFT"));
  await p.click("#pc-student-bulk-add");await settled();await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.length===3&&document.querySelector("#pc-student-codes-bulk").value==="");
  const oldAccepted=await raw();await hold();await create.focus();await p.keyboard.press("Enter");await pending();assert.match(await waiting.innerText(),msg.wait);await checkControls(true);assert.equal(await raw(),oldAccepted);assert.equal(await p.inputValue("#pc-session"),one.id);
  // Other draft typing remains possible and focus must not be taken on settle.
  await p.fill("#pc-title","Next unsaved session");await release();await settled();await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0]?.title==="Session two"&&!document.querySelector("#pc-student-code").disabled);
  assert.equal(await p.inputValue("#pc-title"),"Next unsaved session");assert.equal(await p.evaluate(()=>document.activeElement.id),"pc-title");
  const two=JSON.parse(await raw());assert.deepEqual(two.sessions.map(s=>s.title),["Session two","Session one"]);assert.deepEqual(two.sessions[0].students,[]);assert.deepEqual(two.sessions[1].students.map(s=>s.code),["S-DRAFT","S-BULK1","S-BULK2"]);
  // Denied lock: no false success, durable bytes exact, input/focus recover, retry works.
  const saved=await raw();await p.evaluate(()=>{window.auditNativeLock=navigator.locks.request.bind(navigator.locks);navigator.locks.request=()=>Promise.reject(new Error("synthetic lock denial"));});await create.focus();await p.keyboard.press("Enter");await settled();await p.waitForFunction(()=>!document.querySelector("#pc-session-form button").disabled);
  assert.equal(await raw(),saved);assert.equal(await p.inputValue("#pc-title"),"Next unsaved session");assert.equal(await p.locator("#pc-status").getAttribute("data-state"),"error");await checkControls(false);
  await p.evaluate(()=>navigator.locks.request=window.auditNativeLock);await create.click();await settled();await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0]?.title==="Next unsaved session");await checkControls(false);
  // True text doubling, including native form-control font sizes.
  const geometry=await p.evaluate(()=>{const ns=[...document.querySelectorAll("#pc-session-form,#pc-session-form *,#pc-student-form,#pc-student-form *,.pc-bulk-add,.pc-bulk-add *")],sizes=ns.map(x=>parseFloat(getComputedStyle(x).fontSize)),before=parseFloat(getComputedStyle(document.querySelector("#pc-title")).fontSize);ns.forEach((x,i)=>{if(Number.isFinite(sizes[i])){x.style.setProperty("transition","none","important");x.style.setProperty("font-size",sizes[i]*2+"px","important");}});return{doc:document.documentElement.scrollWidth,viewport:innerWidth,before,after:parseFloat(getComputedStyle(document.querySelector("#pc-title")).fontSize),bad:ns.filter(x=>x.matches("input,textarea,button")).map(x=>x.getBoundingClientRect()).filter(r=>r.width&&(r.right>innerWidth+1||r.height<44)).length};});
  assert.equal(geometry.doc,320);assert.equal(geometry.viewport,320);assert.equal(geometry.after,geometry.before*2);assert.equal(geometry.bad,0);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("PASS",lang,"native first/new session pending, visible accessible progress, rejected draft loss, deliberate old roster add, focus/no steal, denial/retry, actual 320/200",JSON.stringify(geometry));
 }finally{await c.close()}
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
