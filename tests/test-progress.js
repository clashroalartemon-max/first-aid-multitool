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
    requestAnimationFrame(callback) { callback(); },
    setTimeout() { return 1; },
    clearTimeout() {},
    console
  };
  vm.runInNewContext(source, context, { filename: "js/progress.js" });
  return { api: context.window.PP_PROGRESS, values, writes, document };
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
  assert.equal(runtime.api.get().enabled, false, "orphan saved data must not be overwritten merely by consent toggle");
  assert.equal(runtime.values.get("pp-progress-v1"), JSON.stringify({xp:999}));
  runtime.api.reset(); // explicit user-selected reset before enabling a fresh history
  assert.equal(runtime.values.has("pp-progress-v1"),false);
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

(function corruptOrRevokedDoesNotWrite(){
 const damaged=createRuntime({"pp-progress-consent":"1","pp-progress-v1":"{broken"});
 event(damaged,"pp:test-complete",{file:"test-01-obiazannosti.json",score:8,total:10});
 assert.equal(damaged.values.get("pp-progress-v1"),"{broken");assert.equal(damaged.api.get().storageBlocked,true);assert.equal(damaged.writes.length,0);
 const stale=createRuntime({"pp-progress-consent":"1"});stale.values.delete("pp-progress-consent");
 event(stale,"pp:test-complete",{file:"test-01-obiazannosti.json",score:8,total:10});
 assert.equal(stale.values.has("pp-progress-v1"),false);assert.equal(stale.api.enabled(),false);
 const merged=createRuntime({"pp-progress-consent":"1"});
 event(merged,"pp:test-complete",{file:"test-01-obiazannosti.json",score:8,total:10});
 const first=merged.values.get("pp-progress-v1");
 const second=createRuntime({"pp-progress-consent":"1","pp-progress-v1":first});
 event(second,"pp:test-complete",{file:"test-02-algoritm.json",score:8,total:10});merged.values.set("pp-progress-v1",second.values.get("pp-progress-v1"));
 event(merged,"pp:test-complete",{file:"test-03-slr-and.json",score:8,total:10});
 assert.equal(Object.keys(JSON.parse(merged.values.get("pp-progress-v1")).tests).length,3);
 console.log("Progress recovery: malformed bytes, revoked consent and fresh cross-tab state retained.");
})();
