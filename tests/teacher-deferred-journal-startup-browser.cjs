"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = new URL(process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173");
const origin = base.origin;
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Use an exact signed candidate on a loopback static server");
const route = new URL("teachers.html", base.href.replace(/\/?$/, "/")).href;
const keys = {
  consent: "pp-classroom-consent", journal: "pp-classroom-v1",
  board: "pp-live-classroom-v1", active: "pp-classroom-active"
};
const code = "QA-DEFER-01";
const timeline = "QA-DEFER-HYDRATION";
const warning = /не разрешил чтение данных журнала/i;
const falseSuccess = /^(?:Код участника добавлен|Занятие создано|(?:Резервная копия|Результат) импортирован|Журнал сохранён|(?:Журнал|Занятие) удалён|Пульт создан)/i;

async function fresh(browser) {
  const context = await browser.newContext({ locale: "ru-RU", serviceWorkers: "block" });
  await context.route(/^https?:\/\//, request =>
    new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  return context;
}

async function opened(page) {
  await page.goto(route, { waitUntil: "load" });
  await page.waitForFunction(() => window.PP_CLASSROOM_APP && window.PP_CLASSROOM_LIVE);
  const trust = page.locator('head > script[src^="js/site-trust.js"]');
  assert.equal(await trust.count(), 1);
  assert.equal(await trust.evaluate(script => script.defer || script.async), false, "head trust stays synchronous");
  const tail = await page.locator('body > script[src][defer]').evaluateAll(scripts =>
    scripts.map(script => ({ src: script.getAttribute("src"), async: script.async })));
  assert.equal(tail.length, 19, "teacher tail scripts are deferred");
  assert.ok(tail.every(({ src, async }) => src.startsWith("js/") && !async), "tail retains document order");
}

async function seedThroughUI(browser) {
  const context = await fresh(browser);
  try {
    const page = await context.newPage();
    await opened(page);
    await page.check("#pc-consent");
    await page.waitForFunction(keys=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem(keys.consent)==="1"&&Array.isArray(JSON.parse(localStorage.getItem(keys.journal)||"null")?.sessions),keys);
    await page.fill("#pc-group", "QA-DEFER");
    await page.fill("#pc-title", "Синтетическое занятие для проверки загрузки");
    await page.click("#pc-session-form button");
    await page.waitForFunction(keys=>{
      const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem(keys.journal)||"null")?.sessions.find(s=>s.id===id);
      return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="QA-DEFER"&&s.title==="Синтетическое занятие для проверки загрузки";
    },keys);
    const fixtureSession=await page.locator("#pc-session").inputValue();
    await page.fill("#pc-student-code", code);
    await page.click("#pc-student-form button");
    await page.waitForFunction(({keys,id,code})=>{
      const s=JSON.parse(localStorage.getItem(keys.journal)||"null")?.sessions.find(s=>s.id===id);
      return document.getElementById("pp-classroom").dataset.journalPending==="false"&&document.getElementById("pc-session").value===id&&s?.students.some(student=>student.code===code)&&document.querySelector("#pc-score-0-0");
    },{keys,id:fixtureSession,code});
    await page.selectOption("#pc-score-0-0", "2");
    await page.waitForFunction(({keys,id,code})=>{
      const s=JSON.parse(localStorage.getItem(keys.journal)||"null")?.sessions.find(s=>s.id===id);
      return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.students.find(student=>student.code===code)?.scores[0]===2&&document.querySelector("#pc-score-0-0")?.value==="2";
    },{keys,id:fixtureSession,code});
    await page.locator("#pc-live-create:enabled").waitFor();await page.click("#pc-live-create");
    await page.waitForFunction(({keys,id,code})=>JSON.parse(localStorage.getItem(keys.board)||"null")?.runs.some(run=>run.sessionId===id&&run.participants.some(student=>student.code===code)),{keys,id:fixtureSession,code});
    await page.fill('.pcl-event-form [name="event"]', timeline);
    await page.click(".pcl-event-form button");
    await page.getByText(timeline, { exact: true }).waitFor();
    const snapshot = await page.evaluate(keys =>
      Object.fromEntries(Object.entries(keys).map(([field, key]) => [field, localStorage.getItem(key)])), keys);
    assert.equal(snapshot.consent, "1");
    assert.ok(snapshot.active && snapshot.journal && snapshot.board, "Required fixture data must exist");
    return snapshot;
  } finally { await context.close(); }
}

