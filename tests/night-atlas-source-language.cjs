"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const lead='Единый каталог состояний, терминов и практических ситуаций. Материалы берутся из действующих методички, глоссария и банка из 500 сценариев — без копирования медицинских инструкций.';
const warning='Справочник предназначен для обучения и не заменяет практическую подготовку, вызов экстренных служб и указания диспетчера. При расхождении краткого описания с нормативным документом сверяйтесь с первоисточником.';
const labels={ru:'Важно.',en:'Note.',zh:'重要的。'};
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{for(const lang of Object.keys(labels)){
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage();await page.goto(base+'/reference.html',{waitUntil:'networkidle'});
  await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  await page.waitForFunction(label=>document.querySelector('main .notice > p > strong').textContent===label,labels[lang]);
  const report=await page.evaluate(()=>{
   const intro=document.querySelector('main .pp-lead'),note=document.querySelector('main .notice > p'),body=note.querySelector('span[lang=ru]');
   return {lead:intro.textContent,leadLang:intro.closest('[lang]').lang,leadTranslate:intro.getAttribute('translate'),warning:body?.textContent,warningLang:body?.closest('[lang]').lang,warningTranslate:body?.getAttribute('translate'),label:note.querySelector('strong').textContent,labelLang:note.querySelector('strong').closest('[lang]').lang,visible:intro.getBoundingClientRect().height>0&&body?.getBoundingClientRect().height>0,fit:document.documentElement.scrollWidth<=innerWidth+1};
  });
  assert.equal(report.lead,lead);assert.equal(report.warning,warning);assert.equal(report.leadLang,'ru');assert.equal(report.warningLang,'ru');assert.equal(report.labelLang,lang);assert.equal(report.label,labels[lang]);assert.ok(report.visible&&report.fit);assert.equal(report.leadTranslate,'no');assert.equal(report.warningTranslate,'no');
  console.log(`PASS ${lang}: original Russian passages preserved and correctly language-tagged; localized Note retains page language`);await c.close();
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
