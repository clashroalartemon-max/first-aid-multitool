"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173";
const key = "pp-classroom-v1";

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({serviceWorkers:"block", viewport:{width:360,height:800}});
    context.setDefaultTimeout(7500);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base+"/teachers.html");
    await page.locator("#pc-demo-load").click();
    const [download] = await Promise.all([page.waitForEvent("download"),page.locator("#pc-export-json").click()]);
    const buffer = await fs.readFile(await download.path());
    const backup = JSON.parse(buffer);
    const upload = body => page.locator("#pc-import-file").setInputFiles({
      name:"backup.json",mimeType:"application/json",buffer:body
    });
    const read = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.deepEqual(await read(),backup);
    const stale = await context.newPage();
    await stale.goto(base+"/teachers.html");
    page.once("dialog", dialog=>dialog.accept());
    await page.locator("#pc-delete-all").click();
    assert.deepEqual((await read()).sessions,[]);
    await stale.locator("#pc-student-codes-bulk").fill("QA-01");
    await stale.locator("#pc-student-bulk-add").click();
    await stale.locator("#pc-status").filter({hasText:"Журнал изменён"}).waitFor();
    assert.deepEqual((await read()).sessions,[]);
    await stale.close();
    for (const bad of [Buffer.from("{"),Buffer.from('{"version":2,"sessions":[]}'),Buffer.from('{"version":1}')]) {
      await page.locator("#pc-status").evaluate(node=>node.removeAttribute("data-state"));
      await upload(bad);
      await page.locator('#pc-status[data-state="error"]').waitFor();
      assert.deepEqual((await read()).sessions,[]);
    }
    page.once("dialog", dialog=>dialog.accept());
    await upload(buffer);
    await page.locator("#pc-roster").getByText("DEMO-01",{exact:true}).first().waitFor();
    await page.reload();
    assert.deepEqual(await read(),backup);
    assert.equal(await page.locator("#pc-roster tbody tr").count(),4);

    // A denied delete must not be reported as a successful wipe.
    for (const denied of ["pp-classroom-consent", key]) {
      await page.evaluate(denied => {
        const remove = Storage.prototype.removeItem;
        Storage.prototype.removeItem = function(name) {
          if (this === localStorage && name === denied) throw new DOMException("Denied","SecurityError");
          return remove.call(this,name);
        };
      },denied);
      page.once("dialog", dialog=>dialog.accept());
      await page.locator("#pc-consent").click();
      await page.locator('#pc-status[data-state="error"]').waitFor();
      assert.deepEqual(await read(),backup);
      assert.equal(await page.locator("#pc-consent").isChecked(),denied !== key);
      await page.reload();
      if (denied === key) await page.locator("#pc-consent").check();
      assert.equal(await page.locator("#pc-roster tbody tr").count(),4);
    }

    // Hold a real FileReader callback until consent has been withdrawn and re-enabled.
    await page.evaluate(()=>{
      const read = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function(...args) {
        const callback = this.onload;
        this.onload = () => { window.completeRead = () => callback.call(this); };
        return read.apply(this,args);
      };
    });
    await upload(buffer);
    await page.waitForFunction(()=>window.completeRead !== undefined);
    const dialogs = [];
    page.on("dialog", dialog=>{ dialogs.push(dialog.message()); return dialog.accept(); });
    await page.locator("#pc-consent").uncheck();
    await page.locator("#pc-consent").check();
    await page.evaluate(()=>window.completeRead());
    assert.equal(dialogs.length,1,"only the explicit deletion should ask for confirmation");
    assert.deepEqual((await read()).sessions,[]);
    await page.evaluate(key=>localStorage.setItem(key,"{broken"),key);
    await page.reload();
    const [recovery] = await Promise.all([page.waitForEvent("download"),page.locator("#pc-recover").click()]);
    assert.equal(await fs.readFile(await recovery.path(),"utf8"),"{broken");
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),"{broken");

    const progress = await context.newPage();
    await progress.goto(base+"/progress.html");
    await progress.locator("#pp-consent-toggle").check();
    const other = await context.newPage();
    await other.goto(base+"/tests.html");
    const complete = (tab,file)=>tab.evaluate(file=>document.dispatchEvent(new CustomEvent("pp:test-complete",
      {detail:{file,total:10,score:8}})),file);
    await complete(other,"topic-01.json");
    await progress.waitForFunction(()=>PP_PROGRESS.get().xp===26);
    await complete(progress,"topic-02.json");
    await other.waitForFunction(()=>PP_PROGRESS.get().xp===52);
    progress.once("dialog", dialog=>dialog.accept());
    await progress.locator("#pp-consent-toggle").uncheck();
    await other.waitForFunction(()=>!PP_PROGRESS.enabled());
    await complete(other,"topic-03.json");
    assert.equal(await other.evaluate(()=>localStorage.getItem("pp-progress-v1")),null);
    assert.deepEqual(errors,[]);
    console.log("Journal export/clear/restore, delayed import cancellation, recovery, stale writes and consent sync passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
