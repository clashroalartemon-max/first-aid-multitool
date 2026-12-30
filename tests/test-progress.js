"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require("node:path").join(__dirname, "..", "js", "progress.js"), "utf8");

function createRuntime(initialStorage, options) {
  const values = new Map(Object.entries(initialStorage || {}));
  const events = Object.create(null);
  const writes = [];
  const storage = {
    getItem(key) {
      if (options && options.throwOnRead) throw new Error("storage blocked");
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      if (options && options.throwOnWrite) throw new Error("quota exceeded");
      values.set(key, String(value));
      writes.push([key, String(value)]);
    },
    removeItem(key) {
      if (options && options.throwOnWrite) throw new Error("storage blocked");
      values.delete(key);
    }
  };
  const body = { appendChild() {} };
  const document = {
    body,
    addEventListener(name, callback) {
      (events[name] || (events[name] = [])).push(callback);
    },
    dispatchEvent(event) {
      (events[event.type] || []).forEach(callback => callback(event));
      return true;
    },
    createElement() {
      return {
        className: "",
        textContent: "",
        setAttribute() {},
        classList: { add() {}, remove() {} },
        remove() {}
      };
    }
  };
  class CustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init && init.detail;
    }
  }
  const context = {
    window: {},
    document,
    localStorage: storage,
    CustomEvent,
    Date,
    Number,
    Math,
    Object,
    Array,
    String,
    JSON,
    RegExp,
    URLSearchParams,
    requestAnimationFrame(callback) { callback(); },
    setTimeout() { return 1; },
    clearTimeout() {},
    console
  };
  vm.runInNewContext(source, context, { filename: "js/progress.js" });
  return { api: context.window.PP_PROGRESS, values, writes, document, storage, window: context.window };
}

function event(runtime, type, detail) {
  runtime.document.dispatchEvent({ type, detail });
}

(function consentAndPersistence() {
  const runtime = createRuntime({
    "pp-progress-consent": "0",
    "pp-progress-v1": JSON.stringify({ xp: 999 })
  });
  assert.equal(runtime.api.get().enabled, false);
  assert.equal(runtime.api.get().xp, 0, "data must not load without explicit consent");
  assert.equal(runtime.writes.length, 0, "initialization must not write progress");

  runtime.api.setEnabled(true);
  event(runtime, "pp:test-complete", {
    file: "test-01-obiazannosti.json", total: 10, score: 8, title: "Test"
  });
  assert.equal(runtime.api.get().enabled, true);
  assert.equal(runtime.api.get().xp, 26, "first test awards score-based XP and the 80% bonus");
  assert.equal(runtime.values.get("pp-progress-consent"), "1");
  const persisted = JSON.parse(runtime.values.get("pp-progress-v1"));
  assert.equal(persisted.xp, 26);

  const restored = createRuntime({
    "pp-progress-consent": "1",
    "pp-progress-generation-v1": runtime.values.get("pp-progress-generation-v1"),
    "pp-progress-v1": runtime.values.get("pp-progress-v1")
  });
  assert.equal(restored.api.get().xp, 26, "consented progress must survive reload");

  restored.api.setEnabled(false);
  assert.equal(restored.api.get().xp, 0);
  assert.equal(restored.values.has("pp-progress-consent"), false);
  assert.equal(restored.values.has("pp-progress-v1"), false);
})();

(function eventValidationAndDeduplication() {
  const runtime = createRuntime({ "pp-progress-consent": "1" });
  event(runtime, "pp:test-complete", {
    file: "../attacker.json", total: 10, score: 10
  });
  event(runtime, "pp:test-complete", {
    file: "test-01-obiazannosti.json", total: true, score: 1
  });
  assert.equal(runtime.api.get().xp, 0, "invalid test events must be ignored");

  event(runtime, "pp:test-complete", {
    file: "test-01-obiazannosti.json", total: 10, score: 5
  });
  const firstScore = runtime.api.get().xp;
  event(runtime, "pp:test-complete", {
    file: "test-01-obiazannosti.json", total: 10, score: 10
  });
  assert.equal(runtime.api.get().xp, firstScore, "retakes must not award first-attempt XP twice");
  assert.equal(runtime.api.get().tests["test-01-obiazannosti.json"], 100);

  event(runtime, "pp:scenario-complete", {
    id: "../../x", total: 3, correct: 3, chain: true
  });
  event(runtime, "pp:scenario-complete", {
    id: "s001", total: 3, correct: 3, chain: true
  });
  const afterScenario = runtime.api.get().xp;
  event(runtime, "pp:scenario-complete", {
    id: "s001", total: 3, correct: 3, chain: true
  });
  assert.equal(runtime.api.get().xp, afterScenario, "a completed scenario must not be farmed repeatedly");
  assert.equal(runtime.api.get().scn.done, 1);
})();

