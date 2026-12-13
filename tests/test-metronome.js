"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "js", "tools.js"), "utf8");

function createRuntime() {
  let now = 1_800_000_000_000;
  let nextId = 1;
  const timers = new Map();
  const elements = Object.create(null);
  const listeners = Object.create(null);

  function element(id) {
    if (!elements[id]) {
      const handlers = Object.create(null);
      let textValue = "";
      let textWrites = 0;
      elements[id] = {
        id, style: {}, attrs: {},
        get textContent() { return textValue; },
        set textContent(value) { textWrites += 1; textValue = String(value); },
        get textWriteCount() { return textWrites; },
        classList: {
          add(name) { this[name] = true; },
          remove(name) { delete this[name]; },
          toggle(name, value) { this[name] = !!value; }
        },
        addEventListener(type, fn) { (handlers[type] || (handlers[type] = [])).push(fn); },
        setAttribute(name, value) { this.attrs[name] = value; },
        closest() { return null; },
        click(type) { (handlers[type || "click"] || []).forEach(fn => fn({ type: type || "click" })); }
      };
    }
    return elements[id];
  }

  function addTimer(fn, delay, repeat) {
    const id = nextId++;
    timers.set(id, { fn, at: now + Math.max(0, Number(delay) || 0), repeat: repeat || 0 });
    return id;
  }
  function clearTimer(id) { timers.delete(id); }

  const document = {
    hidden: false,
    activeElement: null,
    getElementById: element,
    querySelectorAll() { return []; },
    addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
    dispatch(type) { (listeners[type] || []).forEach(fn => fn({ type })); }
  };
  const values = new Map();
  const window = {
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); }
    },
    setTimeout(fn, delay) { return addTimer(fn, delay, 0); },
    clearTimeout: clearTimer,
    setInterval(fn, delay) { return addTimer(fn, delay, Math.max(1, Number(delay) || 1)); },
    clearInterval: clearTimer
  };
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const context = {
    window, document, Date: FakeDate, Number, Math, Array, String, Object, JSON, console,
    setTimeout: window.setTimeout, clearTimeout: window.clearTimeout,
    setInterval: window.setInterval, clearInterval: window.clearInterval
  };
  vm.runInNewContext(source, context, { filename: "js/tools.js" });

  return {
    document, elements, timers,
    advance(ms) {
      const end = now + ms;
      let guard = 0;
      while (guard++ < 1000) {
        let dueId = null;
        let due = null;
        for (const [id, timer] of timers) {
          if (timer.at <= end && (!due || timer.at < due.at)) {
            dueId = id;
            due = timer;
          }
        }
        if (!due) break;
        now = due.at;
        if (due.repeat) due.at += due.repeat;
        else timers.delete(dueId);
        due.fn();
      }
      assert.ok(guard < 1000, "timer loop must remain bounded");
      now = end;
    },
    visibility(hidden) {
      document.hidden = hidden;
      document.dispatch("visibilitychange");
    },
    start() { element("met-start").click(); },
    reset() { element("met-reset").click(); },
    textWriteCount(id) { return element(id).textWriteCount; }
  };
}

(function cadencePausesAndResumesWithoutCatchUp() {
  const app = createRuntime();
  const beat = Math.round(60000 / 110);

  app.start();
  assert.equal(app.elements["met-count"].textContent, "1", "first beat is immediate");
  app.advance(beat);
  assert.equal(app.elements["met-count"].textContent, "2");
  const stateWrites = app.textWriteCount("met-state");
  const phaseWrites = app.textWriteCount("met-phase");
  app.advance(beat);
  assert.equal(app.textWriteCount("met-state"), stateWrites, "live status must not announce on every beat");
  assert.equal(app.textWriteCount("met-phase"), phaseWrites, "live phase must not announce on every beat");

  app.visibility(true);
  assert.match(app.elements["met-state"].textContent, /Пауза|Paused/);
  app.advance(5000);
  assert.equal(app.elements["met-count"].textContent, "2", "hidden tabs must not accumulate beats");

  app.visibility(false);
  app.advance(beat);
  assert.equal(app.elements["met-count"].textContent, "3", "cadence resumes from the current count");
})();

(function breathingPauseSurvivesBackgrounding() {
  const app = createRuntime();
  const beat = Math.round(60000 / 110);

  app.start();
  app.advance(29 * beat);
  assert.equal(app.elements["met-count"].textContent, "30");
  assert.equal(app.elements["met-phase"].textContent, "2 вдоха");

  app.visibility(true);
  app.advance(5000);
  assert.equal(app.elements["met-count"].textContent, "30");
  app.visibility(false);
  app.advance(beat);
  assert.equal(app.elements["met-count"].textContent, "31",
    "after the breathing interval elapsed in background, the next beat resumes without a burst");
})();

(function pauseAndResetCancelScheduledBeats() {
  const app = createRuntime();
  app.start();
  app.advance(100);
  app.elements["met-start"].click();
  app.advance(5000);
  assert.equal(app.elements["met-count"].textContent, "1", "manual pause cancels the pending beat");

  app.elements["met-start"].click();
  app.advance(100);
  app.reset();
  app.advance(5000);
  assert.equal(app.elements["met-count"].textContent, "0", "reset clears the count and pending timers");
})();

console.log("Metronome tests passed: cadence, hidden-tab pause/resume, breathing pause, manual pause and reset.");
