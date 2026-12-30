"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
require("../js/classroom-core.js");

const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const press = async (p, selector) => {
  await p.locator(selector).focus();
  await p.keyboard.press("Enter");
};
const active = p => p.evaluate(() => document.activeElement.id);
const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const saved = p => p.evaluate(() => ["pp-progress-v1", "pp-adaptive-learning-v1", "pp-progress-consent"]
  .map(k => localStorage.getItem(k)));

async function exercise(browser, lang, label, width) {
  const ctx = await browser.newContext({serviceWorkers:"block", reducedMotion:"reduce", viewport:{width,height:800}});
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.addInitScript(lang => {
    localStorage.setItem("pp-lang", lang);
    window.completions = [];
    document.addEventListener("pp:test-complete", e => window.completions.push(e.detail));
  }, lang);
  const consent = lang === "ru";
  if (consent) {
    await p.goto(base + "/progress.html");
    await p.locator("#pp-consent-toggle").check();
    await p.waitForFunction(() => localStorage.getItem("pp-progress-consent") === "1");
  }
  // Withhold the first bank index until a real frame has painted. Loading
  // must not expose a shuffle option that later jumps past the diagnostics.
  let release, arrived;
  const gate = new Promise(r => { release = r; });
  const held = new Promise(r => { arrived = r; });
  await p.route("**/tests/index.json*", async route => {
    arrived();
    await gate;
    await route.continue();
  });
  await p.goto(base + "/tests.html?mix=810-3-2-0");
  await held;
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.ok(await p.locator("#quiz-loading").isVisible());
  assert.equal(await p.locator("#q-random").isVisible(), false);
  assert.equal(await p.locator("#quick-practice").count(), 0);
  release();
  const quick = p.locator("#quick-practice");
  await quick.waitFor();
  assert.equal(await quick.innerText(), label);
  assert.equal(await p.locator("[data-test]").count(), 21);
  assert.ok(await fits(p));
  const setup = () => p.evaluate(() => [
    ...["amount","mode","difficulty"].map(id => document.getElementById(id).value),
    ...Array.from(document.querySelectorAll("#pick-list input:checked"), x => x.value)
  ]);
  assert.deepEqual(await setup(), ["2","0","3","5","12"]);
  const initial = await saved(p);
  await press(p, "#quick-practice");
  for (let i=0; i<5; i++) {
    await p.locator("#question").waitFor();
    assert.ok(await fits(p), "question fits " + lang);
    if (await p.locator("#q-input").count()) await p.fill("#q-input", "QA");
    else await p.locator(".q-opt input").first().check();
    await press(p, "#q-next");
    assert.ok(await p.locator("#feedback strong").isVisible());
    assert.equal(await p.evaluate(() => window.completions.length), 0);
    await press(p, "#q-next");
  }
  await p.locator("#r-export").waitFor();
  await p.waitForFunction(() => PP_PROGRESS.pending() === 0);
  const done = await p.evaluate(() => window.completions);
  assert.equal(done.length, 1);
  assert.equal(done[0].file, "mixed.json");
  assert.equal(done[0].mix, "ffff-0-5-1");
  assert.equal(done[0].total, 5);
  assert.equal(new Set(done[0].topicResults.map(t => t.id)).size, 5);
  assert.ok(done[0].topicResults.every(t => t.total === 1));
  assert.ok(await fits(p), "results fit " + lang);
  const [file] = await Promise.all([p.waitForEvent("download"),press(p,"#r-export")]);
  const report = global.PP_CLASSROOM_CORE.parseQuizResult(fs.readFileSync(await file.path(), "utf8"));
  assert.equal(report.total, 5);
  assert.equal(report.score, done[0].score);
  const scored = await saved(p);
  if (consent) {
    const attempts = JSON.parse(scored[1]).attempts;
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].mix, "ffff-0-5-1");
  } else assert.deepEqual(scored, initial);

  await press(p, "#redraw");
  assert.match(await p.locator(".q-count").innerText(), /5/);
  const exit = async () => {
    p.once("dialog", d => d.accept());
    await press(p,"#quit");
    await quick.waitFor();
  };
  await exit();
  assert.equal(await active(p), "quick-practice");
  assert.deepEqual(await setup(), ["2","0","3","5","12"]);
  await press(p, "#ready-test-3");
  await exit();
  assert.equal(await active(p), "ready-test-3");
  assert.equal(await p.evaluate(() => window.completions.length), 1);
  assert.deepEqual(await saved(p), scored);
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log("PASS", lang, width, "delayed load, 5 topics, feedback, export, consent, redraw, focus and preserved builder");
}
(async () => {
  const browser = await chromium.launch({headless:true, args:["--no-sandbox"]});
  try {
    for (const [lang,label,width] of [["ru","Начать тренировку",320],["en","Start practice",390],["zh","开始练习",1365]]) {
      await exercise(browser,lang,label,width);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
