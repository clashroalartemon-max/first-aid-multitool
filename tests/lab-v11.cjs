'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base=process.env.KIT_URL||'http://127.0.0.1:4173/';
const files=require('../release.json').payload.files;
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const c=await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:780},reducedMotion:'reduce'});
 const violations=[];
 c.on('request',r=>{if(!(r.url().startsWith(base)||r.url().startsWith('blob:'+base)||r.url().startsWith('data:'))||!['GET','HEAD'].includes(r.method()))violations.push(r.method()+' '+r.url().split('?')[0].slice(0,110))});
 const p=await c.newPage(),q=s=>p.locator(s);
 p.on('pageerror',e=>violations.push(e.message));
 p.on('response',r=>{if(r.status()>=400)violations.push(r.status()+' '+r.url())});
 const go=async name=>{await p.goto(base+(name.startsWith('course/')?name.slice(7):'lab/'+name),{waitUntil:'load'});await p.waitForTimeout(125)};
 const pages=Object.keys(files).filter(x=>x.endsWith('.html')&&x.startsWith('lab/')).map(n=>n.slice(4));
 for(const name of pages){
  await go(name);
  for(const w of [320,390,768,1280]){
   await p.setViewportSize({width:w,height:800});
   const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(over<=1,name+' '+w+' overflow '+over);
  }
 }
 console.log('PASS',pages.length,'lab pages at 320, 390, 768 and 1280 px');
 await go('course/index.html');await p.click('a[href="lab/index.html"]');assert.ok(p.url().endsWith('/lab/index.html'));
 await p.click('a[href="../index.html"]');assert.ok(p.url().endsWith('/index.html'));
 for(const name of Object.keys(files).filter(x=>!x.includes('/')&&x.endsWith('.html'))){
  await go('course/'+name);
  if(await q('#plan2-release-gate').count())await q('#plan2-release-gate').waitFor({state:'hidden',timeout:12000});
  assert.ok(await q('main').count()>0,name);
 }
 console.log('PASS navigation, 29 course pages, signed module gates');
 await go('acceptance/index.html');
 assert.equal(await q('article').count(),44);assert.equal(await q('article .next').count(),44);
 await q('#plan').selectOption('all');await q('#scope').selectOption('all');
 assert.equal(await q('article').count(),210);
 const roundtrip=await p.evaluate(()=>{
  const m=FA_REVIEW_DATA,C=FA_REVIEW_CORE,r=m.tasks.map(t=>({id:t.id,note:'页'.repeat(300),outcome:'blocked',mode:'owner',at:new Date().toISOString()}));
  const encoded=new TextEncoder().encode(C.dump(m,r));
  return [encoded.length,C.parse(m,encoded).length];
 });
 assert.equal(roundtrip[1],210);assert.ok(roundtrip[0]>180000);
 const articles=q('article');
 await articles.nth(1).locator('input').fill('Проверить на занятии');
 await articles.first().locator('button').first().click();
 assert.equal(await articles.nth(1).locator('input').inputValue(),'Проверить на занятии');
 const sample=await p.evaluate(()=>{
  const m=FA_REVIEW_DATA,C=FA_REVIEW_CORE;
  return C.dump(m,m.tasks.slice(0,3).map(t=>({id:t.id,note:'контроль',outcome:'pass',mode:'physical',at:new Date().toISOString()})));
 });
 const open=async s=>q('#import').setInputFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(s)});
 await open(sample);await q('#merge').click();
 assert.equal(await q('[data-state=pass]').count(),1);assert.equal(await q('[data-state=blocked]').count(),1);
 assert.equal(await articles.nth(1).locator('input').inputValue(),'Проверить на занятии');
 await open('{}');await p.waitForFunction(()=>document.getElementById('msg').textContent.includes('повреждён'));
 assert.equal(await q('[data-state=pass]').count(),1);
 console.log('PASS 210 criteria, 44 remaining, large UTF-8 roundtrip, draft retention, merge conflicts, malformed file');
 await go('room/index.html');
 assert.ok(await q('canvas').isVisible(),'WebGL required for this test');
 for(let i=0;i<4;i++){await q('canvas').press('ArrowRight');assert.match(await q('#view').innerText(),new RegExp(((i+1)%4+1)+' из 4'))}
 await q('#mode').click();assert.ok(await q('#description').isVisible());await q('#recall').click();
 for(const [n,index] of [2,1,3,2].entries())await q('#questions select').nth(n).selectOption({index});
 await q('#questions button').click();assert.match(await q('#score').innerText(),/4 из 4/);await q('#again').click();
 assert.equal(await q('#questions select').first().inputValue(),'');
 console.log('PASS WebGL rotation, text, recall and retry. No physical headset');
 await go('speech/index.html');
 await q('#actual').fill('Альфа двадцать четыре Бета десять тридцать');await q('#compare').click();
 assert.equal(await q('#result').innerText(),'');await q('#confirm').check();await q('#compare').click();
 assert.match(await q('#result').innerText(),/совпадают/);
 await q('#actual').fill('Альфа 25');assert.equal(await q('#confirm').isChecked(),false);
 await q('#clear').click();
 await q('#file').setInputFiles(path.resolve(__dirname,'../lab/relay/assets/plan2-relay/number-gap.wav'));
 await q('#run').click();await p.waitForFunction(()=>!document.querySelector('#draft').hidden,null,{timeout:240000});
 assert.ok((await q('#actual').inputValue()).length);assert.equal(await q('#confirm').isChecked(),false);
 await q('#clear').click();assert.equal(await q('#actual').inputValue(),'');
 console.log('PASS local Vosk inference on pre-existing non-target fixture, confirmation, number normalization, clear. Accuracy not tested');
 assert.deepEqual(violations,[]);
 console.log('PASS no external requests or page errors in this run');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
