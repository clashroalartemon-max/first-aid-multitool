"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const bank = require("../scenarios/bank.json");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
(async () => {
  const b = await chromium.launch({args:["--no-sandbox"]});
  try {
    for (const [locale,width] of [["ru",1365],["en",390],["zh",320]]) {
      const c = await b.newContext({serviceWorkers:"block", viewport:{width,height:844}, reducedMotion:"reduce"});
      await c.addInitScript(locale => localStorage.setItem("pp-lang",locale),locale);
      const p=await c.newPage();
      const learn = bank.items.find(s => s.id==="k06");
      const initial=learn.scenes[learn.start].choices;
      const right=initial.findIndex(x=>x.correct);
      const wrong=initial.map((x,i)=>x.correct?-1:i).filter(i=>i>=0);
      const focus = async selector => {
        const el=p.locator(selector).first();
        await el.waitFor();
        const active=await el.evaluate(el=>({same:document.activeElement===el, actual:document.activeElement?.outerHTML.slice(0,120), expected:el.outerHTML.slice(0,120)}));
        assert.ok(active.same, locale+" focus: "+JSON.stringify(active));
      };
      const enter = async selector => {
        const el=p.locator(selector).first();
        await el.focus();
        await p.keyboard.press("Enter");
      };
      await p.goto(base+"/scenarios.html?case=k06");
      await p.locator('#scn-choices [data-choice]').first().waitFor();
      assert.equal(await p.evaluate(()=>document.activeElement.tagName),"BODY","Initial deep link may not steal focus");
      await enter('[data-choice="'+wrong[0]+'"]');
      await focus('#scn-choices .notice[role=status]');
      await p.keyboard.press("Tab");
      assert.ok(await p.evaluate(()=>document.activeElement.matches("[data-correct-step]")), "Tab goes to correction options");
      await enter('[data-correct-step="'+wrong[1]+'"]');
      await focus('#scn-choices .notice[role=status]');
      assert.equal(await p.locator('[data-correct-step="'+wrong[1]+'"]').isDisabled(),true);
      await enter('[data-correct-step="'+right+'"]');
      await focus('#scn-choices .verdict');
      assert.ok(await p.locator(".verdict.fail").count(), "First attempt remains scored");
      const caption = await p.locator("#scn-caption").innerText();
      await enter("#scn-next");
      await focus("#scn-caption");
      assert.notEqual(await p.locator("#scn-caption").innerText(),caption);
      await p.keyboard.press("Tab");
      assert.ok(await p.evaluate(()=>document.activeElement.matches("[data-choice]")), "Tab goes to next scene choices");
      let nextRight=learn.scenes[learn.steps[1]].choices.findIndex(x=>x.correct);
      await enter('[data-choice="'+nextRight+'"]');
      await focus('#scn-choices .verdict');
      assert.ok(await p.locator(".verdict.ok").count(), "Correct result still rendered");
      // A language-only rerender outside the player is not an explicit scene action.
      const outside=p.locator(".skip-link").first();
      await outside.focus();
      await p.evaluate(()=>document.documentElement.lang=document.documentElement.lang==="en"?"ru":"en");
      await focus(".skip-link");
      if (locale === "ru") {
        await p.evaluate(() => {
          sessionStorage.setItem("pp-learner-code-v1", "DEMO-01");
          sessionStorage.setItem("pp-learner-assignment-v1", JSON.stringify({
            kind:"pp-learner-assignment",version:1,assignmentId:"keyboard-focus",title:"Контроль",
            mode:"exam", scenarioIds:["s001","s003"]
          }));
        });
        await p.goto(base + "/scenarios.html?learnerAssignment=1");
        await enter("#scn-choices [data-choice]");
        await focus("#scn-caption");
        assert.equal(await p.locator(".verdict").count(),0,"Exam does not announce a verdict before completion");
        await enter("#scn-mission-next");
        await focus("#scn-title");
        await enter("#scn-choices [data-choice]");
        await enter("#scn-mission-next");
        await focus("#scn-title");
        assert.equal(await p.locator(".mission-review").count(),2);
      }
      await c.close();
    }
    console.log("RU/EN/ZH: wrong/correction/next/correct keyboard transitions; initial and language-only focus preserved");
  } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