(function corruptedStorageIsSanitized() {
  const runtime = createRuntime({
    "pp-progress-consent": "1",
    "pp-progress-v1": JSON.stringify({
      xp: "999999",
      history: [{ t: 1, title: "<img src=x onerror=alert(1)>", xp: "50" }, null],
      tests: {
        "test-01-obiazannosti.json": 120,
        "unknown.json": 100
      },
      ach: { first_test: "yesterday", unknown: 123 },
      scn: {
        done: true,
        completed: {
          s001: 123,
          "../../evil": 456,
          s101: 789
        }
      }
    })
  });
  const state = runtime.api.get();
  assert.equal(state.xp, 0, "non-numeric XP must be discarded");
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].xp, 0);
  assert.equal(state.tests["test-01-obiazannosti.json"], undefined);
  assert.equal(state.tests["unknown.json"], undefined);
  assert.equal(state.ach.first_test, undefined);
  assert.equal(state.scn.done, 0);
  assert.deepEqual(Object.keys(state.scn.completed), ["s001"]);
})();

(function storageFailuresDoNotCrash() {
  const runtime = createRuntime({}, { throwOnWrite: true });
  assert.doesNotThrow(() => runtime.api.setEnabled(true));
  assert.equal(runtime.api.get().enabled, false, "consent must remain disabled if it cannot be stored");
})();

console.log("Progress runtime tests passed: consent, persistence, validation, deduplication, sanitization and storage failures.");

(function zeroIsAnAttemptAndLastScoreDrivesReview() {
  const file = "test-02-algoritm.json";
  const runtime = createRuntime({"pp-progress-consent":"1"});
  for (const score of [0,10,5]) {
    event(runtime, "pp:test-complete", {file, score, total:10});
    assert.equal(runtime.api.get().xp,0);
    const saved = JSON.parse(runtime.values.get("pp-progress-v1"));
    assert.equal(saved.reviews[file].pct,score*10);
    assert.equal(saved.tests[file],score ? 100 : 0);
  }
  const restored = createRuntime(Object.fromEntries(runtime.values));
  const root = { querySelector() { return { addEventListener() {} }; } };
  restored.api.renderInto(root);
  assert.match(root.innerHTML,/Алгоритм<\/a> · 50% · дней до повтора — 1/);
})();

(function customTestRestoresSettings() {
  const runtime = createRuntime({"pp-progress-consent":"1"});
  event(runtime,"pp:test-complete",{file:"mixed.json",mix:"810-3-2-0",score:1,total:2});
  event(runtime,"pp:test-complete",{file:"topic-16.json",score:5,total:7});
  const restored = createRuntime(Object.fromEntries(runtime.values));
  const root = { querySelector() { return { addEventListener() {} }; } };
  restored.api.renderInto(root);
  assert.match(root.innerHTML,/tests\.html\?mix=810-3-2-0/);
  assert.match(root.innerHTML,/tests\.html\?set=21/);
})();

(function unreadableOrDamagedJournalMustNotBeReplaced(){
 const generation="existing-epoch",consent="pp-progress-consent",g="pp-progress-generation-v1",key="pp-progress-v1";
 const damaged='{"malformed"';
 const r=createRuntime({[consent]:"1",[g]:generation,[key]:damaged});
 event(r,"pp:scenario-complete",{id:"s031",correct:1,total:1});
 assert.equal(r.values.get(key),damaged);
 assert.equal(r.api.get().xp,0);
 const old=JSON.stringify({generation,xp:12});
 const x=createRuntime({[consent]:"1",[g]:generation,[key]:old});
 const get=x.storage.getItem;
 x.storage.getItem=function(k){if(k===consent)throw Error("consent read denied");return get.call(this,k);};
 x.api.setEnabled(true);
 event(x,"pp:scenario-complete",{id:"s031",correct:1,total:1});
 assert.equal(x.values.get(g),generation);
 assert.equal(x.values.get(key),old,"read denial must not imply absence or revoke data");
 x.storage.getItem=get;
 event(x,"pp:scenario-complete",{id:"s031",correct:1,total:1});
 assert.equal(JSON.parse(x.values.get(key)).xp,15,"reading again recovers prior progress");
 console.log("Progress corrupt/read-denied journal preservation and recovery passed.");
})();

