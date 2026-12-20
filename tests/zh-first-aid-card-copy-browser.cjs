const a=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const baseline=process.env.ZH_BASELINE==='1';
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,headless:true,args:['--no-sandbox']});
 try {
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},reducedMotion:'reduce'});
  await c.addInitScript(()=>{localStorage.setItem('pp-lang','zh'); document.addEventListener('pp:scenario-complete',e=>window.testCompletion=[e.detail.id,e.detail.correct,e.detail.total]);});
  const p=await c.newPage(); p.setDefaultTimeout(12000);
  const title=p.locator('#scn-title'), caption=p.locator('#scn-caption'), result=p.locator('#scn-choices .scn-comment');
  const open=async(id,q)=>{
   await p.goto(base+'/scenarios.html');
   await p.waitForFunction(()=>document.documentElement.lang.startsWith('zh')&&document.querySelector('#scn-list')?.dataset.catalogState==='ready');
   await p.locator('#scn-q').fill(q);
   const item=p.locator('#scn-list button[data-open="'+id+'"]');
   await item.waitFor(); await item.focus(); await item.press('Enter'); await title.waitFor();
   a.equal(await p.getByRole('dialog').count(),0);
  };
  const zoom=async(expected, svg=null)=>{
   const trigger=p.locator('#scn-stage button.art-enlarge');
   await trigger.focus(); await trigger.press('Enter');
   const d=p.getByRole('dialog',{name:await title.innerText(),exact:true});
   await d.waitFor();
   a.equal(await d.getAttribute('aria-describedby'),'scn-art-dialog-caption');
   a.match(await d.locator('#scn-art-dialog-caption').innerText(),expected);
   if(svg){
    // The locale observer can swap the request after the dialog is inserted.
    const expectedUrl=new URL('zh/scenarios/media/s086-intro.svg',base+'/');
    const src=await (await p.waitForFunction(({origin,pathname})=>{
     const image=document.querySelector('dialog.art-lightbox[open] img');
     if(!image?.currentSrc||!image.complete||image.naturalWidth<=0) return false;
     const url=new URL(image.currentSrc);
     return url.origin===location.origin&&url.origin===origin&&url.pathname===pathname&&
       !url.search&&!url.hash ? url.href : false;
    },{origin:expectedUrl.origin,pathname:expectedUrl.pathname})).jsonValue();
    a.equal(src,expectedUrl.href);
    const response=await p.request.get(src);
    a.equal(response.ok(),true); a.match(new URL(src).pathname,/\/zh\/scenarios\/media\//);
    const image=await response.text(); a.match(image,svg); a.doesNotMatch(image,/吸力/);
   }
   await p.keyboard.press('Escape'); await d.waitFor({state:'detached'});
   a.equal(await trigger.evaluate(e=>e===document.activeElement),true);
  };
  await open('s088','食物中毒');
  await zoom(/意识清醒/);
  await p.locator('#scn-choices [data-choice="0"]').click();
  await result.waitFor(); await p.locator('.verdict.ok').waitFor();
  a.deepEqual(await p.evaluate(()=>window.testCompletion),['s088',1,1]);
  a.match(await p.locator('#scn-choices .pp-quality').innerText(),/100%/);
  const msg=await result.innerText();
  try{a.match(msg,/少量多次饮用液体/); a.match(msg,/排尿次数减少/); a.doesNotMatch(msg,/饮酒|尿频/);}
  catch(e){if(!baseline)throw e; a.match(msg,/饮酒/); console.log('BASELINE reproduced wrong localized user-facing feedback after a scored correct branch');}
  if(baseline)return;
  await open('s086','孩子吃了药片');
  a.equal(await title.innerText(),'孩子吃了药片'); a.match(await caption.innerText(),/一包药片中的一部分/);
  await zoom(/一包药片中的一部分/,/一包药片中的一部分/);
  await p.locator('#scn-choices [data-choice="1"]').click();
  await p.locator('.verdict.ok').waitFor();
  a.deepEqual(await p.evaluate(()=>window.testCompletion),['s086',1,1]);
  a.match(await p.locator('#scn-choices .pp-quality').innerText(),/100%/);
  console.log('PASS actual ZH catalog search, image dialog focus/caption/payload, corrected feedback and unchanged score for both cases');
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1;});
