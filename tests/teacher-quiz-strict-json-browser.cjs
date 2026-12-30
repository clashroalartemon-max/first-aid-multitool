"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4189");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"local synthetic browser test only");
const keys=["pp-classroom-v1","pp-classroom-consent","pp-live-classroom-v1"];
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
const data={kind:"pp-quiz-result",version:1,file:"test-03-slr-and.json",title:"Synthetic quiz",score:1,total:3,completedAt:1797200000000};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const c=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:900}}),p=await c.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));
  await p.goto(new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href);
  await p.locator("#pc-consent").check();await p.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1");
  await p.fill("#pc-group","SYNTH");await p.fill("#pc-title","Synthetic strict import");await p.click("#pc-session-form button");
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions.length===1);
  await p.fill("#pc-student-code","QA-STRICT");await p.click("#pc-student-form button");
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.length===1);
  await p.locator("#pc-quiz-student").selectOption("QA-STRICT");await p.locator("#pc-quiz-stage").selectOption("pre");
  await p.evaluate(()=>{const native=Storage.prototype.setItem;window.journalWrites=0;Storage.prototype.setItem=function(k,v){if(k==="pp-classroom-v1")journalWrites++;return native.call(this,k,v);};});
  const before=await raw(p);
  async function pick(buffer,expected){
   const [chooser]=await Promise.all([p.waitForEvent("filechooser"),p.click("#pc-quiz-import")]);
   await chooser.setFiles({name:"PRIVATE-SYNTHETIC-FILENAME.json",mimeType:"application/json",buffer});
   await p.waitForFunction(()=>document.getElementById("pc-quiz-file").files.length===0&&document.getElementById("pp-classroom").dataset.journalPending==="false");
   const message=await p.locator("#pc-status").textContent();assert.match(message,expected);assert.ok(!message.includes("PRIVATE-SYNTHETIC-FILENAME")&&!message.includes("PRIVATE-KEY"));
  }
  for(const malformed of [
   JSON.stringify(data).replace('"score":1','"score":0,"score":2'),
   JSON.stringify(data).replace('"score":1','"score":1,"\\u0073core":1'),
   JSON.stringify(data).replace('"score":1','"score":1,"PRIVATE-KEY":0,"PRIVATE-KEY":9')
  ]){
   await pick(Buffer.from(malformed),/повторяющ|дублиру/i);assert.deepEqual(await raw(p),before);assert.equal(await p.evaluate(()=>journalWrites),0);
  }
  const invalid=Buffer.from(JSON.stringify({...data,title:"INVALIDTITLE"}));invalid[invalid.indexOf("INVALIDTITLE")]=255;
  await pick(invalid,/UTF-8/);assert.deepEqual(await raw(p),before);
  await pick(Buffer.from("\ufeff\ufeff"+JSON.stringify(data)),/Не удалось|некоррект/i);assert.deepEqual(await raw(p),before);
  await pick(Buffer.from(JSON.stringify(data)+"é".repeat(10000)),/20 КБ/);assert.deepEqual(await raw(p),before);
  assert.equal(await p.evaluate(()=>journalWrites),0);
  // Intentional single BOM, CRLF, arbitrary pretty whitespace/order are allowed.
  await pick(Buffer.from("\ufeff\r\n "+JSON.stringify(data,null,4).replace(/\n/g,"\r\n")+"\n"),/Результат теста импортирован/);
  const after=await raw(p),student=JSON.parse(after[0]).sessions[0].students[0];
  assert.equal(student.quizResults.length,1);assert.equal(student.quizResults[0].score,1);assert.equal(await p.evaluate(()=>journalWrites),1);assert.equal(after[1],before[1]);assert.equal(after[2],before[2]);
  await pick(Buffer.from(JSON.stringify(data)),/Такой же результат|Повторный импорт/);assert.deepEqual(await raw(p),after);assert.equal(await p.evaluate(()=>journalWrites),1);
  await pick(Buffer.from(JSON.stringify(data).replace('"score":1','"score":1,"score":1')),/повторяющ|дублиру/i);assert.deepEqual(await raw(p),after);
  assert.deepEqual(errors,[]);
  console.log("PASS individual quiz strict JSON: conflicting/equal/escaped duplicate keys, malformed UTF-8, repeated BOM, oversized multibyte files reject without writes; one BOM + noncanonical whitespace accepted; valid duplicate no change; privacy-safe status.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
