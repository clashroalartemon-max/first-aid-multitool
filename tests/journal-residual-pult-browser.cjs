"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),keys=["pp-classroom-v1","pp-classroom-consent","pp-live-classroom-v1"];
async function bytes(p){return p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);}
async function settle(p){await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",viewport:{width:390,height:840}});await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/teachers.html");await p.check("#pc-consent");await settle(p);await p.fill("#pc-group","QA");await p.fill("#pc-title","QA residual/pult");await p.click("#pc-session-form button");await settle(p);await p.fill("#pc-student-code","QA-01");await p.click("#pc-student-form button");await settle(p);await p.click("#pc-live-create");
 const initial=await bytes(p);assert.ok(initial[0]&&initial[1]==="1"&&initial[2]);
 await p.evaluate(k=>{const native=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(this===localStorage&&key===k)throw new DOMException("QA denial","SecurityError");return native.call(this,key);};},keys[0]);
 p.once("dialog",d=>d.accept());await p.uncheck("#pc-consent");await settle(p);assert.deepEqual(await bytes(p),[initial[0],null,initial[2]]);
 await p.reload();await p.locator("#pc-delete-residual").waitFor({state:"visible"});assert.equal(await p.locator("#pc-consent").isChecked(),false);assert.ok(await p.locator("#pc-workspace").isHidden());
 assert.deepEqual(await bytes(p),[initial[0],null,initial[2]],"reload alone must not delete residual pult or revive consent; await explicit decision");
 p.once("dialog",d=>d.dismiss());await p.click("#pc-delete-residual");assert.deepEqual(await bytes(p),[initial[0],null,initial[2]]);
 p.once("dialog",d=>d.dismiss());await p.locator("#pc-consent").click();assert.equal(await p.locator("#pc-consent").isChecked(),false);assert.deepEqual(await bytes(p),[initial[0],null,initial[2]]);
 p.once("dialog",d=>d.accept());await p.click("#pc-delete-residual");await settle(p);assert.deepEqual(await bytes(p),[null,null,null]);assert.deepEqual(errors,[]);
 console.log("Residual journal+pult preserved across reload; cleanup and re-consent cancellation read-only; explicit cleanup removes both in separate truthful steps PASS");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
