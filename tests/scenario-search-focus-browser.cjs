"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await page.goto(base + "/scenarios.html", { waitUntil: "domcontentloaded" });
    const list = page.locator('#scn-list[data-catalog-state="ready"]');
    const search = list.getByRole("searchbox");
    const chains = list.locator('button[data-chains="1"]');
    const cards = list.locator('article.scn-card');
    const empty = list.getByText(/^По этому запросу ситуаций нет/);
    const active = locator => locator.evaluate(e => e === document.activeElement && e.matches(":focus-visible"));
    const detached = old => page.waitForFunction(e => !e.isConnected, old);
    await cards.first().waitFor();

    const typed = "qa-no-match-focus-47";
    const originalField = await search.elementHandle();
    await search.focus();
    await page.keyboard.insertText(typed);
    await page.keyboard.press("Tab");
    assert.ok(await active(chains), "Tab reached Chains before the queued render");
    await detached(originalField);
    await empty.waitFor();
    assert.ok(await active(chains), "debounced search must not steal focus from the Chains button");
    await page.keyboard.press("Shift+Tab");
    assert.ok(await active(search), "Shift+Tab returns to the search");
    assert.equal(await search.inputValue(), typed);

    const caretField = await search.elementHandle();
    await search.evaluate(e => {
      e.value = "qa-caret-focus-47";
      e.setSelectionRange(2, 8, "backward");
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await detached(caretField);
    assert.ok(await active(search));
    assert.deepEqual(await search.evaluate(e => [e.selectionStart, e.selectionEnd, e.selectionDirection]),
      [2, 8, "backward"], "debounce retains existing search selection");
    assert.equal(await search.inputValue(), "qa-caret-focus-47");

    async function moveBeforeRender(destination, value) {
      const field = await search.elementHandle();
      await search.fill(value);
      await destination.focus();
      assert.ok(await active(destination), "verified move happened before the debounce");
      await detached(field);
      assert.equal(await search.inputValue(), value);
    }
    const difficulty = list.locator('button[data-lvl="1"]');
    await moveBeforeRender(difficulty, "qa-no-match-level");
    assert.ok(await active(difficulty), "equivalent difficulty control stays focused");

    const topic = list.locator('button[data-topic="all"]');
    await moveBeforeRender(topic, "qa-no-match-topic");
    assert.ok(await active(topic), "equivalent topic control stays focused");

    await search.fill("");
    await cards.first().waitFor();
    const card = cards.first();
    const candidate = card.locator("button[data-open]");
    const id = await candidate.getAttribute("data-open");
    assert.match(id, /^[a-z0-9-]+$/);
    const title = (await card.getByRole("heading").first().textContent()).trim();
    assert.ok(title.length > 0 && title.length <= 120);
    const caseButton = list.locator('button[data-open="' + id + '"]');
    await moveBeforeRender(caseButton, title);
    assert.ok(await active(caseButton), "same card button, not its thumbnail, stays focused");

    await moveBeforeRender(caseButton, "qa-no-match-disappeared");
    await empty.waitFor();
    assert.equal(await caseButton.count(), 0);
    assert.ok(await active(search), "if a focused card disappears, fallback goes to search");

    const outside = page.locator(".topbar a.brand");
    await moveBeforeRender(outside, "qa-no-match-external");
    assert.ok(await active(outside), "an unrelated focus target is not moved");
    assert.deepEqual(errors, []);
    console.log("Scenario search focus: keyboard Tab-away, caret, difficulty/topic, surviving/missing case and outside focus passed.");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try { await check(browser); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
