'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:4421',baseline=process.env.ROOT_CLASSROOM_BASELINE==='1';
const raw=x=>Buffer.from(JSON.stringify(x));
const file=(buffer,name='synthetic.json')=>({name,mimeType:'application/json',buffer:Buffer.isBuffer(buffer)?buffer:Buffer.from(buffer)});
const fixture={schema:'classroom-signal-v1',origin:'synthetic-demo',events:[{type:'stage',unit:'s',value:0}]};
const relay={schema:'firstaid-relay.synthetic.v1',synthetic:true,story:'A',condition:'first-exposure',selected:['A-f01'],result:{retained:1,omitted:5,added:0,contradictions:0}};
const room={schema:'classroom-pause-k7-v1',scenario:'ST-K7-v1',room:'B',pause:1,ready:1,size:4};
const kit={schema:'classroom-kit-v1',kit:'NEUTRAL-01',items:[{id:'OBJ-A',cell:1}]};
const signal={schema:'classroom-signal-v2',synthetic:true,events:[{type:'stage',atMs:0,unit:'s',value:0}]};
const cases=[
 {name:'fixture',id:'fixtureFile',status:'fixtureSummary',valid:fixture,dup:JSON.stringify(fixture).replace('"value":0','"value":0,"val\\u0075e":9'),limit:100000, snapshot:async p=>await exportRaw(p,'export')},
 {name:'relay',id:'relayFile',consent:'relayConsent',status:'relayStatus',valid:relay,dup:JSON.stringify(relay).replace('"selected":["A-f01"]','"selected":["A-f01"],"select\\u0065d":["A-f02"]'),limit:4096,snapshot:async p=>await exportRaw(p,'relayVerifiedExport')},
 {name:'room',id:'v4RoomImport',status:'v4RoomStatus',valid:room,dup:JSON.stringify(room).replace('"ready":1','"ready":1,"re\\u0061dy":2'),limit:2048,snapshot:async p=>{await p.locator('#v4Ready').fill('2');return p.locator('#v4RoomStatus').innerText()}},
 {name:'kit',id:'v4KitFile',status:'v4KitStatus',valid:kit,dup:JSON.stringify(kit).replace('"cell":1','"cell":1,"c\\u0065ll":9'),limit:4096,snapshot:async p=>JSON.stringify([await p.locator('#v4KitLayout').textContent(),await p.locator('#v4KitResult').innerText(),await p.locator('#v4KitExport').isEnabled()?await exportRaw(p,'v4KitExport'):null])},
 {name:'signal',id:'v4SignalImport',consent:'v4SignalConsent',status:'v4SignalStatus',valid:signal,dup:JSON.stringify(signal).replace('"value":0','"value":0,"val\\u0075e":9'),limit:100000,snapshot:async p=>await exportRaw(p,'v4SignalExport')}
];
async function exportRaw(p,id){await p.bringToFront();const button=p.locator('#'+id);assert.equal(await button.isEnabled(),true,id+' native export remains available');const [down]=await Promise.all([p.waitForEvent('download'),button.click()]);return fs.readFileSync(await down.path(),'utf8')}
async function importFile(p,c,buf,name){if(c.consent)await p.locator('#'+c.consent).check();await p.locator('#'+c.id).setInputFiles(file(buf,name));await p.waitForFunction(id=>document.getElementById(id).files.length===0,c.id);}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{
 for(const c of cases){
 // A new native download context for each independent import surface avoids
 // unrelated repeated-download quotas suppressing valid local exports.
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1280,height:900},reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 await p.goto(base+'/plan2-classroom.html');await p.locator('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});
 await p.locator('#v4Room').selectOption('A');await p.locator('#v4Pause').selectOption('1');await p.locator('#v4Size').fill('4');await p.locator('#v4Ready').fill('1');
  await importFile(p,c,raw(c.valid));assert.doesNotMatch(await p.locator('#'+c.status).innerText(),/отклонён|Отклонено/i);const clean=await c.snapshot(p);
  if(c.name==='kit'){await p.locator('#v4KitStart').click();await p.locator('#v4KitCell').fill('1');await p.locator('#v4KitFinish').click();assert.ok(await p.locator('#v4KitExport').isEnabled())}
  const orig=await c.snapshot(p);assert.ok(orig,c.name+' baseline snapshot');
  await importFile(p,c,c.dup);const dupStatus=await p.locator('#'+c.status).innerText();let after=await c.snapshot(p);
  if(baseline){assert.notEqual(after,orig,c.name+' baseline should demonstrate overwritten data');console.log('BASELINE accepted duplicate decoded key and changed prior state:',c.name);await ctx.close();continue}
  assert.match(dupStatus,/Дублирующийся или запрещённый ключ/,c.name+' decoded duplicate rejected');assert.equal(after,orig,c.name+' duplicate must preserve exact previous state');
  // Invalid UTF-8 bytes that would previously decode as replacement characters,
  // plus malformed/oversize JSON. None may change previously accepted state.
  for(const [name,buf] of [['invalid-utf8',Buffer.concat([Buffer.from('{"ignored":"'),Buffer.from([0xc3,0x28]),Buffer.from('",'+JSON.stringify(c.valid).slice(1))])],['malformed',Buffer.from('{"x":')],['oversize',Buffer.from(' '.repeat(c.limit+1))],['double-bom',Buffer.concat([Buffer.from([0xef,0xbb,0xbf,0xef,0xbb,0xbf]),raw(c.valid)])]]){
   await importFile(p,c,buf);const status=await p.locator('#'+c.status).innerText();assert.match(status,/отклонён|Отклонено/i,c.name+' '+name);if(name==='invalid-utf8')assert.match(status,/Некорректный UTF-8/);assert.equal(await c.snapshot(p),orig,c.name+' '+name+' preserve');
  }
  // Whitespace and one leading UTF-8 BOM were accepted by File.text() and remain valid.
  const valid=Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from(' \n'+JSON.stringify(c.valid,null,2)+'\r\n')]);await importFile(p,c,valid);assert.doesNotMatch(await p.locator('#'+c.status).innerText(),/отклонён|Отклонено/i,c.name+' single BOM');assert.equal(await c.snapshot(p),c.name==='kit'?clean:orig);
  console.log('PASS',c.name,'duplicate escaped, invalid UTF8, malformed, oversize, valid BOM and exact prior state');
 if(!baseline){
 // A valid delayed file is not permission to apply data after revocation or a new operation.
 const different={fixture:{...fixture,events:[{type:'stage',unit:'s',value:9}]},relay:{...relay,selected:['A-f02']},room:{...room,ready:2},kit:{...kit,items:[{id:'OBJ-A',cell:2}]},signal:{...signal,events:[{type:'stage',atMs:0,unit:'s',value:9}]}};
 const cancel={fixture:'fixture',room:'v4RoomClear',kit:'v4KitSample'};
 await p.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name!=='held.json')return original.call(this);return new Promise(resolve=>{window.__releaseRead=()=>original.call(this).then(bytes=>{resolve(bytes);return true})})}});
  if(c.consent)await p.locator('#'+c.consent).check();await p.locator('#'+c.id).setInputFiles(file(raw(different[c.name]),'held.json'));await p.waitForFunction(()=>typeof window.__releaseRead==='function');
  if(c.consent)await p.locator('#'+c.consent).uncheck();else await p.locator('#'+cancel[c.name]).click();
  const prior=await c.snapshot(p);await p.evaluate(async()=>{const fn=window.__releaseRead;delete window.__releaseRead;await fn()});await p.waitForFunction(id=>!document.getElementById(id).files.length,c.id);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await c.snapshot(p),prior,c.name+' valid late canceled read must preserve chosen state');if(c.consent)assert.ok(await p.locator('#'+c.id).isDisabled());console.log('PASS',c.name,'valid delayed read ignored after explicit cancellation');
 }
 assert.deepEqual(errors,[]);await ctx.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
