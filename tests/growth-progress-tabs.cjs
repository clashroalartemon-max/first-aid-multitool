'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/progress.js'),'utf8');
const KEY='pp-progress-v1',CONSENT='pp-progress-consent',GEN='pp-progress-generation-v1';
const shared=new Map(), tabs=[];
let intercept=null, blocked=false, readDenied=false;
function createTab(){
 const listeners={},events={};
 const storage={
  getItem(k){if(readDenied)throw Error("read denied");return shared.has(k)?shared.get(k):null},
  setItem(k,v){if(blocked)throw Error("write denied");if(intercept)intercept(k,v);shared.set(k,String(v))},
  removeItem(k){if(blocked)throw Error("write denied");shared.delete(k)}
 };
 const window={addEventListener(name,fn){(listeners[name]??=[]).push(fn)}};
 const document={body:{appendChild(){}},addEventListener(name,fn){(events[name]??=[]).push(fn)},
  dispatchEvent(e){for(const f of events[e.type]||[])f(e);return true},
  createElement(){return{setAttribute(){},classList:{add(){},remove(){}},remove(){}}}};
 function CustomEvent(type,opts){this.type=type;this.detail=opts?.detail}
 const c={window,document,localStorage:storage,CustomEvent,requestAnimationFrame(fn){fn()},setTimeout(){},console};
 vm.runInNewContext(source,c);
 const t={api:window.PP_PROGRESS,complete(id){document.dispatchEvent({type:'pp:scenario-complete',detail:{id,total:1,correct:1}})},
  notify(key){for(const fn of listeners.storage||[])fn({key})}};
 tabs.push(t);return t;
}
const saved=()=>JSON.parse(shared.get(KEY)||'null');
const a=createTab(), b=createTab();
a.complete('s001');assert.equal(shared.has(KEY),false);assert.equal(shared.has(GEN),false);
a.api.setEnabled(true);assert.equal(shared.get(CONSENT),'1');assert.ok(shared.get(GEN));assert.equal(saved().xp,3);
b.complete('s002');assert.equal(saved().xp,6);assert.deepEqual(Object.keys(saved().scn.completed),['s001','s002']);
a.complete('s002');assert.equal(saved().xp,6); // actual duplicate across previously-open tabs
const oldGeneration=shared.get(GEN);a.api.reset();assert.notEqual(shared.get(GEN),oldGeneration);assert.equal(saved().xp,0);
b.complete('s003');assert.equal(saved().xp,3);assert.deepEqual(Object.keys(saved().scn.completed),['s003']);
a.api.setEnabled(false);assert.equal(shared.has(CONSENT),false);assert.equal(shared.has(KEY),false);assert.equal(shared.has(GEN),false);
b.complete('s004');assert.equal(shared.has(KEY),false);assert.equal(b.api.enabled(),false);assert.equal(b.api.get().xp,3);
const c=createTab();assert.equal(c.api.get().xp,0);
c.api.setEnabled(true);assert.equal(saved().xp,0);assert.notEqual(shared.get(GEN),oldGeneration);
a.notify(CONSENT);assert.equal(a.api.get().enabled,true);a.complete('s005');assert.equal(saved().xp,3);
// Simulated storage interleaving: other document revokes between guard and write.
intercept=(key)=>{if(key===KEY){intercept=null;shared.delete(CONSENT);shared.delete(GEN);shared.delete(KEY)}};
a.complete('s006');assert.equal(shared.has(KEY),false);assert.equal(a.api.enabled(),false);
// Reset between the write guard and the write itself: stale generation cannot remain.
c.api.setEnabled(true);
intercept=(key)=>{if(key===KEY){intercept=null;shared.set(GEN,'new-reset-epoch');shared.delete(KEY)}};
c.complete('s007');assert.equal(shared.has(KEY),false);assert.equal(c.api.get().xp,0);
c.complete('s008');assert.deepEqual(Object.keys(saved().scn.completed),['s008']);
// A stale/corrupt journal for another generation is not restored.
shared.set(KEY,JSON.stringify({...saved(),generation:'other-old-generation',xp:99999}));
assert.equal(createTab().api.get().xp,0);
// Legacy journals without an epoch remain compatible only if no epoch exists.
shared.clear();shared.set(CONSENT,'1');shared.set(KEY,JSON.stringify({xp:12}));
assert.equal(createTab().api.get().xp,12);
shared.set(GEN,'new-epoch');assert.equal(createTab().api.get().xp,0);
// Write-denied and read-denied modes must not write misleading progress.
shared.clear();blocked=true;const privateTab=createTab();privateTab.api.setEnabled(true);
assert.equal(privateTab.api.enabled(),false);privateTab.complete('s009');assert.equal(shared.size,0);
blocked=false;readDenied=true;privateTab.complete('s010');assert.equal(shared.size,0);
console.log('Growth progress tabs: no-consent ephemeral, explicit consent, sequential cross-tab merge/deduplication, reset boundary, revoked consent, re-enable, interleaving cleanup, stale generation rejection, legacy migration, storage denial passed.');
