"use strict";
// Actual signed loopback offline QA. No physical recording, device or partner.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav",webm:"video/webm"};
const requests=[];
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";
 requests.push([req.method,req.url]);
 if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)));
});
async function large(p){
 await p.evaluate(()=>{const els=[...document.querySelectorAll("body,body *")],sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));els.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOldFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px"}})});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.body).fontSize),"32px");
}
async function layout(p){const size=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));assert.ok(size.scroll<=size.viewport+1,JSON.stringify(size))}
const press=async(p,sel,key="Enter")=>{await p.locator(sel).focus();await p.keyboard.press(key)};
const focus=p=>p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id,label:document.activeElement.getAttribute("aria-label")}));
async function download(p,sel){const [d]=await Promise.all([p.waitForEvent("download"),press(p,sel)]);return fs.readFileSync(await d.path())}
const state=p=>p.evaluate(()=>({local:Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]),session:Object.keys(sessionStorage).map(k=>[k,sessionStorage.getItem(k)])}));
const incoming=(p,sel,bytes)=>p.locator(sel).setInputFiles({name:"neutral-qa.json",mimeType:"application/json",buffer:Buffer.from(bytes)});
const openOffline=async(p,url)=>{const r=await p.goto(url);assert.ok(r?.ok()&&r.fromServiceWorker(),"signed page opens offline");await p.waitForFunction(()=>!!navigator.serviceWorker.controller)};
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const c=await b.newContext({viewport:{width:320,height:800},serviceWorkers:"allow",acceptDownloads:true,reducedMotion:"reduce"});
  const JS=[],external=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  const watch=async()=>{const p=await c.newPage();p.on("pageerror",e=>JS.push(e.message));return p};
  const p=await watch();await p.goto(base);await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});
  await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Remove only synthetic test profile resources, not any real user cache.
  const removed=await p.evaluate(async()=>{const rows=[];for(const key of await caches.keys()){const cache=await caches.open(key);for(const name of ["lab/media/assets/a1.webm","lab/media/assets/source.wav"])rows.push(await cache.delete(new URL(name,location.href)))}return rows});
  assert.ok(removed.filter(Boolean).length>=2);
  const before=await state(p);
  // Never-cached unknown non-navigation URL bypasses the SW. Establish
  // online transport first, then observe actual network failure; the
  // navigator.onLine hint can remain true in headless Chromium.
  const probe=await p.evaluate(()=>new URL("__media-offline-transport-"+Date.now()+".txt",location.href).href);
  assert.equal(await p.evaluate(async url=>{try{return (await fetch(url,{cache:"no-store"})).status}catch{return null}},probe),404);
  await c.setOffline(true);
  await p.waitForFunction(async url=>{try{await fetch(url+"?offline=1",{cache:"no-store"});return false}catch{return true}},probe,{timeout:10000});
  await openOffline(p,base+"lab/media/index.html");await large(p);await layout(p);
  await p.waitForFunction(()=>document.querySelector("#va").error!==null);
  assert.match(await p.locator("#vstatus").innerText(),/недоступна/);
  assert.equal(await p.locator("#prediction").evaluate(e=>e.disabled),true);
  assert.equal(await p.locator("#vreveal").isVisible(),false);
  await press(p,"#vstatic");await p.locator('[name=prediction][value=known]').check();await press(p,"#vcontinue");
  assert.equal((await focus(p)).id,"vreveal");assert.equal(await p.locator("#vpost").evaluate(e=>e.disabled),false);
  await p.locator('[name=post][value=after]').check();await press(p,"#vsave");
  assert.match(await p.locator("#video-record").innerText(),/Текст:.*текстовое продолжение.*самоотметки, не исследование/s);
  await press(p,"#a-play");await p.locator("#a-status").getByText(/Не удалось воспроизвести/).waitFor();
  assert.equal(await p.locator("#audio-mark").isDisabled(),true);assert.match(await p.locator("#audio-summary").innerText(),/Нет отметок/);
  await p.locator("#space-mode").selectOption({index:3});await press(p,"#space-add");
  assert.match(await p.locator("#space-result").innerText(),/Внешнее наблюдение не зарегистрировано.*нет пробы/s);
  await layout(p);
  console.log("PASS signed offline missing video/audio: text transition via keyboard, no unwatched prediction, no sound self-mark or external device record");
  // The local rehearsal source is missing offline too; no invented audio result.
  await openOffline(p,base+"lab/media/rehearsal.html");await large(p);await layout(p);
  await press(p,"#lesson-play");await p.locator("#lesson-status").getByText(/Не удалось воспроизвести|Файл звука недоступен/).waitFor();
  assert.equal(await p.locator("#lesson-question").evaluate(e=>e.disabled),true);
  await press(p,"#lesson-text");assert.equal((await focus(p)).id,"lesson-status");
  await p.locator('[name=lesson-answer][value=notready]').check();await press(p,"#lesson-check");
  assert.equal((await focus(p)).id,"lesson-feedback");assert.match(await p.locator("#lesson-feedback").innerText(),/Режим: текст/);
  // Real local clip metadata alone is not playback evidence, while a real
  // browser playback range is only marked as technical, not expert review.
  await p.locator("#rsl-video-file").setInputFiles({name:"QA-LOCAL-SECRET.webm",mimeType:"video/webm",buffer:fs.readFileSync(path.join(root,"lab/media/assets/b1.webm"))});
  await p.locator("#rsl-vtt-file").setInputFiles({name:"QA-LOCAL-SECRET.vtt",mimeType:"text/vtt",buffer:Buffer.from("WEBVTT\n\n00:00.000 --> 00:00.500\nQA-PRIVATE-CAPTION\n")});
  await press(p,"#rsl-load");await p.locator("#rsl-status").getByText(/Локальный просмотр готов/).waitFor();
  assert.deepEqual(await p.locator("#rsl-preview").evaluate(v=>[v.paused,v.currentTime,v.played.length]),[true,0,0]);
  await press(p,"#rsl-save");assert.match(await p.locator("#rsl-summary").innerText(),/техническое воспроизведение не подтверждено/);
  const firstTSV=(await download(p,"#rsl-export")).toString("utf8");assert.match(firstTSV,/1\ttrue\tfalse\tfalse\tfalse\tfalse\tfalse\tfalse\tfalse/);
  assert.doesNotMatch(firstTSV,/QA-LOCAL|QA-PRIVATE/);
  // Actual HTMLMediaElement playback, not proof a person watched/heard.
  await p.locator("#rsl-preview").evaluate(v=>v.play());await p.waitForFunction(()=>{const v=document.querySelector("#rsl-preview");return v.played.length>0&&v.currentTime>0.15});
  await p.locator("#rsl-preview").evaluate(v=>v.pause());await press(p,"#rsl-save");
  assert.match(await p.locator("#rsl-summary").innerText(),/локальное техническое воспроизведение отмечено; полнота не подтверждена/);
  const playedTSV=(await download(p,"#rsl-export")).toString("utf8");assert.match(playedTSV,/1\ttrue\ttrue\tfalse\tfalse\tfalse\tfalse\tfalse\tfalse/);
  assert.doesNotMatch(playedTSV,/QA-LOCAL|QA-PRIVATE/);
  await press(p,"#rsl-unload");assert.equal(await p.locator("#rsl-preview").isVisible(),false);
  await press(p,"#st-save");assert.match(await p.locator("#st-status").innerText(),/не проводилось.*не созданы/);
  const noRun=(await download(p,"#st-export")).toString("utf8");
  assert.match(noRun,/screen\tnotrun\t\t\t\t\t\t\t\tfalse/);
  await p.locator("#st-state").selectOption("manual");await p.locator("#st-n").fill("1");await p.locator("#st-cost").fill("10");
  await press(p,"#st-save");assert.match(await p.locator("#st-status").innerText(),/фактическое проведение приложением не подтверждено/);
  const good=(await download(p,"#st-export")).toString("utf8");
  const cost=p.locator("#st-cost");await cost.focus();await cost.press("Control+A");await cost.press("Backspace");await cost.press("-");
  assert.equal(await cost.evaluate(e=>e.validity.badInput),true);
  await press(p,"#st-save");assert.match(await p.locator("#st-status").innerText(),/Запись не изменена/);
  assert.equal((await download(p,"#st-export")).toString("utf8"),good);
  await layout(p);
  console.log("PASS rehearsal offline missing audio, keyboard text answer, metadata-only false, real playback technical only, TSV no filename/caption, no-run no zeros, invalid numeric aggregate rejected");
  await openOffline(p,base+"lab/media/panorama/index.html");await large(p);await layout(p);
  await press(p,"#next");assert.match(await p.locator("#status").innerText(),/Ракурс 2 из 4/);
  await p.keyboard.press("ArrowRight");assert.match(await p.locator("#status").innerText(),/Ракурс 3 из 4/);
  await press(p,"#mode");assert.match(await p.locator("#status").innerText(),/Статичный резерв/);await layout(p);
  console.log("PASS signed offline panorama keyboard navigation/static fallback at 320px/200%");
  // Neutral manual transfer: independent in-memory tabs on the same signed
  // origin, no network exchange or claim of a real partner.
  await openOffline(p,base+"lab/transfer/index.html");await large(p);await layout(p);
  const table=p.getByRole("region",{name:/Опись комплекта/});await table.focus();await p.keyboard.press("ArrowRight");
  await p.waitForFunction(()=>document.querySelector(".table").scrollLeft>0);
  const planned=p.getByRole("spinbutton",{name:"Ноутбук план"}),issued=p.getByRole("spinbutton",{name:"Ноутбук выдано"});
  await planned.focus();await planned.fill("2");await p.keyboard.press("Tab");assert.equal((await focus(p)).label,"Ноутбук выдано");
  await issued.fill("1");await p.keyboard.press("Tab");assert.equal((await focus(p)).label,"Ноутбук возвращено");assert.equal(await issued.inputValue(),"1");
  await issued.focus();await issued.press("Control+A");await issued.press("Backspace");await issued.press("-");assert.equal(await issued.evaluate(e=>e.validity.badInput),true);
  await p.keyboard.press("Tab");assert.equal(await issued.inputValue(),"1");assert.match(await p.locator("#status").innerText(),/Введите целое число/);
  await p.getByRole("spinbutton",{name:"Проектор выдано"}).fill("0");await p.keyboard.press("Tab");
  const kit=JSON.parse((await download(p,"#save")).toString("utf8"));
  assert.equal(kit.data.items[0].issued,1);assert.equal(kit.data.items[1].issued,0);assert.equal(kit.data.items[2].issued,null);
  // The stage control is also stable through its own successful change.
  for(const input of await p.locator('#items input[aria-label$=" выдано"]').all())if((await input.inputValue())===""){await input.fill("0");await p.keyboard.press("Tab")}
  const stage=p.locator("#steps input").first(),nextStage=p.locator("#steps input").nth(1);
  await stage.focus();await p.keyboard.press("Space");assert.ok(await stage.isChecked());
  assert.ok(await stage.evaluate(e=>document.activeElement===e));assert.equal(await issued.isDisabled(),true);
  await p.keyboard.press("Tab");assert.ok(await nextStage.evaluate(e=>document.activeElement===e));
  await layout(p);
  const first=await download(p,"#publish");assert.match(await p.locator("#status").innerText(),/Получение другой площадкой не подтверждено/);
  const q=await watch();await openOffline(q,base+"lab/transfer/index.html");
  // Corrupted checksum must not activate or permit applying the packet.
  const bad=JSON.parse(first.toString());bad.sha256="0".repeat(64);
  await incoming(q,"#eventfile",JSON.stringify(bad));await press(q,"#inspect");
  await q.locator("#status").getByText(/Контрольная сумма не совпала|Неоднозначный формат/).waitFor();
  assert.equal(await q.locator("#apply").isDisabled(),true);assert.match(await q.locator("#active").innerText(),/Активной карточки нет/);
  await incoming(q,"#eventfile",first);await press(q,"#inspect");await q.locator("#preview").getByText(/ещё не применено/).waitFor();
  assert.match(await q.locator("#active").innerText(),/Активной карточки нет/);
  await press(q,"#apply");assert.match(await q.locator("#active").innerText(),/редакция 1/);assert.match(await q.locator("#status").innerText(),/Не подтверждает реального партнёра/);
  const revoke=await download(p,"#withdraw");await incoming(q,"#eventfile",revoke);await press(q,"#inspect");await q.locator("#preview").getByText(/ещё не применено/).waitFor();await press(q,"#apply");
  assert.match(await q.locator("#active").innerText(),/Активной карточки нет/);
  await incoming(q,"#eventfile",first);await press(q,"#inspect");await q.locator("#preview").getByText(/ещё не применено/).waitFor();await press(q,"#apply");
  assert.match(await q.locator("#active").innerText(),/Активной карточки нет/);
  assert.match(await q.locator("#history").innerText(),/1: выдача; 2: отзыв/);
  assert.deepEqual(await state(p),before);assert.deepEqual(await state(q),before);
  console.log("PASS offline two-tab neutral JSON transfer, keyboard/native Tab retained, invalid input not erased, missing differs from 0, corrupted package blocked, explicit local apply/revoke/duplicate no partner claim");
  await c.setOffline(false);
  // Restore the omitted signed audio from real online HTTP; then mute
  // excludes the sample from self-mark despite actual media playback ending.
  await p.goto(base+"lab/media/index.html");await press(p,"#a-mute");await press(p,"#a-play");
  await p.waitForFunction(()=>document.querySelector("#mixed").currentTime>0.1||document.querySelector("#mixed").ended,null,{timeout:20000});
  await p.waitForFunction(()=>document.querySelector("#mixed").ended,null,{timeout:20000});
  assert.equal(await p.locator("#audio-mark").isDisabled(),true);
  await press(p,"#a-mute");await press(p,"#a-play");await p.waitForFunction(()=>document.querySelector("#mixed").ended,null,{timeout:20000});
  assert.equal(await p.locator("#audio-mark").isDisabled(),false);
  await p.locator(".lost-word").first().check();await press(p,"#audio-mark");
  assert.match(await p.locator("#audio-summary").innerText(),/1 из 3 не различено.*Самоотметки, не результаты испытаний/s);
  await press(p,"#a-stop");assert.equal(await p.locator("#audio-mark").isDisabled(),true);
  console.log("PASS recovered genuine synthetic audio playback, mute excludes self-mark, valid complete playback allows only self-reported observation");
  await c.close();
  // No SHA-256 available => no phantom package/acknowledgement.
  const denied=await b.newContext({serviceWorkers:"block"});await denied.addInitScript(()=>Object.defineProperty(window.crypto,"subtle",{value:undefined}));
  const z=await denied.newPage();await z.goto(base+"lab/transfer/index.html");await press(z,"#publish");
  await z.locator("#status").getByText(/Проверка SHA-256 недоступна/).waitFor();
  assert.match(await z.locator("#active").innerText(),/Активной карточки нет/);await denied.close();
  assert.deepEqual(external,[]);assert.deepEqual(JS,[]);assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-LOCAL|QA-PRIVATE/i.test(url)));
  console.log("PASS SHA unavailable fails closed; no foreign network/learner data in HTTP, no JS errors");
 }finally{if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
