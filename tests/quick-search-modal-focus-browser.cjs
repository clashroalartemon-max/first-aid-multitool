"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const broad={ru:"первая помощь",en:"first aid",zh:"急救"};
const exact={ru:"Полевые и удалённые условия",en:"Field and remote settings",zh:"野外及偏远环境"};
(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const lang of ["ru","en","zh"])for(const width of [320,390,1365]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:"reduce",serviceWorkers:"block"});
  await context.addInitScript(l=>{if(!localStorage.getItem("pp-lang"))localStorage.setItem("pp-lang",l);localStorage.setItem("pp-splash","0");},lang);
  const p=await context.newPage();p.setDefaultTimeout(15000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/index.html",{waitUntil:"networkidle"});await p.waitForFunction(l=>document.documentElement.lang===l,lang);
  const trigger=p.locator(".atlas-search"),dialog=p.locator(".cmdk-panel"),input=p.locator("#cmdk-input");
  const focused=locator=>locator.evaluate(el=>document.activeElement===el);
  async function open(){await trigger.focus();await p.keyboard.press("Control+k");await dialog.waitFor({state:"visible"});assert.ok(await focused(input));}
  await open();
  for(const key of ["Tab","Shift+Tab","Tab"]){await p.keyboard.press(key);assert.ok(await focused(input),"Tab stays on the only modal input");}
  await p.locator("a.skip-link").focus();assert.ok(await focused(input),"background focus rejected");
  await input.fill(broad[lang]);
  await p.waitForFunction(()=>document.querySelectorAll("#cmdk-list [role=option]").length>=2);
  const first=await input.getAttribute("aria-activedescendant");assert.ok(first);
  await p.keyboard.press("ArrowDown");const second=await input.getAttribute("aria-activedescendant");assert.notEqual(second,first);
  await p.keyboard.press("ArrowUp");assert.equal(await input.getAttribute("aria-activedescendant"),first);
  await p.keyboard.press("Tab");assert.ok(await focused(input));assert.equal(await input.getAttribute("aria-activedescendant"),first);
  await p.keyboard.press("Escape");assert.equal(await dialog.isVisible(),false);assert.ok(await focused(trigger),"Escape restores trigger focus");
  await p.locator("a.skip-link").focus();assert.ok(await focused(p.locator("a.skip-link")));
  await open();await p.keyboard.press("Control+k");assert.equal(await dialog.isVisible(),false);assert.ok(await focused(trigger));
  const appearance=p.locator("[data-style-btn]");await appearance.click();await p.keyboard.press("Control+k");
  assert.equal(await dialog.isVisible(),false,"no second modal opens above Appearance");assert.ok(await p.locator(".pp-style-modal").isVisible());await p.keyboard.press("Escape");
  if(width<500){
   const nav=p.locator(".nav-toggle");await nav.focus();await p.keyboard.press("Enter");assert.equal(await nav.getAttribute("aria-expanded"),"true");
   await p.keyboard.press("Control+k");await dialog.waitFor({state:"visible"});assert.equal(await nav.getAttribute("aria-expanded"),"false");
   await p.keyboard.press("Escape");assert.ok(await focused(nav));
  }
  await open();await input.fill(exact[lang]);const option=p.locator("#cmdk-list [role=option][aria-selected=true]");
  await option.getByText(exact[lang],{exact:true}).waitFor();await p.keyboard.press("Enter");
  await p.waitForURL(base+"/special-conditions.html#track-field");
  await p.waitForFunction(()=>document.activeElement?.id==="track-field");
  assert.deepEqual(errors,[]);await context.close();console.log("PASS",lang,width,"Tab/ShiftTab, background guard, ArrowDown/Up, Escape/CtrlK restore, no modal competition, Enter exact navigation");
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