(function legacyCustomReviewLinksAreHonest(){
 const r=createRuntime({"pp-progress-consent":"1"});
 for(const file of ["builder-09.json","course.json","mixed.json"])event(r,"pp:test-complete",{file,score:1,total:1});
 const root={querySelector(){return {addEventListener(){}};}};
 r.api.renderInto(root);
 assert.match(root.innerHTML,/tests\.html\?set=14/);
 assert.match(root.innerHTML,/tests\.html\?mix=ffff-0-32-0/);
 assert.match(root.innerHTML,/href="tests\.html">По темам/);
 assert.doesNotMatch(root.innerHTML,/tests\.html\?set=(?:2[2-9]|3\d)/);
 assert.match(root.innerHTML,/старые настройки не сохранены/);
 console.log("Legacy custom review links have valid destinations without claiming exact settings.");
})();

(function resetMustPhysicallyDeleteOldBytesOrWarn(){
 const consent="pp-progress-consent",gen="pp-progress-generation-v1",key="pp-progress-v1";
 const old=JSON.stringify({generation:"old",xp:20});
 const initial={[consent]:"1",[gen]:"old",[key]:old};
 const setup=()=>createRuntime(initial);
 const r=setup(),set=r.storage.setItem;
 r.storage.setItem=function(k,v){if(k===key)throw Error("blank write denied");return set.call(this,k,v);};
 r.api.reset();
 assert.notEqual(r.values.get(gen),"old");assert.equal(r.values.has(key),false);assert.equal(r.api.get().xp,0);assert.equal(r.api.get().enabled,true);
 const denied=setup(),set2=denied.storage.setItem,remove=denied.storage.removeItem;
 denied.storage.setItem=function(k,v){if(k===key)throw Error("blank write denied");return set2.call(this,k,v);};
 denied.storage.removeItem=function(k){if(k===key)throw Error("delete denied");return remove.call(this,k);};
 denied.api.reset();
 assert.equal(denied.values.get(key),old);assert.equal(denied.api.get().xp,0);
 const root={querySelector(){return {addEventListener(){}};}};
 denied.api.renderInto(root);assert.match(root.innerHTML,/Не удалось подтвердить удаление старого прогресса/);
 const recovered=createRuntime(Object.fromEntries(denied.values));
 recovered.api.renderInto(root);assert.match(root.innerHTML,/Не удалось подтвердить удаление старого прогресса/);
 recovered.api.reset();assert.equal(recovered.api.get().xp,0);assert.notEqual(recovered.values.get(key),old);
 // A newer writer's bytes are never removed by the fallback deletion.
 const newer=setup(),realSet=newer.storage.setItem;
 newer.storage.setItem=function(k,v){
  if(k===key){newer.values.set(key,JSON.stringify({generation:newer.values.get(gen),xp:99}));throw Error("concurrent change");}
  return realSet.call(this,k,v);
 };
 newer.api.reset();assert.equal(JSON.parse(newer.values.get(key)).xp,99);
 const orphan=createRuntime({[gen]:"old",[key]:old});
 assert.equal(orphan.values.has(key),false);assert.equal(orphan.values.has(gen),false);
 const unknown=createRuntime(initial,{throwOnRead:true});
 assert.equal(unknown.values.get(key),old);
 console.log("Core reset fallback exact deletion, deletion-denial warning on reopen, fresh value preservation and orphan cleanup passed.");
})();

