/* Native browser regression for signed bank-map custody. Synthetic records only. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')), release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8')).payload.version;
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const rel=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';if(!/^[a-z0-9._/-]+$/.test(rel)||rel.includes('..'))return res.writeHead(404).end();try{const file=path.join(root,rel);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
const expectedWarning={ru:/Нов(ых|ой) записей|Не удалось проверить сохранение/,en:/No further storage writes/,zh:/不再写入存储/};
const expectedStale={ru:/Входные данные изменились/,en:/Inputs changed/,zh:/输入数据已更改/};
const oldState={routes:'s001',planned:'',previous:'',sets:['test-01-obiazannosti.json'],decisions:{'test-01-obiazannosti.json::q1':{action:'keep',semantic:true,reason:'TEST-OLD-DETAIL'}},reserve:{},reserveTopic:''};
const original=JSON.stringify(oldState);
const downloaded=async(page)=>{const pending=page.waitForEvent('download');await page.locator('#download').click();const d=await pending,stream=await d.createReadStream(),parts=[];for await(const chunk of stream)parts.push(chunk);return JSON.parse(Buffer.concat(parts).toString('utf8'));};
async function open(browser,base,lang,fault){
 const c=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:700},serviceWorkers:'block'}),p=await c.newPage();const errors=[],external=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('blob:'))external.push(req.url());});
 const key='pp-bank-review:'+lang+':'+release;
 const old=fault==='malformed'?'{bad':fault==='shape'?'{"routes":3}':fault==='duplicate'?original.replace('"routes":"s001"','"routes":"s002","\\u0072outes":"s001"'):original;
 await p.addInitScript(({key,old,fault})=>{
   const get=Storage.prototype.getItem,set=Storage.prototype.setItem;window.__qaGet=get;window.__qaSet=set;
   if(new URL(location.href).searchParams.has('recover'))return;
   if(fault!=='ordinary')set.call(sessionStorage,key,old);
   Storage.prototype.getItem=function(k){if(fault==='read'&&this===sessionStorage&&k===key)throw new DOMException('Synthetic read denial','SecurityError');return get.call(this,k);};
   Storage.prototype.setItem=function(k,v){if(fault==='silent'&&this===sessionStorage&&k===key)return;return set.call(this,k,v);};
 },{key,old,fault});
 await p.goto(base+'bank-review.html?lang='+lang);await p.locator('#plan2-release-gate').waitFor({state:'hidden'});await p.waitForFunction(()=>!document.querySelector('#controls').disabled&&document.querySelector('#version').textContent.includes(document.documentElement.lang));assert.match(await p.locator('#version').innerText(),new RegExp(release.replaceAll('.','\\.')));assert.equal(await p.locator('#past').isEnabled(),true);
 const raw=()=>p.evaluate(key=>window.__qaGet.call(sessionStorage,key),key);
 const priorValid=['concurrent','silent'].includes(fault);
 if(priorValid){assert.equal(await p.locator('#past').inputValue(),'s001');assert.equal(await p.locator('#results textarea').first().inputValue(),'TEST-OLD-DETAIL');}
 if(fault==='concurrent')await p.evaluate(({key,old})=>{const state=JSON.parse(old);state.routes='s003';window.__qaSet.call(sessionStorage,key,JSON.stringify(state));},{key,old});
 const retained=await raw();
 const token='qa-removed-marker';await p.locator('#past').fill('s002, '+token);
 await p.locator('#set-list input').first().check();await p.locator('#check').click();await p.locator('#results article').first().waitFor();assert.match(await p.locator('#status').innerText(),new RegExp(token));
 await p.locator('#results input[type=checkbox]').first().check();await p.locator('#results select').first().selectOption('keep');await p.locator('#results textarea').first().fill('TEST-CURRENT-DETAIL');
 const current=await downloaded(p);assert.equal(current.release,release);assert.ok(JSON.stringify(current).includes('TEST-CURRENT-DETAIL'));assert.ok(!JSON.stringify(current).includes('TEST-OLD-DETAIL'));assert.deepEqual(current.routes,['s002']);assert.ok(!Object.hasOwn(current,'answers'));
 await p.locator('#past').fill('s002');assert.match(await p.locator('#status').innerText(),expectedStale[lang]);assert.equal(await p.locator('#issue').innerText(),'');assert.equal(await p.locator('#download').isDisabled(),true);assert.ok(!await p.locator('#status').innerText().then(x=>x.includes(token)));
 await p.locator('#check').click();const fresh=await downloaded(p);assert.ok(!JSON.stringify(fresh).includes(token));assert.ok(JSON.stringify(fresh).includes('TEST-CURRENT-DETAIL'));
 if(fault==='ordinary'){
   const accepted=await raw();assert.match(accepted,/TEST-CURRENT-DETAIL/);await p.goto(base+'bank-review.html?lang='+lang+'&recover=1');await p.locator('#results textarea').first().waitFor({state:'visible'});assert.equal(await p.locator('#results textarea').first().inputValue(),'TEST-CURRENT-DETAIL');assert.equal(await raw(),accepted);
 }else{
   assert.match(await p.locator('#session').innerText(),expectedWarning[lang]);assert.equal(await raw(),retained,'old bytes must not be overwritten');
   if(fault==='read'){await p.goto(base+'bank-review.html?lang='+lang+'&recover=1');await p.locator('#results textarea').first().waitFor({state:'visible'});assert.equal(await p.locator('#results textarea').first().inputValue(),'TEST-OLD-DETAIL');assert.equal(await raw(),retained);}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await c.close();console.log('PASS',lang,fault,'exact prior custody / current local export / stale status invalidation');
}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:['--no-sandbox']});for(const l of ['ru','en','zh'])for(const f of ['ordinary','read','malformed','shape','duplicate','concurrent','silent'])await open(b,base,l,f);}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
