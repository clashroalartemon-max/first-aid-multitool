"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
// Existing visible navigation labels, not new instructional content.
const pages={ru:['Как пользоваться','Глоссарий','Вопросы и ответы','Преподавателю','Мой прогресс','Обратная связь','О ресурсе'],en:['Guide','Glossary','FAQ','For teachers','My progress','Feedback','About'],zh:['使用说明','术语表','问答','教师专区','我的进度','反馈','关于本站']};
const urls=['guide.html','glossary.html','faq.html','teachers.html','progress.html','feedback.html','about.html'];
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{for(const lang of Object.keys(pages)){
  const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block'});await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage();await page.goto(base+'/search.html',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  for(const id of ['npa','method','alg','gloss','faq','scn'])await page.locator('#f-'+id).uncheck();
  const q=page.locator('#site-q');
  for(const mode of ['root','exact']){
   await page.locator('input[name=search-precision][value='+mode+']').check();
   for(let i=0;i<urls.length;i++){
    await q.fill(pages[lang][i]);const target=page.locator('#site-results .sh-title a[href="'+urls[i]+'"]');await target.waitFor();
    const title=await target.textContent();assert.ok(title.length>0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
  // Existing Russian keyword search remains possible in localized sections.
  if(lang!=='ru'){await q.fill('горячие клавиши');await page.locator('#site-results .sh-title a[href="guide.html"]').waitFor();}
  console.log(`PASS ${lang}: all 7 existing page labels searchable in root/exact (${lang==='ru'?'14':'15'} checks)`);await c.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
