"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const baseline = process.env.MEASURE_BASELINE === "1";
const evidence = [];
async function snapshot(page) {
  return page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect();
    const nav = document.getElementById("main-nav"), panel = e.closest(".atlas-group > div");
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const s = getComputedStyle(e), ps = panel ? getComputedStyle(panel) : null;
    return {href:e.getAttribute("href"), focusVisible:e.matches(":focus-visible"),
      opacity:s.opacity,panelOpacity:ps?.opacity,panelClip:ps?.clipPath,panelFilter:ps?.filter,
      navClip:getComputedStyle(nav).clipPath,navOpacity:getComputedStyle(nav).opacity,
      hit:e.contains(hit),rect:[r.x,r.y,r.width,r.height],scrollWidth:document.documentElement.scrollWidth,
      clientWidth:document.documentElement.clientWidth};
  });
}
function visible(data, label) {
  assert.ok(data.href, label+": focus is a real anchor");
  assert.equal(data.focusVisible, true, label+": keyboard focus visible");
  if (baseline) return;
  assert.equal(Number(data.opacity), 1, label+": focused link is not faded");
  assert.equal(Number(data.panelOpacity), 1, label+": panel is not faded");
  assert.ok(data.panelFilter === "none" || data.panelFilter === "blur(0px)", label+": panel is not blurred");
  assert.equal(data.hit, true, label+": focused control centre is pointer-hit-testable");
  assert.ok(data.scrollWidth <= data.clientWidth + 1, label+": no page horizontal overflow");
}
async function keyboard(browser, width, enlarged, motion) {
  const compact = width <= 1020;
  const c = await browser.newContext({viewport:{width,height:compact?760:900},
    serviceWorkers:"block", reducedMotion:motion === "os-off" ? "reduce" : "no-preference"});
  const p = await c.newPage(), errors=[], foreign=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(!r.url().startsWith(base+"/"))foreign.push(r.url())});
  await p.addInitScript(({off})=>{localStorage.setItem("pp-splash","0");localStorage.setItem("pp-lang","ru");if(off)localStorage.setItem("pp-motion","0")},{off:motion==="local-off"});
  try {
    await p.goto(base+"/index.html");
    const nav=p.locator("#main-nav"), toggle=p.locator(".nav-toggle"), group=nav.locator(".atlas-group").first(), trigger=group.locator("summary");
    await p.waitForFunction(()=>!!window.PP && !!document.querySelector(".atlas-group summary[aria-expanded]"));
    if(enlarged) await p.evaluate(()=>{
      const els=[...document.querySelectorAll("#main-nav :is(a,summary)")];
      const sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));
      els.forEach((e,i)=>e.style.setProperty("font-size",sizes[i]*2+"px","important"));
      document.documentElement.style.fontSize="200%";
    });
    if(compact){await toggle.focus();await p.keyboard.press("Enter");assert.equal(await toggle.getAttribute("aria-expanded"),"true")}
    await trigger.focus();
    await p.keyboard.press("ArrowDown");
    let data=await snapshot(p); evidence.push({width,enlarged,motion,key:"ArrowDown",...data}); visible(data,"first");
    assert.equal(data.href,await group.locator("div>a").first().getAttribute("href"));
    await p.keyboard.press("Tab"); data=await snapshot(p); evidence.push({width,enlarged,motion,key:"Tab",...data}); visible(data,"next");
    assert.equal(data.href,await group.locator("div>a").nth(1).getAttribute("href"));
    await p.keyboard.press("Escape");
    assert.equal(await trigger.getAttribute("aria-expanded"),"false");
    assert.ok(await trigger.evaluate(e=>document.activeElement===e));
    assert.ok(await group.locator("div").evaluate(e=>e.inert));
    // Opening via ArrowUp must not mask focus on the last option either.
    await p.keyboard.press("ArrowUp"); data=await snapshot(p); evidence.push({width,enlarged,motion,key:"ArrowUp",...data}); visible(data,"last");
    assert.equal(data.href,await group.locator("div>a").last().getAttribute("href"));
    await p.keyboard.press("Escape");
    if(compact){await p.keyboard.press("Escape");assert.equal(await toggle.getAttribute("aria-expanded"),"false");assert.ok(await toggle.evaluate(e=>document.activeElement===e));assert.ok(await nav.evaluate(e=>e.inert))}
    assert.deepEqual(errors,[]); assert.deepEqual(foreign,[]);
  } finally {await c.close()}
}
async function pointer(browser, width) {
  const compact=width<1021, c=await browser.newContext({viewport:{width,height:compact?760:900},isMobile:compact,hasTouch:compact,reducedMotion:"no-preference",serviceWorkers:"block"});const p=await c.newPage();
  await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));
  try {
    await p.goto(base+"/index.html");await p.waitForFunction(()=>!!window.PP&&!!document.querySelector(".atlas-group summary[aria-expanded]"));
    const group=p.locator("#main-nav .atlas-group").first();if(compact){await p.locator(".nav-toggle").tap();await p.waitForFunction(()=>document.querySelector("#main-nav.open")&&getComputedStyle(document.querySelector("#main-nav")).opacity==="1");}
    await (compact?group.locator("summary").tap():group.locator("summary").click());
    const css=await group.locator("div").evaluate(e=>({trans:getComputedStyle(e).transitionProperty,active:document.activeElement.matches(":focus-visible"),open:e.parentElement.open}));
    assert.ok(css.open); assert.ok(css.trans.includes("clip-path"),"pointer flow must retain its visual transition");
    assert.ok(!css.active,"pointer opening is not a keyboard focus reveal");
    await p.waitForFunction(()=>{const e=document.querySelector(".atlas-group[open]>div");return e&&getComputedStyle(e).opacity==="1"});
    await p.waitForFunction(()=>{const a=document.querySelector(".atlas-group[open]>div>a");return a&&getComputedStyle(a).opacity==="1"});
    const complete=await group.locator("div>a").first().evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});assert.equal(complete,true);
    evidence.push({width,pointer:true,...css,complete});
  }finally{await c.close()}
}
(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});try{
  for(const w of [1365,390,320]){for(const enlarged of [false,true])await keyboard(browser,w,enlarged,"on")}
  for(const motion of ["local-off","os-off"]){for(const w of [1365,320])await keyboard(browser,w,false,motion)}
  for(const w of [1365,390])await pointer(browser,w);
  console.log(JSON.stringify({version:await (await fetch(base+"/release.json")).json().then(x=>x.payload.version),baseline,evidence},null,2));
}finally{await browser.close()}})().catch(e=>{console.error(e);console.log(JSON.stringify(evidence,null,2));process.exitCode=1});
