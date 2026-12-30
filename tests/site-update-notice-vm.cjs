"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {webcrypto}=require("node:crypto"),{test}=require("node:test");
const source=fs.readFileSync(path.join(__dirname,"../js/site-trust.js"),"utf8");
function fixture({hasController=true,bodyReady=true,framed=false,lang="ru",temporary=false,activeExercise=false}={}){
 const nodes=new Map(),events={},swEvents={},winEvents={},values=new Map([
  ["pp-classroom-v1",'{"synthetic":"untouched"}'],["pp-progress-v1",'{"xp":12}'],["pp-lang",lang]
 ]),writes=[];
 let reloads=0,confirms=0,permit=false;
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes.push([k,v]);values.set(k,v)},removeItem:k=>{writes.push([k,null]);values.delete(k)}};
 function element(tag){
  return {tag,children:[],attrs:{},events:{},textContent:"",style:{},
   append(...children){this.children.push(...children);this.firstChild=this.children[0]},
   setAttribute(k,v){this.attrs[k]=v},
   addEventListener(k,fn){(this.events[k]??=[]).push(fn)},
   click(){for(const fn of this.events.click||[])fn()}};
 }
 const body={prepend(node){nodes.set(node.id,node)}};
 const document={body:bodyReady?body:null,documentElement:{style:{}},getElementById:id=>nodes.get(id)||null,
  createElement:element,createTextNode:nodeValue=>({nodeValue}),querySelector:()=>activeExercise?{}:null,
  addEventListener(k,fn){(events[k]??=[]).push(fn)}};
 const window={isSecureContext:true,PP:{getLang:()=>lang},addEventListener(k,fn){winEvents[k]=fn},
  dispatchEvent(){},confirm(){confirms++;return permit;},
  PP_CLASSROOM_APP:{isTemporary:()=>temporary,getState:()=>({sessions:[{id:"synthetic"}]})}};
 window.self=window;window.top=framed?{}:window;
 const navigator={serviceWorker:{controller:hasController?{id:"prior"}:null,addEventListener(k,fn){swEvents[k]=fn}}};
 const location=new URL("http://127.0.0.1:4173/index.html");location.reload=()=>reloads++;
 class Event{constructor(type){this.type=type}}
 vm.runInNewContext(source,{window,document,navigator,location,URL,localStorage:storage,sessionStorage:storage,Event,crypto:webcrypto,
  fetch(){assert.fail("Notice must not fetch or trust new bytes")},setTimeout(){},matchMedia(){return {matches:true}}});
 const snapshot=()=>({reloads,confirms,writes:[...writes],values:Object.fromEntries(values)});
 return {window,document,navigator,notice:()=>nodes.get("site-update-notice"),
  snapshot,recovery:()=>nodes.get("site-recovery-notice"),change(controller){navigator.serviceWorker.controller=controller;swEvents.controllerchange()},
  ready(){document.body=body;for(const f of events.DOMContentLoaded||[])f()},
  locale(next){lang=next;for(const f of events["pp:knowledge-locale"]||[])f()},
  allow(){permit=true},failAsset(){winEvents.error({target:{integrity:"fixture"}})}};
}
test("first installation does not announce an update; actual later controller creates one accessible notice",()=>{
 const f=fixture({hasController:false});
 const first={id:"first"},second={id:"second"};f.change(first);assert.equal(f.notice(),undefined);
 f.change(first);assert.equal(f.notice(),undefined);
 const before=f.snapshot();
 f.change(second);const n=f.notice();assert.ok(n);
 assert.equal(n.tag,"aside");assert.equal(n.attrs["aria-label"],"Обновление сайта");
 assert.equal(n.children[0].attrs.role,"status");assert.match(n.children[0].textContent,/Новая версия/);
 assert.equal(n.children[1].tag,"button");assert.equal(n.children[1].type,"button");
 f.change({id:"third"});assert.equal(f.notice(),n);
 assert.deepEqual(f.snapshot(),before,"No writes, removals, confirmation or automatic reload from update event");
});
test("only an explicit click can request reload; cancellation preserves data and language follows locale",()=>{
 const f=fixture({temporary:true,activeExercise:true,lang:"en"});
 f.change({id:"updated"});
 const n=f.notice();assert.match(n.children[0].textContent,/new site version/);
 n.children[1].click();assert.equal(f.snapshot().confirms,1);assert.equal(f.snapshot().reloads,0);
 f.locale("zh");assert.equal(n.children[1].textContent,"刷新页面");
 f.allow();n.children[1].click();assert.equal(f.snapshot().confirms,2);assert.equal(f.snapshot().reloads,1);
 assert.deepEqual(f.snapshot().writes,[]);assert.equal(f.snapshot().values["pp-classroom-v1"],'{"synthetic":"untouched"}');
});
test("early controller event waits for body and a framed copy cannot show trusted update UI",()=>{
 const early=fixture({bodyReady:false});early.change({id:"updated"});assert.equal(early.notice(),undefined);
 early.ready();assert.ok(early.notice());assert.equal(early.snapshot().reloads,0);
 const framed=fixture({framed:true});framed.change({id:"updated"});assert.equal(framed.notice(),undefined);
});
test("old asset failure remains fail-closed and does not reload temporary records",async()=>{
 const f=fixture({temporary:true});
 f.failAsset();f.change({id:"updated"});
 assert.ok(f.notice());assert.equal(f.window.PP_TRUST.sensitive,false);
 await assert.rejects(f.window.PP_TRUST.authorize(),/Release integrity check failed/);
 assert.equal(f.snapshot().reloads,0);assert.deepEqual(f.snapshot().writes,[]);
 assert.match(f.document.getElementById("trust-alert").firstChild.nodeValue,/резервную копию JSON/);
});

test("actual upgrade after asset failure never auto-reloads an ordinary unguarded draft",async()=>{
 const f=fixture();
 f.failAsset();f.change({id:"new"});
 assert.ok(f.notice());assert.equal(f.snapshot().reloads,0);
 assert.deepEqual(f.snapshot().writes,[]);
 assert.equal(f.window.PP_TRUST.sensitive,false);
 await assert.rejects(f.window.PP_TRUST.authorize(),/Release integrity check failed/);
 assert.match(f.document.getElementById("trust-alert").firstChild.nodeValue,/Не вводите ключи/);
});

test("initial controller after asset failure gives truthful recovery, preserves drafts and requires explicit reload",async()=>{
 const f=fixture({hasController:false,lang:"en"});
 f.failAsset();const before=f.snapshot();f.change({id:"first"});
 assert.equal(f.notice(),undefined);const notice=f.recovery();assert.ok(notice);
 assert.equal(notice.attrs["aria-label"],"Page recovery");
 assert.match(notice.children[0].textContent,/prepared an offline copy/);
 assert.doesNotMatch(notice.children[0].textContent,/new site version/);
 assert.deepEqual(f.snapshot(),before);assert.equal(f.window.PP_TRUST.sensitive,false);
 await assert.rejects(f.window.PP_TRUST.authorize(),/Release integrity check failed/);
 notice.children[1].click();assert.equal(f.snapshot().reloads,0);assert.equal(f.snapshot().confirms,1);
 f.locale("zh");assert.equal(notice.attrs["aria-label"],"页面恢复");
 f.allow();notice.children[1].click();assert.equal(f.snapshot().reloads,1);assert.equal(f.snapshot().confirms,2);
 assert.deepEqual(f.snapshot().writes,[]);
});
