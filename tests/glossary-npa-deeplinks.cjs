"use strict";
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
(async () => {
  const browser = await chromium.launch({args:["--no-sandbox"],...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
  try {
    for (const [lang, width] of [["ru",1280],["en",390],["zh",320]]) {
      const c = await browser.newContext({serviceWorkers:"block",viewport:{width,height:844},reducedMotion:"reduce"});
      try {
        await c.addInitScript(value => localStorage.setItem("pp-lang",value),lang);
        const page = await c.newPage();
        for (const [term,fragment,id] of [["poryadok-220n","prikaz-220n","doc-prikaz-220n"],["medicinskaya-pomoshch","fz-323/st-31","art-fz-323-st-31"]]) {
          await page.goto(base+"/glossary.html#g-"+term);
          const href = "npa.html#"+fragment;
          await page.locator("#g-"+term+" a[href='"+href+"']").click();
          await page.waitForURL(u => u.pathname.endsWith("/npa.html") && u.hash === "#"+fragment);
          await page.locator("#"+id).waitFor({state:"attached"});
          assert.equal(await page.locator("html").getAttribute("lang"),lang);
          await page.waitForFunction(target => {
            const y = document.getElementById(target).getBoundingClientRect().top;
            return window.scrollY > 0 && y >= -3 && y < window.innerHeight / 2;
          },id,{timeout:10000});
          assert.equal(await page.locator("#"+id+" h3, #"+id+" h2").evaluateAll(
            headings => headings.includes(document.activeElement)), false, "incoming link must not move focus");
          console.log(lang+": "+href+" -> "+id+" in viewport");
        }
        const sidebarLink = page.locator("#npa-nav a[data-target='fz-323/st-31']");
        const articleHeading = page.locator("#art-fz-323-st-31 > h3");
        await page.goto(base+"/npa.html#prikaz-220n");
        const contents=page.locator("#npa-contents");
        assert.equal(await contents.evaluate(e=>e.open),width>980);
        if(width<=980) await contents.locator("summary").click();
        await sidebarLink.click();
        await page.waitForURL(u => u.hash === "#fz-323/st-31");
        assert.equal(await articleHeading.evaluate(h => document.activeElement === h), false,
          lang+": pointer activation must not move focus to the article");

        await page.goto("about:blank");
        await page.goto(base+"/npa.html#prikaz-220n");
        assert.equal(await contents.evaluate(e=>e.open),width>980);
        if(width<=980){await contents.locator("summary").focus();await page.keyboard.press("Enter");}
        await sidebarLink.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(u => u.hash === "#fz-323/st-31");
        assert.equal(await articleHeading.evaluate(h => document.activeElement === h), true,
          lang+": Enter must move focus from the sidebar to the article heading");
        await page.waitForFunction(() => {
          const heading = document.querySelector("#art-fz-323-st-31 > h3");
          const text = heading.firstChild;
          const range = document.createRange();
          range.setStart(text, 0);
          range.setEnd(text, 1);
          const r = range.getBoundingClientRect();
          return heading.contains(document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2));
        });
        console.log(lang+": sidebar pointer unchanged; Enter focuses unobscured article heading");
      } finally { await c.close(); }
    }
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
