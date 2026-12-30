"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const {test}=require("node:test");
const source=fs.readFileSync(path.join(__dirname,"../js/pwa.js"),"utf8");
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return{resolve,reject,promise}};
function target(fields={}){
 const listeners={};
 return Object.assign(fields,{addEventListener(name,fn){(listeners[name]??=[]).push(fn)},emit(name){for(const fn of listeners[name]||[])fn()}});
}
function worker(state){return target({state,change(next){this.state=next;this.emit("statechange")}})}
function fixture({controller=true,online=true}={}){
 let registerCalls=0,updateCalls=0,regBehavior,updateBehavior;
 const initial=controller?worker("activated"):null;
 const reg=target({active:initial,installing:null,waiting:null,update(){updateCalls++;return updateBehavior?updateBehavior():Promise.resolve()}});
 const sw=target({controller:initial,register(url,opts){assert.equal(url,"sw.js");assert.equal(opts.updateViaCache,"none");registerCalls++;return regBehavior?regBehavior():Promise.resolve(reg)}});
 const navigator={serviceWorker:sw,onLine:online};
 const window=target();
 // Neither caches, localStorage, sessionStorage nor a fetch API are exposed.
 vm.runInNewContext(source,{window,navigator,location:{hostname:"127.0.0.1",protocol:"http:"},document:{}});
 const api=window.PP_PWA_UPDATE;
 const phases=[];api.subscribe(s=>phases.push(s.phase));
 return {api,window,sw,reg,navigator,phases,count:()=>[registerCalls,updateCalls],
  updateResponse:fn=>{updateBehavior=fn},registrationResponse:fn=>{regBehavior=fn},
  phase:()=>api.snapshot().phase,
  setOnline(value){navigator.onLine=value;window.emit(value?"online":"offline")},
  found(next){reg.installing=next;reg.emit("updatefound")},
  control(next){sw.controller=next;sw.emit("controllerchange")}
 };
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test("manual/background checks coalesce, no-update is not an asserted latest release, repeated check reuses registration",async()=>{
 const f=fixture(),plan=deferred();f.updateResponse(()=>plan.promise);
 f.window.emit("load");
 const a=f.api.check(),b=f.api.check();assert.equal(a,b);
 await tick();assert.equal(f.phase(),"checking");assert.deepEqual(f.count(),[1,1]);
 plan.resolve();await a;
 assert.equal(f.phase(),"unchanged");assert.deepEqual(f.phases,["checking","unchanged"]);
 assert.equal("version" in f.api.snapshot(),false);
 f.updateResponse(null);await f.api.check();assert.deepEqual(f.count(),[1,2]);
});

test("installing, installed, activating and activated-without-control are not available; real replacement is sticky",async()=>{
 const f=fixture(),plan=deferred();f.updateResponse(()=>plan.promise);
 const check=f.api.check();await tick();
 const next=worker("installing");f.found(next);assert.equal(f.phase(),"installing");
 plan.resolve();await check;assert.equal(f.phase(),"installing");
 await f.api.check();assert.deepEqual(f.count(),[1,1],"Avoid duplicate update while installation is pending");
 next.change("installed");f.reg.installing=null;f.reg.waiting=next;
 assert.equal(f.phase(),"installing");
 next.change("activating");f.reg.waiting=null;f.reg.active=next;
 assert.equal(f.phase(),"installing");
 next.change("activated");assert.equal(f.phase(),"installing","Activation without page control is not readiness");
 f.control(null);assert.equal(f.phase(),"installing");
 f.control(next);assert.equal(f.phase(),"available");
 f.setOnline(false);await f.api.check();assert.equal(f.phase(),"available");assert.deepEqual(f.count(),[1,1]);
});

test("initial offline install is skipped; first online installation never claims a new version",async()=>{
 const f=fixture({controller:false,online:false});
 assert.equal(f.phase(),"offline");await f.api.check();assert.deepEqual(f.count(),[0,0]);
 f.setOnline(true);assert.equal(f.phase(),"idle");
 const initial=worker("installing");f.reg.installing=initial;
 await f.api.check();assert.equal(f.phase(),"installing");assert.deepEqual(f.count(),[1,0]);
 initial.change("installed");initial.change("activated");f.reg.installing=null;
 f.control(initial);
 assert.equal(f.phase(),"unchanged");
 assert.ok(!f.phases.includes("available"));
});

test("rejected registration, rejected update and redundant install are distinct from offline and retryable",async()=>{
 const f=fixture();
 f.registrationResponse(()=>Promise.reject(new Error("registration rejected")));
 await f.api.check();assert.equal(f.phase(),"error");assert.deepEqual(f.count(),[1,0]);
 f.registrationResponse(null);f.updateResponse(()=>Promise.reject(new TypeError("network/other failure")));
 await f.api.check();assert.equal(f.phase(),"error");assert.deepEqual(f.count(),[2,1]);
 f.updateResponse(null);await f.api.check();assert.equal(f.phase(),"unchanged");assert.deepEqual(f.count(),[3,2]);
 const plan=deferred();f.updateResponse(()=>plan.promise);
 const p=f.api.check();await tick();const rejected=worker("installing");f.found(rejected);
 rejected.change("redundant");f.reg.installing=null;plan.resolve();await p;
 assert.equal(f.phase(),"error");
 f.updateResponse(null);await f.api.check();assert.equal(f.phase(),"unchanged");
 f.setOnline(false);assert.equal(f.phase(),"offline");const count=f.count();
 await f.api.check();assert.deepEqual(f.count(),count);
 f.setOnline(true);assert.equal(f.phase(),"idle");
});

test("older worker state events cannot overwrite a newer installing worker or an available update",async()=>{
 const f=fixture(),plan=deferred();f.updateResponse(()=>plan.promise);
 const p=f.api.check();await tick();const older=worker("installing"),newer=worker("installing");
 f.found(older);f.found(newer);older.change("redundant");assert.equal(f.phase(),"installing");
 f.control(newer);assert.equal(f.phase(),"available");
 newer.change("redundant");plan.resolve();await p;assert.equal(f.phase(),"available");
});

test("subscriber exception cannot break native check; subscriptions can be removed",async()=>{
 const f=fixture();let counter=0;
 const off=f.api.subscribe(()=>{counter++;throw Error("synthetic UI listener")});
 await f.api.check();assert.equal(f.phase(),"unchanged");assert.equal(counter,2);
 off();await f.api.check();assert.equal(counter,2);
});

test("a failed initial worker with an empty registration re-registers on the very next retry",async()=>{
 const f=fixture({controller:false});
 const rejected=worker("installing");f.reg.installing=rejected;
 await f.api.check();assert.equal(f.phase(),"installing");assert.deepEqual(f.count(),[1,0]);
 f.reg.installing=null;rejected.change("redundant");assert.equal(f.phase(),"error");
 const replacement=worker("installing"),newReg=target({active:null,installing:replacement,waiting:null});
 f.registrationResponse(()=>Promise.resolve(newReg));
 await f.api.check();assert.equal(f.phase(),"installing");assert.deepEqual(f.count(),[2,0]);
 newReg.installing=null;newReg.active=replacement;replacement.change("activated");f.control(replacement);
 assert.equal(f.phase(),"unchanged");assert.ok(!f.phases.includes("available"));
});


test("online reconnect preserves actual pending native check instead of claiming idle",async()=>{
 const f=fixture(),plan=deferred();f.updateResponse(()=>plan.promise);
 const first=f.api.check();await tick();assert.equal(f.phase(),"checking");assert.deepEqual(f.count(),[1,1]);
 f.setOnline(false);assert.equal(f.phase(),"offline");
 f.setOnline(true);assert.equal(f.phase(),"checking");assert.equal(f.api.snapshot().busy,true);
 assert.equal(f.api.check(),first,"native check remains one flight");assert.deepEqual(f.count(),[1,1]);
 plan.resolve();await first;assert.equal(f.phase(),"unchanged");
 f.setOnline(false);f.setOnline(true);assert.equal(f.phase(),"idle","settled flight is not falsely marked busy");
 f.updateResponse(null);await f.api.check();assert.equal(f.phase(),"unchanged");assert.deepEqual(f.count(),[1,2]);
});
