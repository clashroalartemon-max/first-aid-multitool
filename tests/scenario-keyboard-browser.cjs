"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

(async () => {
  const b = await chromium.launch({headless:true,args:["--no-sandbox"]});
  try {
    for (const [locale, width] of [["ru",1365],["en",390],["zh",320]]) {
      const c = await b.newContext({serviceWorkers:"block", viewport:{width,height:844},reducedMotion:"reduce"});
      await c.addInitScript(locale => localStorage.setItem("pp-lang",locale),locale);
      const p = await c.newPage();
      await p.goto(base + "/scenarios.html");
      const open = p.locator("#scn-list button[data-open]").first();
      await open.focus();
      await open.press("Enter");
      const heading = p.locator("#scn-title");
      await heading.waitFor();
      assert.ok(await heading.evaluate(el => el === document.activeElement), "Opening a case must move focus to its heading");
      await p.keyboard.press("Tab");
      assert.ok(await p.locator("#pane-player").evaluate(el => el.contains(document.activeElement)),
        "Next Tab must remain inside player after case activation");

      const en = p.locator("#scn-stage button.art-enlarge");
      const title = await heading.innerText();
      const dlg = p.getByRole("dialog",{name:title,exact:true});
      await en.focus();
      await en.press("Enter");
      await dlg.waitFor();
      assert.ok((await dlg.locator("#scn-art-dialog-caption").innerText()).trim().length > 0);
      assert.equal(await dlg.getAttribute("aria-describedby"),"scn-art-dialog-caption");
      await p.keyboard.press("Escape");
      await dlg.waitFor({state:"detached"});
      assert.ok(await en.evaluate(el => el === document.activeElement), "Escape returns to the illustration trigger");
      await en.press("Enter");
      await dlg.getByRole("button").press("Enter");
      await dlg.waitFor({state:"detached"});
      assert.ok(await en.evaluate(el => el === document.activeElement), "Closing the dialog returns focus to the trigger");
      await c.close();
    }
    console.log("Scenario keyboard entry and illustration dialog name, description and focus return passed in RU/EN/ZH.");
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
