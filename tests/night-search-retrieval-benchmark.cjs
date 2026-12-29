"use strict";
// Synthetic labelled technical retrieval benchmark, not a user study, medical
// validation, independent relevance judgement, or semantic/AI evaluation.
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const langs=['ru','en','zh'],modes=['exact','root','synonym','similar'];
const output=process.env.SEARCH_BENCHMARK_OUTPUT||path.join(require('node:os').tmpdir(),'firstaid-search-retrieval-benchmark.json');
const sourceRoot=path.resolve(__dirname,'..');
const markup=fs.readFileSync(path.join(sourceRoot,'reference.html'),'utf8');
const nav=markup.slice(markup.indexOf('id="main-nav"'),markup.indexOf('</nav>',markup.indexOf('id="main-nav"')));
const pages=Array.from(nav.matchAll(/<a href="([^\"]+\.html)"[^>]*><span data-atlas-en="([^\"]+)" data-atlas-zh="([^\"]+)">([^<]+)<\/span><\/a>/g),m=>({href:m[1],en:m[2],zh:m[3],ru:m[4]}));
function buildCases(lang){
 const prefix=lang==='ru'?'':lang+'/';const list=[];
 const read=f=>JSON.parse(fs.readFileSync(path.join(sourceRoot,prefix+f),'utf8'));
 const add=(kind,source,id,query,href)=>{assert.ok(typeof query==='string'&&query.trim().length>=2&&query.length<=120,`${lang}/${kind}/${id}: invalid query length`);list.push({lang,kind,source,id,query,expected:[href]});};
 const methods=read('data/method-index.json').articles;for(const id of ['m01','m03','m04','m08','m10','m14']){const x=methods.find(v=>v.id===id);add('method',prefix+'data/method-index.json',id,x.title,'method.html#'+id);}
 const terms=read('data/glossary.json').items;
 for(const id of ['zhgut','slr','obzornyy-osmotr','medicinskaya-pomoshch']){const x=terms.find(v=>v.id===id);add('glossary-heading',prefix+'data/glossary.json',id,x.term,'glossary.html#g-'+id);}
 for(const id of ['poryadok-220n','and','zhgut']){const x=terms.find(v=>v.id===id);add('glossary-alias',prefix+'data/glossary.json',id,x.aliases[0],'glossary.html#g-'+id);}
 const alg=read('data/algorithm.json').nodes;for(const id of ['2','4.1']){const x=alg.find(v=>v.id===id);add('algorithm',prefix+'data/algorithm.json',id,x.short,'alg.html#node-'+id);}
 const scn=read('scenarios/bank.json').items;for(const id of ['s001','s048','s054']){const x=scn.find(v=>v.id===id);add('scenario',prefix+'scenarios/bank.json',id,x.title,'scenarios.html?case='+id);}
 const faq=read('data/faq.json').items;for(const id of ['faq-hranenie','faq-oshibka']){const x=faq.find(v=>v.id===id);add('faq',prefix+'data/faq.json',id,x.q,'faq.html#f-'+id);}
 const law=read('data/npa-323.json'),article=law.articles.find(x=>x.id==='st-31');add('legal-heading',prefix+'data/npa-323.json',article.id,law.shortTitle+', '+article.label+'. '+article.title,'npa.html#'+law.id+'/'+article.id);
 const track=read('data/special-conditions.json').tracks.find(x=>x.id==='field');add('special',prefix+'data/special-conditions.json',track.id,track.title,'special-conditions.html#track-'+track.id);
 const intl=read('data/international-sources.json').sources.find(x=>x.id==='IFRC-FA-2025');add('international',prefix+'data/international-sources.json',intl.id,intl.title,'international.html#source-'+intl.id);
 for(const href of ['reference.html','tools.html']){const x=pages.find(v=>v.href===href);add('public-page','reference.html#main-nav',href,x[lang],href);}
 // Stress cases are deterministic one-character deletions from existing
 // canonical labels/aliases; they are not naturally observed user queries.
 function typo(kind,source,id,original,href){
   const chars=Array.from(original);const choices=chars.map((ch,i)=>({ch,i})).filter(x=>/\p{L}/u.test(x.ch)&&x.i>0&&x.i<chars.length-1);
   assert.ok(choices.length);const index=choices[Math.floor(choices.length/2)].i;
   const query=chars.filter((_,i)=>i!==index).join('');
   add('synthetic-typo',source,id,query,href);list.at(-1).derivedFrom=original;list.at(-1).derivedKind=kind;
 }
 const ref=pages.find(v=>v.href==='reference.html');typo('public-page','reference.html#main-nav','reference-typo',ref[lang],ref.href);
 const and=terms.find(v=>v.id==='and');typo('glossary-alias',prefix+'data/glossary.json','and-typo',and.aliases[lang==='zh'?0:1],'glossary.html#g-and');
 const band=terms.find(v=>v.id==='zhgut');typo('glossary-alias',prefix+'data/glossary.json','zhgut-typo',band.aliases[0],'glossary.html#g-zhgut');
 list.push({lang,kind:'negative',source:'synthetic absent token',id:'negative-1',query:'qxvzzqf987654zz',expected:[]},{lang,kind:'negative',source:'synthetic absent token',id:'negative-2',query:'zzqvwx7654321qq',expected:[]});
 assert.equal(new Set(list.map(x=>x.query)).size,list.length,lang+' duplicate query');return list;
}
function metric(rows){const positives=rows.filter(x=>x.expected.length),negatives=rows.filter(x=>!x.expected.length);return {positiveQueries:positives.length,negativeQueries:negatives.length,hit1:positives.filter(x=>x.rank===1).length,hit3:positives.filter(x=>x.rank>0&&x.rank<=3).length,hit5:positives.filter(x=>x.rank>0&&x.rank<=5).length,hit10:positives.filter(x=>x.rank>0&&x.rank<=10).length,hit80:positives.filter(x=>x.rank>0).length,mrr80:positives.reduce((a,x)=>a+(x.rank?1/x.rank:0),0)/positives.length,zeroResults:positives.filter(x=>x.visibleCount===0).length,negativeNonzero:negatives.filter(x=>x.visibleCount>0).length,negativeResultCount:negatives.reduce((a,x)=>a+x.visibleCount,0)};}
(async()=>{
 const cases=langs.flatMap(buildCases);assert.ok(cases.length>=50);
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options),rows=[];
 try{await Promise.all(langs.map(async lang=>{
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage();page.setDefaultTimeout(30000);await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await page.goto(base+'/search.html',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  await page.evaluate(()=>{window.__resultVersion=0;new MutationObserver(()=>window.__resultVersion++).observe(document.querySelector('#site-results'),{childList:true});});
  for(const mode of modes){
   await page.locator('input[name=search-precision][value='+mode+']').check();
   for(const test of cases.filter(x=>x.lang===lang)){
    const old=await page.evaluate(()=>window.__resultVersion);await page.locator('#site-q').fill(test.query);
    await page.waitForFunction(v=>window.__resultVersion>v&&!/Загрузка|Loading data|正在加载数据/.test(document.querySelector('#site-status').textContent),old);
    const data=await page.evaluate(()=>({status:document.querySelector('#site-status').textContent.trim(),hrefs:[...document.querySelectorAll('#site-results .sh-title a')].map(a=>a.getAttribute('href')),partial:!!document.querySelector('#search-partial:not([hidden])')}));
    assert.equal(data.partial,false,'benchmark requires complete source load');assert.equal(new Set(data.hrefs).size,data.hrefs.length);
    const idx=data.hrefs.findIndex(h=>test.expected.includes(h));rows.push({...test,mode,rank:idx<0?0:idx+1,visibleCount:data.hrefs.length,status:data.status,top10:data.hrefs.slice(0,10)});
   }
   const group=rows.filter(x=>x.lang===lang&&x.mode===mode);console.log(JSON.stringify({lang,mode,canonical:metric(group.filter(x=>x.kind!=='synthetic-typo')),typo:metric(group.filter(x=>x.kind==='synthetic-typo'))}));
  }
  await c.close();
 }));}finally{await browser.close();const report={evaluation:'Synthetic labelled canonical-route technical benchmark; no participant study, clinical or semantic quality claim. Non-target hits on positive queries are unjudged; false positives measured only on synthetic absent-token controls.',release:JSON.parse(fs.readFileSync(path.join(sourceRoot,'release.json'),'utf8')).payload.version,searchSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(sourceRoot,'js/search.js'))).digest('hex'),queryCount:cases.length,plannedRuns:cases.length*modes.length,completedRuns:rows.length,byMode:Object.fromEntries(modes.map(m=>[m,{canonical:metric(rows.filter(x=>x.mode===m&&x.kind!=='synthetic-typo')),typo:metric(rows.filter(x=>x.mode===m&&x.kind==='synthetic-typo'))}])),rows};fs.writeFileSync(output,JSON.stringify(report,null,2));}
 assert.equal(rows.length,cases.length*modes.length);
 // Regression gates apply to known canonical targets and absent-token controls;
 // synthetic typo variants are reported separately, not forced into matches.
 assert.ok(rows.filter(x=>x.expected.length&&x.kind!=='synthetic-typo').every(x=>x.rank>0&&x.rank<=10),'canonical route should be reachable in top 10');
 assert.ok(rows.filter(x=>x.kind==='negative').every(x=>x.visibleCount===0),'absent-token controls should have no hits');
 console.log('COMPLETE',cases.length,'queries',rows.length,'actual search runs');
})().catch(e=>{console.error(e);process.exitCode=1});
