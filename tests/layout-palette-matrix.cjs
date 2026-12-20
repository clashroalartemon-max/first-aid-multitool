"use strict";
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4173';
const routes=fs.readdirSync(path.resolve(__dirname,'..')).filter(f=>f.endsWith('.html'));
const widths=[320,390,768,1024,1440],styles=['classic','ocean','forest','sunset','rose','graphite'], report={cases:0,keyboard:[],problems:[]};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'});page.setDefaultTimeout(7500);
 for(const route of routes){
  const res=await page.goto(base+'/'+route);assert.ok(res.ok());
  await page.waitForSelector('[data-style-btn]',{state:'attached'});
  if (route === 'special-conditions.html' || route === 'international.html') {
   await page.waitForSelector('article.knowledge-card[id]');
  }
  await page.keyboard.press('Tab');
  report.keyboard.push([route,await page.evaluate(()=>document.activeElement?.getAttribute('href')||document.activeElement?.tagName)]);
  await page.evaluate(()=>document.querySelector('[data-style-btn]').click());
  await page.evaluate(()=>document.querySelector('[data-style-close]').click());
  for(const [colorScheme,modes] of [['light',['light','dark','auto']],['dark',['auto']]]){
   await page.emulateMedia({colorScheme});
   for(const width of widths){
    await page.setViewportSize({width,height:900});
    const rows=await page.evaluate(async ({styles,modes})=>{
     const root=document.documentElement;
     // Resolve the new viewport's media queries and fonts before changing palettes.
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     await document.fonts.ready;
     const out=[];
     for(const mode of modes){
      const modeButton=document.querySelector('[data-style-mode="'+mode+'"]');
      modeButton.click();
      for(const style of styles){
       const picker=document.querySelector('[data-style-option="'+style+'"]');
       if(!picker)throw new Error('No choice '+style);
       picker.click();
       const overflow=root.scrollWidth-innerWidth;
       const elements=overflow>1 ? Array.from(document.querySelectorAll('body *')).filter(el=>
        el.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(el=>
        [el.tagName,el.id,el.getAttribute("class"),el.getBoundingClientRect().right]) : [];
       out.push({style,mode,actualTheme:root.dataset.theme,actualStyle:root.dataset.style,overflow,elements,selection:modeButton.getAttribute('aria-pressed')==='true'&&picker.getAttribute('aria-pressed')==='true'});
      }
     }
     return out;
    },{styles,modes});
    report.cases+=rows.length;
    report.problems.push(...rows.filter(r=>!r.selection||r.actualStyle!==r.style||r.actualTheme!==(r.mode==='auto'?colorScheme:r.mode)||r.overflow>1).map(r=>({route,width,colorScheme,...r})));
   }
  }
  console.log(route,report.cases,'cases',report.problems.length,'issues');
 }
 if(process.env.PALETTE_REPORT) fs.writeFileSync(process.env.PALETTE_REPORT,JSON.stringify(report,null,2));
 assert.equal(report.cases,routes.length*widths.length*styles.length*4);
 assert.equal(report.problems.length,0, JSON.stringify(report.problems.slice(0,8)));
 assert.ok(report.keyboard.every(([,target])=>target==='#main'));
 console.log('All palette layout checks and first Tab targets passed.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
