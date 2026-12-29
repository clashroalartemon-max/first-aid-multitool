"use strict";
const assert=require('node:assert/strict');const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{for(const lang of ['ru','en','zh']){
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0');window.markerEvents=[];document.addEventListener('pp:scenario-complete',e=>window.markerEvents.push({assigned:e.detail.assigned,referenceOpened:e.detail.referenceOpened,known:typeof e.detail.referenceOpened==='boolean'}));},lang);
  const page=await c.newPage();await page.goto(base+'/scenarios.html?case=s031',{waitUntil:'networkidle'});const link=page.locator('#scn-study-link');await link.waitFor();
  const privacy=page.locator('#scn-study-privacy');await privacy.waitFor();const expected={ru:'Если включено сохранение прогресса, в личной истории появится отметка перехода по этой ссылке. Текст и действия в справочнике не сохраняются.',en:'If progress saving is enabled, your personal history will record activation of this link. Text and actions in the reference are not saved.',zh:'如果启用了进度保存，个人历史中将记录对此链接的激活。参考资料中的文本和操作不会被保存。'};
  await page.waitForFunction(t=>document.getElementById('scn-study-privacy').textContent.trim()===t,expected[lang]);
  assert.equal(await link.getAttribute('aria-describedby'),'scn-study-privacy scn-study-note');assert.ok(await privacy.evaluate(e=>Boolean(e.compareDocumentPosition(document.getElementById('scn-study-link'))&Node.DOCUMENT_POSITION_FOLLOWING)));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.ok(await privacy.evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1));await page.evaluate(()=>document.documentElement.style.fontSize='');
  // Local synthetic test only: follow the first rendered choice, not an
  // assessment of medical correctness; only observe the event metadata.
  async function finish(){const previous=await page.evaluate(()=>window.markerEvents.length);for(let i=0;i<12;i++){
   if(await page.evaluate(n=>window.markerEvents.length>n,previous))break;
   const choice=page.locator('#scn-choices button[data-choice]').first();await choice.waitFor();await choice.click();
  }await page.waitForFunction(n=>window.markerEvents.length>n,previous);return page.evaluate(()=>window.markerEvents.at(-1));}
  const restart=async()=>{await page.locator('#scn-restart').click();await link.waitFor();};
  assert.deepEqual(await finish(),{assigned:false,referenceOpened:false,known:true});
  await restart();await link.evaluate(e=>{e.addEventListener('click',event=>event.preventDefault(),{once:true,capture:true});e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));});
  assert.equal((await finish()).referenceOpened,false,'untrusted synthetic activation must not record true');
  await restart();await link.focus();const popupPromise=c.waitForEvent('page');await page.keyboard.press('Enter');const popup=await popupPromise;await popup.waitForURL(u=>u.pathname.endsWith('/reference.html')&&u.searchParams.get('study')==='1');await popup.close();
  // Forgetting the route is not evidence removal from the current attempt.
  const forget=page.locator('#scn-study-reference button').filter({hasText:/Удалить сохранённый путь|Forget saved route|删除已保存路径/});await forget.waitFor();await forget.click();
  assert.deepEqual(await finish(),{assigned:false,referenceOpened:true,known:true});
  assert.ok(await link.isHidden());const count=await page.evaluate(()=>window.markerEvents.length);await link.evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));assert.equal(await page.evaluate(()=>window.markerEvents.length),count);
  await restart();assert.deepEqual(await finish(),{assigned:false,referenceOpened:false,known:true});
  await page.locator('#scn-back').click();await page.locator('[data-mission-mode=exam]').click();const bank=require('../'+(lang==='ru'?'':lang+'/')+'scenarios/bank.json');const title=bank.items.find(item=>item.id==='s031').title;await page.locator('#scn-q').fill(title);await page.locator('button[data-open="s031"]').first().click();assert.ok(await link.isHidden());assert.ok(await privacy.isHidden());const unknown=await finish();assert.equal(unknown.assigned,false);assert.equal(unknown.known,false);assert.equal(unknown.referenceOpened,undefined);
  console.log(`PASS ${lang}: localized visible notice, description order, 200% fit, exam hidden; no activation=false, untrusted=false, trusted keyboard popup activation=true, forget does not erase, restart resets, exam unknown, no second event`);await c.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
