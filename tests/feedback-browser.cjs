"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const route = "/feedback.html?utm_source=NO_QUERY_IN_DRAFT#NO_FRAGMENT_IN_DRAFT";
const suppress = /NO_QUERY_IN_DRAFT|NO_FRAGMENT_IN_DRAFT|NO_AGENT_IN_DRAFT|https?:\/\/|(?:^|\s)4\.7(?:\s|$)/;
const label = "Synthetic contest rehearsal only";

(async () => {
  const b = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined,headless:true,args:["--no-sandbox"]});
  try {
    for (const locale of ["ru","en","zh"]) {
      const c = await b.newContext({serviceWorkers:"block", userAgent:"NO_AGENT_IN_DRAFT", acceptDownloads:true,
        permissions:["clipboard-read","clipboard-write"]});
      await c.addInitScript(locale => localStorage.setItem("pp-lang",locale),locale);
      const page = await c.newPage();
      const unexpected = [];
      page.on("pageerror",error => unexpected.push(error.message));
      let outgoing = 0;
      page.on("request", r => {
        if (!r.url().startsWith(base + "/") || r.method() !== "GET") outgoing++;
      });
      assert.ok((await page.goto(base + route))?.ok());
      await page.waitForFunction(locale => document.documentElement.lang === locale, locale);
      await page.locator("#fb-what").fill(label + ": error");
      await page.locator("#fb-expected").fill("Expected demo-only result");
      await page.locator("#fb-contact").fill("example@example.invalid");
      await page.locator("#fb-error-form button[type=submit]").click();
      const error = await page.locator("#fb-error-preview").textContent();
      assert.match(error, /Synthetic contest rehearsal only: error/);
      assert.match(error, /example@example\.invalid/);
      assert.doesNotMatch(error, suppress);
      const errorReady = {ru:"Черновик готов.",en:"The draft is ready.",zh:"草稿已生成。"}[locale];
      assert.ok((await page.locator("#fb-error-status").textContent()).includes(errorReady));
      await page.locator("#fb-error-copy").click();
      await page.waitForFunction(async error => (await navigator.clipboard.readText()) === error, error);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), error);

      await page.locator("#fb-suggest-text").fill(label + ": suggestion");
      await page.locator("#fb-suggest-form button[type=submit]").click();
      const suggestion = await page.locator("#fb-suggest-preview").textContent();
      assert.match(suggestion, /Synthetic contest rehearsal only: suggestion/);
      assert.doesNotMatch(suggestion, suppress);

      for (const name of ["sv-use","sv-clear","sv-help"]) await page.locator(`input[name="${name}"][value="3"]`).check();
      await page.locator("#fb-survey-comment").fill(label + ": survey");
      assert.equal(await page.locator("#fb-survey-out").isVisible(), false);
      await page.locator("#fb-survey-form button[type=submit]").click();
      const names = {ru:"Предпросмотр черновика опроса", en:"Survey draft preview", zh:"问卷草稿预览"};
      const preview = page.getByRole("textbox", {name:names[locale], exact:true});
      await preview.waitFor();
      const report = await preview.inputValue();
      assert.equal(await preview.isEditable(), false);
      await page.locator("#fb-survey-save").focus();
      await page.keyboard.press("Tab");
      assert.ok(await preview.evaluate(el => el === document.activeElement));
      await page.keyboard.press("Control+a");
      assert.equal(await preview.evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)), report);
      await page.keyboard.type("must not edit the draft");
      assert.equal(await preview.inputValue(), report);
      assert.match(report, /Synthetic contest rehearsal only: survey/);
      assert.doesNotMatch(report, suppress);
      const [download] = await Promise.all([page.waitForEvent("download"),page.locator("#fb-survey-save").click()]);
      assert.equal(fs.readFileSync(await download.path(),"utf8"), report);
      assert.equal(new URL(page.url()).pathname,"/feedback.html");
      assert.deepEqual(unexpected,[]);
      const expected = {
        ru: ["Открыть в почте", "Черновик готов.", "Черновик опроса готов.", "Сайт не отправляет письма."],
        en: ["Open in email app", "The draft is ready.", "Your survey draft is ready.", "The site does not send emails."],
        zh: ["在邮件应用中打开", "草稿已生成。", "问卷草稿已生成。", "网站不会发送邮件。"],
      }[locale];
      for (const id of ["fb-error-open", "fb-suggest-open", "fb-survey-mail"]) {
        await page.waitForFunction(([id,want])=>document.getElementById(id).textContent.trim()===want,[id,expected[0]]);
        assert.equal(await page.locator("#"+id).isVisible(),true);
      }
      // Contact-bearing drafts become invalid as soon as the user edits the form.
      for (const [prefix,contact] of [["fb-error","#fb-contact"],["fb-suggest","#fb-suggest-contact"]]) {
        const marker="removed@example.invalid";
        await page.locator(contact).fill(marker);
        await page.locator("#"+prefix+"-form button[type=submit]").click();
        assert.match(await page.locator("#"+prefix+"-preview").textContent(),/removed@example\.invalid/);
        await page.locator(contact).fill("");
        for (const suffix of ["preview","copy","open"]) assert.equal(await page.locator("#"+prefix+"-"+suffix).isVisible(),false);
        assert.equal(await page.locator("#"+prefix+"-preview").textContent(),"");
        for (const suffix of ["copy","open"]) assert.equal(await page.locator("#"+prefix+"-"+suffix).evaluate(el=>el.onclick===null),true);
        await page.locator("#"+prefix+"-form button[type=submit]").click();
        const refreshed=await page.locator("#"+prefix+"-preview").textContent();
        assert.doesNotMatch(refreshed,/removed@example\.invalid/);
      }
      // Error status was intentionally replaced by the existing clipboard check.
      assert.ok((await page.locator("#fb-suggest-status").textContent()).includes(expected[1]));
      assert.ok((await page.locator("#fb-survey-status").textContent()).includes(expected[2]));
      assert.ok((await page.locator(".pp-lead").textContent()).includes(expected[3]));
      assert.equal(outgoing,0,"Preparing feedback must not send a request");
      await c.close();
    }
    console.log("Feedback drafts passed RU/EN/ZH: all three previews remain local, clipboard and text file match, diagnostic tokens are absent.");
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
