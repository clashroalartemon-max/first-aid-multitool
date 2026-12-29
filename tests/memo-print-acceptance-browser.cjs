"use strict";
const assert=require("node:assert/strict"), {chromium}=require("playwright"), {execFileSync}=require("node:child_process");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const baseline=process.env.MEMO_BASELINE==="1";
const norm=text=>text.normalize("NFKC").replace(/[\s\u00ad]+/gu,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 for(const lang of ["ru","en","zh"]){
  for(const [width,height,theme] of [[390,844,"light"],[1365,900,"dark"]]){
   const c=await browser.newContext({locale:lang,viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"});
   try{
    await c.addInitScript(({lang,theme})=>{localStorage.setItem("pp-lang",lang);localStorage.setItem("pp-theme",theme);localStorage.setItem("pp-splash","0");window.print=()=>{window.__printCalls=(window.__printCalls||0)+1;};},{lang,theme});
    await c.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    const p=await c.newPage(),errors=[];p.on("pageerror",error=>errors.push(error.message));
    await p.goto(base+"/memo.html");
    const button=p.locator("#print-memo");await button.waitFor();
    await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    await p.locator("#print-memo").press("Enter");assert.equal(await p.evaluate(()=>window.__printCalls),1,"real keyboard activates the existing print handler");
    const expected=await p.locator("#main .page-head h1,#main .lead,#main .pp-steps li,#main .pp-card > p").allTextContents();
    assert.equal(expected.length,12,"heading, lead, 8 steps, 2 closing paragraphs");
    const hrefs=await p.locator("#main .pp-card > p a").evaluateAll(links=>links.map(a=>a.getAttribute("href")));
    assert.deepEqual(hrefs,["npa.html#fz-3/st-12","npa.html#fz-323/st-31","alg.html"]);
    await p.emulateMedia({media:"print"});await p.evaluate(()=>document.fonts.ready);
    assert.ok(await button.isHidden(),"print chrome is excluded");
    const printStyles=await p.locator("#main .pp-steps li").evaluateAll(rows=>rows.map(r=>({font:parseFloat(getComputedStyle(r).fontSize),color:getComputedStyle(r).color,visible:!!r.getClientRects().length})));
    const pdf=await p.pdf({format:"A4",preferCSSPageSize:true,printBackground:false});
    const info=execFileSync("pdfinfo",["-"],{input:pdf,encoding:"utf8"});
    const pageCount=Number(info.match(/^Pages:\s+(\d+)/m)[1]);
    const printed=execFileSync("pdftotext",["-layout","-","-"],{input:pdf,encoding:"utf8"});
    const actual=norm(printed);const missing=expected.map((x,i)=>actual.includes(norm(x))?-1:i).filter(x=>x!==-1);
    console.log(JSON.stringify({lang,width,theme,pages:pageCount,pdfBytes:pdf.length,items:expected.length,allText:missing.length===0,missing,smallestFontPx:Math.min(...printStyles.map(x=>x.font))}));
    if(!baseline)assert.equal(missing.length,0,"print output must retain all document text");
    assert.ok(printStyles.every(x=>x.visible),"every step visible in print");
    if(!baseline){assert.equal(pageCount,1,"A4 memo is one page");assert.ok(printStyles.every(x=>x.font>=16&&x.color==="rgb(17, 17, 17)"),"12pt+ dark print text");}
    await p.emulateMedia({media:"screen"});assert.ok(await button.isVisible());assert.deepEqual(errors,[]);
   }finally{await c.close()}
  }
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