(function snapshotChecksResetBeforeStorageEvent(){
 const gen="pp-progress-generation-v1",key="pp-progress-v1";
 const r=createRuntime({"pp-progress-consent":"1",[gen]:"old",[key]:JSON.stringify({generation:"old",xp:42})});
 assert.equal(r.api.get().xp,42);
 r.values.set(gen,"new");
 assert.equal(r.api.get().xp,0,"old generation cannot appear before a storage event");
 r.values.set(key,JSON.stringify({generation:"new",xp:5}));
 // An actual subsequent storage event or completion will refresh same epoch.
 event(r,"pp:scenario-complete",{id:"s031",correct:1,total:1});
 assert.equal(r.api.get().xp,8);
})();

(function clockRollbackRetainsReviewsAndUsesCompletionTime(){
 const key="pp-progress-v1",future=Date.now()+2*86400000;
 const oldReview={pct:100,at:future};
 const r=createRuntime({"pp-progress-consent":"1",[key]:JSON.stringify({reviews:{"test-02-algoritm.json":oldReview}})});
 const at=Date.now()-60*60*1000;
 event(r,"pp:scenario-complete",{id:"s031",correct:1,total:1,completedAt:at});
 let saved=JSON.parse(r.values.get(key));
 assert.deepEqual(saved.reviews["test-02-algoritm.json"],oldReview);
 assert.equal(saved.history[0].t,at);assert.equal(saved.scn.completed.s031,at);
 event(r,"pp:test-complete",{file:"topic-01.json",total:1,score:1,completedAt:at});
 saved=JSON.parse(r.values.get(key));assert.equal(saved.reviews["topic-01.json"].at,at);
 assert.deepEqual(saved.reviews["test-02-algoritm.json"],oldReview);
 const root={querySelector(){return {addEventListener(){}};}};
 r.api.renderInto(root);assert.match(root.innerHTML,/проверьте дату и время/);
 console.log("Core clock rollback review retention and event completion timestamp passed.");
})();

(function assignmentClassificationPrecedesOldUrl(){
 const r=createRuntime({"pp-progress-consent":"1"});
 r.window.location={search:"?learnerAssignment=1"};
 event(r,"pp:scenario-complete",{id:"s001",correct:1,total:1,assigned:true});
 event(r,"pp:scenario-complete",{id:"s002",correct:1,total:1});
 assert.equal(r.api.get().xp,0);
 assert.equal(r.values.has("pp-progress-v1"),false);
 event(r,"pp:scenario-complete",{id:"s001",correct:1,total:1,assigned:false});
 assert.equal(r.api.get().xp,3);assert.equal(r.api.get().scn.done,1);
 // Explicit true also protects transports without the assignment query.
 r.window.location.search="";
 event(r,"pp:scenario-complete",{id:"s002",correct:1,total:1,assigned:true});
 assert.equal(r.api.get().xp,3);
 console.log("Assignment event isolation and explicit independent practice after stale URL passed.");
})();

(function coreBackupValidation(){
 const rt=createRuntime({"pp-progress-consent":"1"}),at=Date.now()-1000;
 const data={format:"pp-core-private-backup",version:1,progress:{xp:3,history:[{t:at,type:"scenario",title:"Synthetic",xp:3}],ach:{first_scn:at,scn_perfect:at},tests:{},reviews:{},scn:{done:1,perfect:1,chains:0,completed:{s031:at}}}};
 const raw=JSON.stringify(data),parsed=rt.api.parsePrivateCoreBackup(raw);
 assert.equal(parsed.xp,3);assert.equal(parsed.scn.completed.s031,at);
 const bad=[raw.replace('"version":1','"version":1,"version":1'),raw.replace('"version":1','"version":2'),raw.replace('"version":1','"version":1,"generation":"foreign"'),raw.replace('"xp":3','"xp":0'),raw.replace('"done":1','"done":2'),raw.replace('"first_scn":','"xp_300":'),raw.replace("Synthetic","\\ud800"),raw.replace(String(at),String(Date.now()+86400000)),JSON.stringify({...data,progress:{...data.progress,history:[...data.progress.history,...data.progress.history]}})];
 bad.forEach(x=>assert.throws(()=>rt.api.parsePrivateCoreBackup(x)));
 assert.equal(rt.writes.length,0);
 console.log("Core private backup: strict canonical schema, bounds, duplicate/foreign generation/dates/malformed UTF-16/contradictory state rejected; parser read-only.");
})();
