"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;
const journalMarkers = ["QA-JOURNAL-PRIVATE", "QA-COURSE-PRIVATE", "QA-STUDENT-PRIVATE"];

async function inspectPlan(page, minutes) {
  const title = "QA-LESSON-PRINT-" + minutes;
  const start = "QA-PRINT-START-" + minutes, end = "QA-PRINT-END-" + minutes;
  const description = [start, ...Array.from({ length: 10 }, (_, i) =>
    "Synthetic print row " + (i + 1) + ": ordinary classroom rehearsal text."), end].join("\n");
  assert.ok(description.length > 500 && description.length <= 700);
  await page.selectOption("#tl-duration", minutes);
  await page.fill("#tl-title", title);
  await page.getByRole("button", { name: "Собрать план", exact: true }).click();
  assert.match(await page.locator("#tl-total").textContent(), new RegExp(minutes + " / " + minutes));
  const field = page.locator(".tp-stage-card").first().getByRole("textbox", { name: "Описание этапа 1", exact: true });
  await field.fill(description);
  assert.equal(await field.inputValue(), description);

  const fieldScreen = await field.evaluate(el => ({ scrollHeight:el.scrollHeight, clientHeight:el.clientHeight, scrollTop:el.scrollTop }));
  const button = page.getByRole("button", { name: "Печать плана", exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__qaPrintFlags?.at(-1)?.lesson === true);
  assert.deepEqual((await page.evaluate(() => window.__qaPrintFlags)).at(-1),
    { lesson: true, classroom: false });
  await page.emulateMedia({ media: "print" });
  try {
    const rawFieldHidden = await page.locator('.tp-stage-card').first().locator('[data-field="description"]').isHidden();
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true });
    const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input: pdf, encoding: "utf8" });
    const result = {
      minutes,
      pdfBytes: pdf.length,
      title: text.includes(title),
      start: text.includes(start),
      end: text.includes(end),
      matchingSyntheticRows: Array.from(text.replace(/\s+/g, " ").matchAll(/Synthetic print row \d+: ordinary classroom rehearsal text\./g)).length,
      journalMarkersExcluded: journalMarkers.every(marker => !text.includes(marker)),
      fieldScreen,
      rawFieldHidden
    };
    assert.ok(result.title, "PDF must show this exact plan");
    assert.ok(result.journalMarkersExcluded, "PDF must exclude unrelated journal identifiers");
    return result;
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await page.emulateMedia({ media: "screen" });
    assert.ok(await button.isVisible(), "screen mode should return");
    assert.equal(await field.inputValue(), description, "original editor text is preserved");
    await field.focus();
    assert.ok(await field.evaluate(e => e === document.activeElement), "editor remains focusable after print");
  }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    const context = await browser.newContext({ locale: "ru-RU", viewport: { width: 1365, height: 900 }, serviceWorkers: "block" });
    try {
      await context.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      await page.addInitScript(() => {
        window.__qaPrintFlags = [];
        window.print = () => window.__qaPrintFlags.push({
          lesson: document.body.classList.contains("print-lesson"),
          classroom: document.body.classList.contains("print-classroom")
        });
      });
      assert.ok((await page.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" }))?.ok());
      await page.check("#pc-consent");
      await page.fill("#pc-group", journalMarkers[0]);
      await page.fill("#pc-title", journalMarkers[1]);
      await page.click("#pc-session-form button");
      await page.fill("#pc-student-code", journalMarkers[2]);
      await page.click("#pc-student-form button");
      assert.ok((await page.locator("#pc-roster").innerText()).includes(journalMarkers[2]));
      assert.ok((await page.locator("#pc-current").innerText()).includes(journalMarkers[1]));
      await page.selectOption("#pc-jump", "tp-lesson-builder");
      await page.waitForFunction(() => document.getElementById("tl-test").options.length > 1);
      const all = [];
      for (const minutes of ["45", "90"]) {
        const one = await inspectPlan(page, minutes);
        all.push(one);
        console.log(JSON.stringify(one));
      }
      assert.ok(all.every(x => x.start && x.end && x.matchingSyntheticRows === 10 && x.rawFieldHidden),
        "Printable lesson must contain the entire synthetic description for 45/90 minutes.");
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
