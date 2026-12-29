'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),W=require('../lab/classroom/workshop-core.js');
const ticket='0123456789abcdef0123456789abcdef',other='0123456789abcdef0123456789abcdea';
const setup=W.gatePrepare('K7ABC1',ticket,3,4),blank=()=>W.gateBlank(setup.session,setup);
const put=(g,r,ready,size)=>W.gatePut(g,W.gatePacket(g,r,ready,size)).state;
test('prepared assignment validates exact scenario, fields, size and code',()=>{
 assert.deepEqual(W.gateSetup(setup),setup);
 for(const x of [{...setup,scenario:'BAD'},{...setup,schema:'other'},{...setup,sizeA:0},{...setup,ticket:'x'},{...setup,unwanted:true}])assert.throws(()=>W.gateSetup(x));
 assert.throws(()=>W.gateBlank('K7ABC2',setup));
});
test('prepared rooms compare fixed size at every stage, reject foreign assignment and legacy packet',()=>{
 let g=blank();const p=W.gatePacket(g,'A',3,3);
 assert.throws(()=>W.gatePut(g,{...p,ticket:other}));assert.throws(()=>W.gatePut(g,{...p,session:'K7ABC2'}));
 assert.throws(()=>W.gatePut(g,{...p,scenario:'ST-K7-v0'}));
 assert.throws(()=>W.gatePut(g,W.gatePacket(W.gateBlank('K7ABC1'),'A',3,3)));
 assert.throws(()=>W.gatePut(g,{...p,size:2,ready:2}));
 assert.throws(()=>W.gatePacket(g,'A',2,2));
 g=W.gatePut(g,p).state;assert.equal(W.gatePut(g,p).status,'duplicate');
 g=put(g,'B',4,4);assert.equal(W.gateInfo(g).stage,2);
 assert.throws(()=>W.gatePacket(g,'B',3,3));assert.throws(()=>W.gatePut(g,{...p,stage:3}));
 assert.equal(W.gateInfo(g).stage,2);
 for(let i=2;i<=4;i++){g=put(g,'A',3,3);g=put(g,'B',4,4)}
 assert.equal(W.gateInfo(g).done,true);assert.deepEqual(W.gateValidate(JSON.parse(JSON.stringify(g))),g);
});
test('legacy session remains compatible but cannot mix prepared readiness packets; wrong restored setup rejected',()=>{
 let old=W.gateBlank('K7ABC1');
 assert.throws(()=>W.gatePut(old,W.gatePacket(blank(),'A',3,3)));
 old=put(old,'A',1,2);assert.deepEqual(W.gateValidate(old),old);
 const g=put(blank(),'A',1,3);
 assert.throws(()=>W.gateValidate({...g,setup:{...setup,ticket:other}}));
 assert.throws(()=>W.gateValidate({...g,setup:{...setup,sizeA:4}}));
 assert.equal(g.packets[0].size,3);
});
test('live snapshot recovery retains completed intervals; open timers cannot claim a completed result',()=>{
 let w=W.liveWait(W.blankWait(),'before','start',0);
 w=W.liveWait(w,'before','begin',10,{role:'R1',needs:'R2',necessary:'no'});
 w=W.liveWait(w,'before','end',20,{role:'R1'});
 w=W.liveWait(w,'before','begin',25,{role:'R2',needs:'R3',necessary:'unknown'});
 const snapshot=W.waitSnapshot(w),restored=W.waitImport({...snapshot,comparison:{falseClaim:true},replay:{falseClaim:true}});
 assert.equal(restored.before.interrupted,true);assert.equal(restored.before.elapsed,25);assert.deepEqual(restored.before.active,[]);assert.equal(restored.before.intervals.length,1);assert.equal(W.waitResult(restored).before,null);
 assert.throws(()=>W.liveWait(restored,'before','close',30));assert.throws(()=>W.waitImport({...snapshot,scope:'physical'}));
 assert.throws(()=>W.waitRecover({...w,before:{...w.before,interrupted:true}}));
 const closed=W.liveWait(W.liveWait(W.blankWait(),'before','start',0),'before','close',100,{zero:true});
 assert.deepEqual(W.waitImport(W.waitSnapshot(closed)),closed);
});
test('unchanged local submissions reuse the same revision, while edited readiness increments it',()=>{
 for(const initial of [W.gateBlank('K7ABC1'),blank()]){
  const p=W.gatePacket(initial,'A',1,3),g=W.gatePut(initial,p).state;
  assert.deepEqual(W.gatePacket(g,'A',1,3),p);
  const again=W.gatePut(g,W.gatePacket(g,'A',1,3));assert.equal(again.status,'duplicate');assert.deepEqual(again.state,g);
  assert.equal(W.gatePacket(g,'A',2,3).revision,2);
 }
});
test('prepared mismatch explanations name the wrong code, version, assignment, room or expected size',()=>{
 const g=blank(),p=W.gatePacket(g,'B',4,4);
 for(const [candidate,message] of [[{...p,room:'C'},/Комната должна быть A или B/],[{...p,schema:'foreign'},/Неизвестная версия пакета/],[{...p,scenario:'ST-K7-v0'},/нужна ST-K7-v1/],[{...p,session:'K7ABC2'},/Другой код/],[{...p,ticket:other},/Другое назначение/],[{...p,size:3,ready:3},/ожидается 4, в пакете 3/]])assert.throws(()=>W.gatePut(g,candidate),message);
 assert.throws(()=>W.gatePut(g,W.gatePacket(W.gateBlank('K7ABC1'),'B',4,4)),/нужен пакет готовности V2/);
 assert.deepEqual(g,blank());
});
