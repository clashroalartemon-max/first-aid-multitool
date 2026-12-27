const {chromium}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs/promises");
const K="pp-teacher-lesson-plan-v1",base=process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173";
const results=[];const pass=x=>{results.push(x);console.log("PASS "+x)};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});const c=await b.newContext({serviceWorkers:"block",acceptDownloads:true});
 const open=async()=>{const p=await c.newPage();await p.goto(base+"/teachers.html#tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-test").options.length>1);await p.locator("#tl-generate").click();return p};
 const raw=p=>p.evaluate(k=>localStorage.getItem(k),K);
 const save=async(p,t,dialog)=>{await p.locator("#tl-title").fill(t);if(dialog)p.once("dialog",d=>dialog==="accept"?d.accept():d.dismiss());await p.locator("#tl-save").click();await p.locator("#tl-save:enabled").waitFor()};
 const backup=async(p)=>{const wait=p.waitForEvent("download");await p.locator("#tl-recover-store").click();return fs.readFile(await(await wait).path(),"utf8")};
 try{
  const p=await open(),q=await open();await save(p,"Synthetic A");const a=await raw(p);assert.equal(JSON.parse(a).title,"Synthetic A");
  await save(q,"Synthetic B","dismiss");assert.equal(await raw(p),a);assert.equal(await q.locator("#tl-title").inputValue(),"Synthetic B");pass("stale tab overwrite cancelled and draft retained");
  assert.equal(await backup(q),a);pass("stored plan download exactly equals local raw");
  await save(q,"Synthetic B","accept");assert.equal(JSON.parse(await raw(p)).title,"Synthetic B");pass("explicit replacement allowed");
  await save(q,"Synthetic B revised");assert.equal(JSON.parse(await raw(p)).title,"Synthetic B revised");pass("same acknowledged record can update without repeated prompt");
  await save(p,"Synthetic A revised","dismiss");assert.equal(JSON.parse(await raw(p)).title,"Synthetic B revised");pass("formerly acknowledged record cannot overwrite changed plan");
  await p.evaluate(k=>localStorage.setItem(k,"{broken"),K);await save(q,"Uncommitted");assert.equal(await raw(p),"{broken");assert.equal(await backup(q),"{broken");pass("damaged raw preserved and downloadable");
  await p.evaluate(k=>localStorage.removeItem(k),K);await save(q,"Uncommitted","dismiss");assert.equal(await raw(p),null);pass("deleted plan not resurrected by stale tab");
  await save(q,"New after confirm","accept");assert.equal(JSON.parse(await raw(p)).title,"New after confirm");pass("explicit save after deletion works");
  await q.evaluate(k=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key===k){Storage.prototype.setItem=old;throw new DOMException("synthetic","QuotaExceededError")}return old.call(this,key,value)}},K);const prev=await raw(p);await save(q,"Quota fail");assert.equal(await raw(p),prev);assert.equal(await q.locator("#tl-title").inputValue(),"Quota fail");pass("quota preserves previous plan and draft");
 }finally{await b.close();if(process.env.PP_RESULT_JSON)await fs.writeFile(process.env.PP_RESULT_JSON,JSON.stringify({results},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
