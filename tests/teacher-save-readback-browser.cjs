"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const faults=["silent","read-denied"],langs=["ru","en","zh"];
const patterns={ru:/Сохранение не подтверждено/,en:/Save not confirmed/,zh:/保存未确认/};
const ids={lesson:{key:"pp-teacher-lesson-plan-v1",p:"tl",root:"tp-lesson-builder"},incident:{key:"pp-teacher-incidents-v1",p:"ib",root:"tp-incident-builder"}};
async function stored(p,key){return p.evaluate(key=>(window.__qaGet||Storage.prototype.getItem).call(localStorage,key),key);}
async function settle(p,id){await p.waitForFunction(id=>document.getElementById(id).dataset.storagePending==="false",id);}
async function langDecision(p,next){let count=0;const listener=async d=>{count++;await d.dismiss();};p.on("dialog",listener);try{await p.locator("[data-lang-select]").selectOption(next);await p.waitForTimeout(120);}finally{p.off("dialog",listener);}return count;}
async function download(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);return JSON.parse(await fs.readFile(await d.path(),"utf8"));}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{for(const lang of langs)for(const kind of Object.keys(ids))for(const fault of faults){
  const {key,p:x,root}=ids[kind],next=lang==="ru"?"en":lang==="en"?"zh":"ru";
  const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true});
  await c.addInitScript(lang=>{if(localStorage.getItem("pp-lang")===null)localStorage.setItem("pp-lang",lang);},lang);
  await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  try{
   const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/teachers.html");
   await p.waitForFunction(lang=>document.documentElement.lang===lang&&document.querySelector("#tl-topic").options.length>1&&!document.querySelector("#ib-save").disabled,lang);
   await p.selectOption("#pc-jump",root);await p.fill("#"+x+"-title","QA original");
   if(kind==="lesson"){await p.fill("#tl-group","QA GROUP");await p.click("#tl-generate");}
   await p.click("#"+x+"-save");await settle(p,root);const original=await stored(p,key);
   assert.ok(original?.includes("QA original"));await p.fill("#"+x+"-title","QA retained draft");
   await p.evaluate(({key,fault})=>{
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem;window.__qaGet=get;window.__qaSet=set;
    Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key){if(fault==="silent")return;const result=set.call(this,k,v);window.__qaDenied=true;return result;}return set.call(this,k,v);};
    Storage.prototype.getItem=function(k){if(this===localStorage&&k===key&&window.__qaDenied)throw new DOMException("QA read denied","SecurityError");return get.call(this,k);};
   },{key,fault});
   await p.click("#"+x+"-save");await settle(p,root);
   const report=await p.locator("#"+x+"-status").textContent();assert.match(report,patterns[lang]);const observed=await stored(p,key);
   if(fault==="silent")assert.equal(observed,original);else{assert.notEqual(observed,original);assert.ok(observed.includes("QA retained draft"));}
   assert.equal(await p.locator("#"+x+"-title").inputValue(),"QA retained draft");
   if(kind==="incident"){assert.match(await p.locator("#ib-saved").textContent(),/QA original/);assert.doesNotMatch(await p.locator("#ib-saved").textContent(),/QA retained draft/);}
   assert.equal(await langDecision(p,next),1,"dirty must not be silently discarded");assert.equal(await p.locator("[data-lang-select]").inputValue(),lang);
   const exported=await download(p,"#"+x+"-export");assert.equal(kind==="incident"?exported.template.title:exported.title,"QA retained draft");
   await p.evaluate(()=>{Storage.prototype.getItem=window.__qaGet;Storage.prototype.setItem=window.__qaSet;window.__qaDenied=false;});
   await p.click("#"+x+"-save");await settle(p,root);const retried=await stored(p,key);
   if(fault==="silent"){
    assert.ok(retried.includes("QA retained draft"));assert.notEqual(retried,original);
    assert.equal(await langDecision(p,next),0,"confirmed save should clear dirty state");await p.waitForFunction(lang=>document.documentElement.lang===lang,next);
   }else{
    assert.equal(retried,observed,"uncertain previous write must not be overwritten");assert.equal(await p.locator("#"+x+"-title").inputValue(),"QA retained draft");
    assert.equal(await langDecision(p,next),1);
   }
   assert.deepEqual(errors,[]);console.log("PASS",lang,kind,fault,"localized truth, exact native bytes, dirty+export custody, retry");
  }finally{await c.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
