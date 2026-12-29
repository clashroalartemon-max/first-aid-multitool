"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173")+"/scenarios.html";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block",reducedMotion:"reduce",acceptDownloads:true});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(9000);
  const el=s=>page.locator(s);
  const click=s=>el(s).first().click();
  const button=s=>el("#lab-"+s);
  if (process.env.SCENARIO_CATALOG_FIXTURE==="1") {
    const catalog=/\/scenarios\/bank\.json(?:\?.*)?$/;
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    let tries=0;
    await page.route(catalog,async route=>{
      if (++tries===1) {
        await pending;
        await route.fulfill({status:503,body:"Fixture: temporarily unavailable"});
      } else {
        await route.continue();
      }
    });
    try {
      await page.goto(base,{waitUntil:"domcontentloaded"});
      await el('[data-catalog-state="loading"]').waitFor();
      // Language initialization rerenders before the bank resolves.
      await page.evaluate(()=>{
        document.documentElement.lang="en";
        document.documentElement.lang="ru";
      });
      assert.match(await el("#scn-list [role=status]").innerText(),/Загрузка ситуаций/);
      assert.equal(await el("#scn-count").count(),0);
    } finally { release(); }
    await el('[data-catalog-state="error"]').waitFor();
    assert.match(await el("#scn-list [role=alert]").innerText(),/Не удалось загрузить/);
    assert.equal(await el("#scn-count").count(),0);
    await click("#scn-retry");
    await el('[data-catalog-state="ready"] [data-open]').first().waitFor();
    assert.equal(tries,2);
    assert.match(await el("#scn-count").innerText(),/24.*500/);
    await el("#scn-q").fill("no scenario matches this dummy query");
    await el("#scn-list .notice").waitFor();
    assert.match(await el("#scn-list .notice").innerText(),/По этому запросу ситуаций нет/);
    assert.deepEqual(errors,[]);
    console.log("Scenario catalog fixture: delayed, failed, retried, and genuinely empty states are distinct.");
    return;
  }
  if (process.env.SCENARIO_BRANCH_FIXTURE==="1") {
    // This neutral fixture stays out of the published course and exercise totals.
    const bank=JSON.parse(fs.readFileSync("scenarios/bank.json","utf8"));
    const sample=bank.items.find(item=>item.id==="k01");
    const chose=(text,correct,next)=>({text,correct,next,comment:"Fixture feedback",source:"Fixture"});
    const feedback=(correct,continues)=>({end:true,verdict:correct,continues,caption:"Fixture outcome"});
    Object.assign(sample,{steps:["start","check"],start:"start",scenes:{
      start:{caption:"Choose a test route",media:"icons/icon-192.png",choices:[chose("Route A",true,"start-a"),chose("Route B",false,"start-b")]},
      "start-a":feedback(true,"check"),"start-b":feedback(false,"recover"),
      check:{caption:"Route A: confirm inventory",stepIndex:1,media:"icons/icon-192.png",choices:[chose("Finish A",true,"done-a")]},
      recover:{caption:"Route B: locate missing folder",stepIndex:1,media:"icons/icon-180.png",choices:[chose("Finish B",true,"done-b")]},
      "done-a":feedback(true),"done-b":feedback(true)
    }});
    await page.addInitScript(fixture=>{window.PP_EMBEDDED={"scenarios/bank.json":fixture};},bank);
    for (const [choice,caption,art,score] of [
      [0,"Route A: confirm inventory","icons/icon-192.png",100],
      [1,"Route B: locate missing folder","icons/icon-180.png",50]
    ]) {
      await page.goto(base+"?case=k01");
      await click('[data-choice="'+choice+'"]');
      if (choice===1) await click('[data-correct-step="0"]');
      await click("#scn-next");
      assert.equal(await el("#scn-caption").innerText(),caption);
      assert.match(await el(".scn-step-label").innerText(),/2\s*(из|\/)\s*2/);
      assert.equal(await el("#scn-stage img").getAttribute("src"),art);
      await el("#scn-stage img").evaluate(img=>img.decode());
      await click('[data-choice="0"]');
      assert.match(await el(".pp-quality").innerText(),new RegExp(score+"%"));
    }
    assert.deepEqual(errors,[]);
    console.log("Scenario branch fixture: distinct captions and images, stable step count, first choice retained in score.");
    return;
  }
  async function download(id) {
    const [file]=await Promise.all([page.waitForEvent("download"),button(id).click()]);
    assert.equal(await file.failure(),null);
    return file.path();
  }
  await page.goto(base);
  await click('[data-topic="bleed"]');await click('[data-topic="burn"]');await click('[data-chains]');
  assert.equal(await el('[data-topic][aria-pressed=true]').count(),2);
  await button("size").fill("2");
  await button("minutes").fill("1");
  await button("run").click();
  await el("#scn-timer").waitFor();
  await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+61000;document.querySelector("[data-choice]").click();});
  assert.equal(await el("[data-choice]").count(),0);
  assert.match(await el("#scn-title").innerText(),/истекло/);
  // Visibility checks must distinguish ordinary self-study from timed and
  // controlled practice. Trigger a synthetic visibility event deterministically
  // and restore the original document state after each interruption.
  const hideForTest=()=>page.evaluate(()=>{
    const own=Object.getOwnPropertyDescriptor(document,"hidden");
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    try{document.dispatchEvent(new Event("visibilitychange"));}
    finally{if(own)Object.defineProperty(document,"hidden",own);else Reflect.deleteProperty(document,"hidden");}
  });
  const routeKey="pp-study-reference-route-v1";
  const choiceOrder=()=>el("[data-choice]").evaluateAll(nodes=>nodes.map(node=>node.dataset.choice));
  await page.goto(base+"?case=r001");
  await el("[data-choice]").first().waitFor();
  const practiceChoices=await choiceOrder();
  const practiceTitle=await el("#scn-title").innerText();
  const practiceCaption=await el("#scn-caption").innerText();
  await el("#scn-study-reference").waitFor();
  const [reference]=await Promise.all([page.waitForEvent("popup"),click("#scn-study-link")]);
  await reference.waitForURL(/reference\.html\?study=1$/);
  await reference.close();
  assert.match(await el("#scn-study-status").innerText(),/Путь сохранён/);
  const checkpoint=await page.evaluate(key=>sessionStorage.getItem(key),routeKey);
  assert.ok(checkpoint,"opening reference saves an explicit ordinary-practice route");
  assert.equal(JSON.parse(checkpoint).id,"r001");
  await hideForTest();
  assert.deepEqual(await choiceOrder(),practiceChoices,"ordinary practice keeps the same answers and order after a reference-tab hide");
  assert.equal(await el("#scn-title").innerText(),practiceTitle);
  assert.equal(await el("#scn-caption").innerText(),practiceCaption);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),routeKey),checkpoint);
  // A reload restores the same scene/choice permutation only for review.
  // Finish that restored route to verify it cannot produce a scored event.
  await page.reload();
  await el("[data-choice]").first().waitFor();
  assert.deepEqual(await choiceOrder(),practiceChoices);
  assert.equal(await el("#scn-caption").innerText(),practiceCaption);
  assert.match(await el("#scn-study-status").innerText(),/только для разбора/);
  await page.evaluate(()=>{window.__qaRestoredCompletions=0;document.addEventListener("pp:scenario-complete",()=>window.__qaRestoredCompletions++);});
  for(let n=0;n<3;n++){
    await el("[data-choice]").first().press("Enter");
    while(await el("[data-correct-step]:enabled").count())await el("[data-correct-step]:enabled").first().press("Enter");
    if(n<2)await el("#scn-next").press("Enter");
  }
  assert.equal(await el(".pp-quality,#scn-export").count(),0,"review-only route must not expose scored report");
  assert.equal(await page.evaluate(()=>window.__qaRestoredCompletions),0);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),routeKey),null,"finished review must not leave a stale checkpoint");
  console.log("Ordinary practice survives reference-tab hide; reload restores the same route only for review, no scored event or export.");

  // A timed series still voids on hide before its deadline, independently
  // from the timeout case above. The practice-only reference is unavailable.
  await page.goto(base);
  await button("size").fill("2");
  await button("minutes").fill("1");
  await button("run").click();
  await el("#scn-timer").waitFor();
  await el("[data-choice]").first().waitFor();
  assert.equal(await el("#scn-study-reference").isVisible(),false);
  await hideForTest();
  assert.equal(await el("[data-choice]").count(),0);
  assert.match(await el("#scn-title").innerText(),/сброшена/);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),routeKey),null);
  // Controlled exam mission is also interrupted on hide.
  await page.goto(base);
  await click('[data-mission-mode="exam"]');
  await click('[data-mission="3"]');
  await el("[data-choice]").first().waitFor();
  assert.equal(await el("#scn-study-reference").isVisible(),false);
  await hideForTest();
  assert.equal(await el("[data-choice]").count(),0);
  assert.match(await el("#scn-title").innerText(),/сброшена/);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),routeKey),null);
  console.log("Timed series and controlled exam are voided on visibility hide; no self-study checkpoint.");
  for(const lang of ["en","zh","ru"]){
    await page.goto(base);
    await Promise.all([page.waitForEvent("load"),el("[data-lang-select]").selectOption(lang)]);
    await el("[data-pick]").first().waitFor();
    assert.match(await el("h1").innerText(),/500/);
    await page.goto(base+"?case=r001");
    await el("[data-choice]").first().waitFor();
    await el("#lab-player-tools select").selectOption("real");
    await el("#scn-stage img").evaluate(img=>img.decode());
    await click(".art-enlarge");
    await click("dialog button");
    await el("#lab-player-tools select").selectOption("simple");
    for(let n=0;n<3;n++){
      await click("[data-choice]");
      while(await el("[data-correct-step]:enabled").count())await click("[data-correct-step]:enabled");
      if(n<2)await click("#scn-next");
    }
    await click("#scn-all");
    await el(".alt-card").first().waitFor();
    if(lang!=="ru")assert.doesNotMatch((await el("main").innerText()).replaceAll("220н","220n"),/[а-яё]/i);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const order=()=>el("[data-choice]").evaluateAll(list=>list.map(b=>b.dataset.choice));
    await click("#scn-restart");
    const a=await order();
    await button("exit").click();
    await el("#scn-q").fill(await el("#scn-title").textContent());
    await el('[data-open="r001"]').first().waitFor();
    await click('[data-open="r001"]');
    assert.notDeepEqual(await order(),a);
    console.log("Language, pictures, review, restart and shuffle",lang);
  }
  await page.goto(base+"#create");
  await click("[data-chains]");
  await el("[data-pick]").first().check();
  await button("title").fill("Practice 7");
  await button("codes").fill("A01 A02");
  await button("minutes").fill("1");
  await button("newpass").fill("example-000000000");
  const vault=await download("create-key");
  await click("#lab-check > summary");
  async function unlock(){
    await button("vault").setInputFiles(vault);
    await button("password").fill("example-000000000");
    await button("unlock").click();await button("paper").waitFor();
  }
  await unlock();
  assert.equal(await button("password").inputValue(),"");
  await page.evaluate(()=>{
    const now=Date.now();
    Date.now=()=>now+600100;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await button("desk").isVisible(),false);
  assert.equal(await button("invites").textContent(),"");
  assert.equal(await button("expected").locator("option").count(),0);
  await unlock();
  const task=await download("paper");
  const token=(await button("invites").textContent()).split(/\s+/)[1];
  for(const status of ["submitted","timeout","void"]){
    await page.goto(base+"?student="+status+"#learn");
    await button("task").setInputFiles(task);
    await button("token").fill(token);
    await button("join").click();
    await click("[data-choice]");
    if(status==="timeout")await page.evaluate(()=>{const n=Date.now();Date.now=()=>n+61000;});
    if(status==="void")await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    if(status==="submitted"){
      for(let i=0;i<5 && await el("[data-choice]").count();i++)await click("[data-choice]");
    }
    await button("save").waitFor();
    assert.equal(await el("[data-choice],#scn-export,.pp-quality").count(),0);
    const result=await download("save");
    const raw=fs.readFileSync(result,"utf8");
    assert.doesNotMatch(raw,/"answers"|"A01"|Practice 7/);
    await page.goto(base+"?teacher="+status+"#check");await unlock();
    await button("receipt").setInputFiles(result);
    await button("expected").selectOption("A02");
    await button("verify").click();
    await el("#lab-check > [role=status]:not(:empty)").waitFor();
    assert.equal(await button("grade").textContent(),"");
    await button("expected").selectOption("A01");
    await button("verify").click();
    await el("#lab-grade h3").waitFor();
    assert.match(await button("grade").innerText(),{submitted:/завершено/,timeout:/истекло/,void:/сброшена/}[status]);
    const bad=JSON.parse(raw);
    bad.box.data=(bad.box.data.startsWith("A")?"B":"A")+bad.box.data.slice(1);
    await button("receipt").setInputFiles({name:"changed.key",mimeType:"application/octet-stream",buffer:Buffer.from(JSON.stringify(bad))});
    await button("verify").click();
    await el("#lab-check > [role=status]:not(:empty)").waitFor();
    assert.equal(await button("grade").textContent(),"");
    console.log("Keyed assignment",status,"checked, wrong code and modified report rejected");
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
