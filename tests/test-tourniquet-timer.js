"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "js", "tools.js"), "utf8");
const KEY = "pp-tourniquet-start-v1";
const CHECKLIST_KEY = "pp-first-aid-checklist-v1";

function runtime(storageValues) {
  let now = 1_800_000_000_000;
  let nextTimer = 1;
  const intervals = new Map();
  const elements = Object.create(null);
  const checklist = ["1", "2", "3"].map(id => ({ checked: false, getAttribute(name) { return name === "data-check" ? id : null; }, addEventListener(type, fn) { this.change = fn; }, closest() { return null; } }));
  const values = new Map(Object.entries(storageValues || {}));
  const listeners = Object.create(null);
  const writes = [];

  function element(id) {
    if (!elements[id]) {
      const callbacks = Object.create(null);
      elements[id] = {
        id,
        textContent: "",
        className: "",
        style: {},
        attrs: {},
        handlers: callbacks,
        classList: {
          add(name) { this[name] = true; },
          remove(name) { delete this[name]; },
          toggle(name, on) { this[name] = !!on; }
        },
        addEventListener(type, fn) { (callbacks[type] || (callbacks[type] = [])).push(fn); },
        click(type) { (callbacks[type] || []).forEach(fn => fn({ type: type || "click" })); },
        setAttribute(name, value) { this.attrs[name] = value; },
        closest() { return null; }
      };
    }
    return elements[id];
  }

  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); writes.push([key, String(value)]); },
    removeItem(key) { values.delete(key); }
  };

  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }

  const document = {
    activeElement: null,
    getElementById: element,
    querySelectorAll(selector) { return selector === "#checklist input[type=checkbox]" ? checklist : []; },
    addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
    dispatch(type) { (listeners[type] || []).forEach(fn => fn({ type })); },
    createElement() { return element("created"); }
  };
  const window = {
    localStorage: storage,
    setInterval(fn, ms) { const id = nextTimer++; intervals.set(id, { fn, ms }); return id; },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(fn) { const id = nextTimer++; intervals.set(id, { fn, ms: 0 }); return id; },
    clearTimeout(id) { intervals.delete(id); },
    confirm() { return true; }
  };
  const context = {
    window, document, Date: FakeDate, Number, Math, Array, String, Object, JSON,
    console, setInterval: window.setInterval, clearInterval: window.clearInterval,
    setTimeout: window.setTimeout, clearTimeout: window.clearTimeout
  };
  vm.runInNewContext(source, context, { filename: "js/tools.js" });

  return {
    values, writes, intervals, elements, document, checklist,
    toggleCheck(index, checked) { checklist[index].checked = checked; checklist[index].change(); },
    resetChecklist() { (element("cl-reset").handlers.click || []).forEach(fn => fn({ type: "click" })); },
    advance(ms) { now += ms; },
    tick() { for (const timer of Array.from(intervals.values())) timer.fn(); },
    start() { (element("tq-start").handlers.click || []).forEach(fn => fn({ type: "click" })); },
    reset() { (element("tq-reset").handlers.click || []).forEach(fn => fn({ type: "click" })); }
  };
}

(function timerPersistsAndRestores() {
  const first = runtime();
  first.start();
  assert.ok(first.values.has(KEY), "starting the timer must persist its timestamp");
  const startedAt = Number(first.values.get(KEY));
  first.advance(125_000);
  first.tick();
  assert.equal(first.elements["tq-clock"].textContent, "02:05");

  const restored = runtime({ [KEY]: String(startedAt) });
  restored.tick();
  assert.equal(restored.elements["tq-clock"].textContent, "00:00",
    "restored clock uses the saved timestamp relative to the restored runtime clock");
  restored.advance(125_000);
  restored.tick();
  assert.equal(restored.elements["tq-clock"].textContent, "02:05",
    "elapsed time must be derived from the timestamp, not interval count");
  assert.equal(restored.elements["tq-start"].textContent, "Отметить заново");
  restored.reset();
  assert.equal(restored.values.has(KEY), false, "reset must remove persisted timestamp");
  assert.equal(restored.elements["tq-clock"].textContent, "00:00");
})();

(function invalidAndUnavailableStorageAreSafe() {
  const invalid = runtime({ [KEY]: "not-a-timestamp" });
  invalid.tick();
  assert.equal(invalid.elements["tq-clock"].textContent, "00:00");
  assert.equal(invalid.values.has(KEY), false, "invalid timestamp must be discarded");

  const brokenStorage = {
    getItem() { throw new Error("storage disabled"); },
    setItem() { throw new Error("quota exceeded"); },
    removeItem() { throw new Error("storage disabled"); }
  };
  const context = {
    window: {
      localStorage: brokenStorage,
      setInterval() { return 1; }, clearInterval() {},
      setTimeout() { return 1; }, clearTimeout() {}, confirm() { return true; }
    },
    document: {
      activeElement: null, getElementById() { return null; }, querySelectorAll() { return []; },
      addEventListener() {}, createElement() { return {}; }
    },
    Date, Number, Math, Array, String, Object, JSON, console
  };
  assert.doesNotThrow(() => vm.runInNewContext(source, context));
})();

(function checklistPersistsRestoresAndResets() {
  const first = runtime();
  first.toggleCheck(0, true);
  first.toggleCheck(2, true);
  assert.equal(first.values.get(CHECKLIST_KEY), '["1","3"]');
  const restored = runtime({ [CHECKLIST_KEY]: '["1","3","unknown",4]' });
  assert.deepEqual(restored.checklist.map(item => item.checked), [true, false, true]);
  restored.resetChecklist();
  assert.deepEqual(restored.checklist.map(item => item.checked), [false, false, false]);
  assert.equal(restored.values.get(CHECKLIST_KEY), "[]");
})();

(function checklistRejectsCorruptStorage() {
  const corrupt = runtime({ [CHECKLIST_KEY]: '{"unexpected":true}' });
  assert.deepEqual(corrupt.checklist.map(item => item.checked), [false, false, false]);
})();

console.log("Tool tests passed: tourniquet timer and checklist persistence, validation and reset.");