async function check(browser, mode, seeded) {
  const context = await fresh(browser);
  try {
    await context.addInitScript(({ keys, mode, seeded, origin }) => {
      if (window !== top || location.origin !== origin) return;
      const get = Storage.prototype.getItem, set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
      const raw = key => get.call(localStorage, key);
      for (const [field, key] of Object.entries(keys)) {
        if (seeded[field] !== null) set.call(localStorage, key, seeded[field]);
      }
      const tracked = new Set([keys.consent, keys.journal, keys.board]);
      const operations = [];
      let denials = 0;
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && mode === "denied" && key === keys.journal) {
          denials++;
          throw new DOMException("Test journal read denial", "SecurityError");
        }
        return get.apply(this, arguments);
      };
      Storage.prototype.setItem = function (key) {
        if (this !== localStorage || !tracked.has(key)) return set.apply(this, arguments);
        const before = raw(key), answer = set.apply(this, arguments);
        if (before !== raw(key)) operations.push(key);
        return answer;
      };
      Storage.prototype.removeItem = function (key) {
        if (this !== localStorage || !tracked.has(key)) return remove.apply(this, arguments);
        const before = raw(key), answer = remove.apply(this, arguments);
        if (before !== raw(key)) operations.push(key);
        return answer;
      };
      window.__deferHydrationSnapshot = () => ({
        bytes: Object.fromEntries(Object.entries(keys).map(([field, key]) => [field, raw(key)])),
        mutations: operations.slice(), denials
      });
    }, { keys, mode, seeded, origin });

    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(7500);
    page.on("pageerror", error => errors.push(error.message));
    await opened(page);
    const status = await page.locator("#pc-status").textContent();
    const boardStatus = await page.locator("#pc-live-status").textContent();
    const visible = await page.locator("#pc-workspace").isVisible();
    const boardVisible = await page.locator("#pc-live-workspace").isVisible();
    const checked = await page.isChecked("#pc-consent");
    const observed = await page.evaluate(() => window.__deferHydrationSnapshot());
    assert.deepEqual(observed.bytes, seeded, "hydration must preserve all existing journal bytes");
    assert.deepEqual(observed.mutations, []);
    assert.deepEqual(errors, []);
    assert.doesNotMatch(status, falseSuccess, "hydrating/denied journal must not report a write");
    assert.doesNotMatch(boardStatus, falseSuccess, "hydrating/denied board must not report a write");
    if (mode === "ready") {
      assert.ok(visible && boardVisible && checked);
      assert.equal(await page.inputValue("#pc-session"), seeded.active);
      assert.equal(await page.inputValue("#pc-score-0-0"), "2");
      assert.match(await page.locator("#pc-roster").innerText(), new RegExp(code));
      await page.getByText(timeline, { exact: true }).waitFor();
      assert.equal(observed.denials, 0);
    } else {
      assert.ok(!visible && !boardVisible && !checked);
      if (mode === "denied") {
        assert.match(status, warning);
        assert.equal(await page.locator("#pc-status").getAttribute("data-state"), "error");
        assert.ok(await page.isDisabled("#pc-consent"));
        assert.ok(observed.denials > 0);
      } else {
        assert.ok(await page.locator("#pc-disabled").isVisible());
        assert.ok(await page.isEnabled("#pc-consent"));
        assert.equal(observed.denials, 0);
      }
    }
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const seeded = await seedThroughUI(browser);
    const empty = { consent: null, journal: null, board: null, active: null };
    for (const mode of ["off", "ready", "denied"]) {
      const fixture = mode === "off" ? empty : seeded;
      await check(browser, mode, fixture);
      console.log("Deferred teacher startup:", mode, "- no journal, board or consent bytes changed.");
    }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
