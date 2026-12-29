"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const panel="#site-update-panel";
const locales={
 ru:{title:"Версия и обновления",check:"Проверить обновление",reload:"Обновить страницу",verified:/Подпись списка открытой копии подтверждена/,notLatest:/Не удалось отдельно подтвердить/},
 en:{title:"Version and updates",check:"Check for update",reload:"Reload page",verified:/File list signature of this open copy verified/,notLatest:/Unable to verify the signature/},
 zh:{title:"版本与更新",check:"检查更新",reload:"刷新页面",verified:/当前副本的文件清单签名已验证/,notLatest:/无法单独验证/}
};
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  for(const [lang,labels] of Object.entries(locales)){
   const c=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"});
   await c.addInitScript(l=>{localStorage.setItem("pp-lang",l);localStorage.setItem("pp-theme","dark");window.__qaBoot=Math.random()},lang);
   const p=await c.newPage();const errors=[],foreign=[];
   p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+"/"))foreign.push(r.url())});
   try{
    // Create a legitimate consented journal through its normal user entry.
    // No orphan data injection (off-consent cleanup must remain enabled).
    await p.goto(base+"/progress.html");
    await p.locator("#pp-consent-toggle").press("Space");
    await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1"&&
      !!localStorage.getItem("pp-progress-generation-v1")&&!!localStorage.getItem("pp-progress-v1"));
    await p.evaluate(()=>document.dispatchEvent(new CustomEvent("pp:scenario-complete",{detail:{
      id:"s031",topic:"bleed",level:2,correct:4,total:5,elapsedSeconds:12,completedAt:Date.now(),decisions:[]
    }})));
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-progress-v1")||"null")?.xp===12 &&
      JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||"null")?.attempts?.some(x=>x.id==="s031"));
    const trainingState=()=>p.evaluate(()=>Object.fromEntries(["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1"].map(key=>[key,localStorage.getItem(key)])));
    const saved=await trainingState();
    assert.equal(saved["pp-progress-consent"],"1");assert.ok(saved["pp-progress-generation-v1"]);
    assert.equal(JSON.parse(saved["pp-progress-v1"]).generation,saved["pp-progress-generation-v1"]);
    assert.equal(JSON.parse(saved["pp-progress-v1"]).xp,12);
    assert.equal(JSON.parse(saved["pp-adaptive-learning-v1"]).generation,saved["pp-progress-generation-v1"]);
    for(const width of [320,390,1365]){
      await p.setViewportSize({width,height:844});await p.goto(base+"/index.html");
      const box=p.locator(panel),check=box.getByRole("button",{name:labels.check});
      assert.deepEqual(await trainingState(),saved,"consented training data survives ordinary navigation");
      await box.getByRole("heading",{name:labels.title}).waitFor();
      await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
      assert.equal(await box.getAttribute("aria-labelledby"),"site-update-title");
      assert.equal(await p.locator("html").getAttribute("data-theme"),"dark");
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.ok((await check.boundingBox()).height>=44);
      await check.focus();await p.keyboard.press("Enter");
      // With SW registration blocked, the update status is an error but the
      // signed manifest of this open page can still be independently checked.
      await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
      await box.getByText(labels.verified).waitFor();
      assert.ok(await check.evaluate(el=>document.activeElement===el),"Keyboard focus restored after manual check");
      assert.equal(await box.getByRole("button",{name:labels.reload}).count(),0);
      if(lang==="en" && width===390){
        // Delay the signed-list response and deliberately move focus to
        // another real control. Finishing the check must not steal it.
        let release,arrived;
        const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>arrived=resolve);
        await p.route("**/release.json",async route=>{arrived();await gate;await route.continue()});
        try{
          await check.focus();await p.keyboard.press("Enter");await seen;
          const other=p.locator("#site-trust summary");
          await other.focus();release();
          await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
          await box.getByText(labels.verified).waitFor();
          assert.ok(await other.evaluate(el=>document.activeElement===el),"No focus stealing when user moved during check");
        }finally{release();await p.unroute("**/release.json")}
      }
      const boot=await p.evaluate(()=>window.__qaBoot);
      // Benign synthetic asset error closes old signature status and offers
      // an explicit guarded recovery; it must not perform navigation.
      await p.evaluate(()=>{
        const resource=document.createElement("script");
        resource.integrity=document.querySelector("script[integrity]").integrity;
        document.head.appendChild(resource);resource.dispatchEvent(new Event("error"));resource.remove();
      });
      assert.equal(await p.evaluate(()=>PP_TRUST.sensitive),false);
      await box.getByText(labels.notLatest).waitFor();
      assert.equal(await box.getByText(labels.verified).count(),0);
      const reloadButton=box.getByRole("button",{name:labels.reload});
      await reloadButton.waitFor();
      p.once("dialog",d=>d.dismiss());
      await reloadButton.click();
      assert.equal(await p.evaluate(()=>window.__qaBoot),boot);
      assert.deepEqual(await trainingState(),saved,"cancelling recovery reload must preserve all consented training data byte-for-byte");
      console.log("PASS",lang,width,"localized panel, 44px control, focus restore, invalidated signature status, guarded recovery and unchanged data");
    }
    assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
   }finally{await c.close()}
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
