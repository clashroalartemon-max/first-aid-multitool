'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL,JK='pp-classroom-v1',CK='pp-classroom-consent',BK='pp-live-classroom-v1',AK='pp-classroom-active';
const id='qa-stored-journal',one={id,date:'2088-01-02',group:'QA-ORIGINAL',title:'Synthetic journal "quoted" braces { }',createdAt:1,students:[]},canonical=JSON.stringify({version:1,sessions:[one]}),board='{"version":1,"runs":[]}';
const duplicate=canonical.replace('"group":"QA-ORIGINAL"','"group":"QA-ORIGINAL","g\\u0072oup":"QA-OVERWRITTEN"');
const cases=[duplicate,canonical.replace('"version":1','"version":1,"ver\\u0073ion":1'),canonical.replace('"students":[]','"students":[{"code":"QA-FIRST","c\\u006fde":"QA-SECOND","scores":[null,null,null,null,null],"preTest":null,"postTest":null,"topicScores":{},"quizResults":[],"scenarioResults":[]}]')];
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{
async function open(lang,raw,consent='1'){
 const c=await browser.newContext({locale:'ru-RU',viewport:{width:320,height:740},serviceWorkers:'block',reducedMotion:'reduce',acceptDownloads:true});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 await c.addInitScript(({lang,raw,consent,board,id,JK,CK,BK,AK})=>{if(!sessionStorage.qaInit){sessionStorage.qaInit='1';localStorage.setItem('pp-lang',lang);localStorage.setItem(JK,raw);if(consent!==null)localStorage.setItem(CK,consent);localStorage.setItem(BK,board);localStorage.setItem(AK,id);}window.qaWrites=[];const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;window.qaExternalRaw=v=>set.call(localStorage,JK,v);Storage.prototype.setItem=function(k,v){if(this===localStorage&&[JK,CK,BK].includes(k))window.qaWrites.push(['set',k]);return set.call(this,k,v)};Storage.prototype.removeItem=function(k){if(this===localStorage&&[JK,CK,BK].includes(k))window.qaWrites.push(['remove',k]);return remove.call(this,k)};},{lang,raw,consent,board,id,JK,CK,BK,AK});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/teachers.html');await p.waitForFunction(()=>window.PP_CLASSROOM_APP&&document.querySelector('#pp-classroom').dataset.journalPending==='false');
 const snapshot=()=>p.evaluate(ks=>({bytes:ks.map(k=>localStorage.getItem(k)),writes:window.qaWrites.slice()}),[JK,CK,BK]);
 return {c,p,errors,snapshot};
}
for(const [idx,lang] of ['ru','en','zh'].entries()){
 const raw=cases[idx],{c,p,errors,snapshot}=await open(lang,raw);
 try{await p.locator('#pc-recover').waitFor();assert.equal(await p.locator('#pc-consent').isDisabled(),true);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isReadBlocked()),true);assert.equal(await p.locator('#pc-workspace').isHidden(),true);
 const recovery=p.locator('#pc-recover');await recovery.focus();const [dl]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);assert.equal(await fs.readFile(await dl.path(),'utf8'),raw);assert.deepEqual(await snapshot(),{bytes:[raw,'1',board],writes:[]});assert.deepEqual(errors,[]);console.log('PASS',lang,'duplicate decoded persistent journal blocked, exact raw recovery download, pult+consent unchanged, no writes');}finally{await c.close()}
}
// Accepted canonical/whitespace wire records and actual healthy mutations remain usable.
for(const [idx,lang] of ['ru','en','zh'].entries()){
 let data={version:1,sessions:[one]}; if(idx===2)data._ppMutationRevision='tx-'+'1'.repeat(32);
 const raw=idx===0?canonical:' \t\r\n'+JSON.stringify(data,null,2)+'\n';
 const {c,p,errors,snapshot}=await open(lang,raw);try{assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),true);assert.equal(await p.locator('#pc-session').inputValue(),id);assert.deepEqual(await snapshot(),{bytes:[raw,'1',board],writes:[]});
 await p.fill('#pc-student-code','QA-HEALTHY');await p.locator('#pc-student-form button').focus();await p.keyboard.press('Enter');await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).sessions[0].students.length===1,JK);
 const after=await snapshot(),wire=JSON.parse(after.bytes[0]);assert.equal(wire.sessions[0].students[0].code,'QA-HEALTHY');assert.equal(wire.sessions[0].group,one.group);assert.equal(wire.sessions[0].title,one.title);assert.match(wire._ppMutationRevision,/^tx-[a-f0-9]{32}$/);assert.equal(after.bytes[1],'1');assert.equal(after.bytes[2],board);assert.deepEqual(errors,[]);console.log('PASS',lang,'valid legacy/canonical/pretty/revision exact startup and healthy accepted write');
 // Actual same-tab raw change (fault injection) cannot be normalized away on next user action.
 if(idx===0){await p.evaluate(raw=>window.qaExternalRaw(raw),duplicate);const before=await snapshot();await p.fill('#pc-student-code','QA-REJECT');await p.locator('#pc-student-form button').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>PP_CLASSROOM_APP.isReadBlocked());assert.deepEqual(await snapshot(),before);console.log('PASS ru raw changed to ambiguous after startup; actual mutation leaves exact bytes and no writes');}
 }finally{await c.close()}
}
// Model accepts a large previously valid journal without the 1 MB import-file cap.
const students=Array.from({length:60},(_,i)=>({code:'QA-LONG-'+i,scores:[null,null,null,null,null],preTest:null,postTest:null,topicScores:{safety:{score:1,reviewedAt:'2088-01-02'}},quizResults:[],scenarioResults:[]}));
const large=JSON.stringify({version:1,sessions:Array.from({length:100},(_,i)=>({...one,id:i===0?id:'qa-session-'+i,students}))});assert.ok(Buffer.byteLength(large)>1000000);const {c,p,errors,snapshot}=await open('ru',large);try{assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),true);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.getState().sessions.length),100);assert.deepEqual(await snapshot(),{bytes:[large,'1',board],writes:[]});assert.deepEqual(errors,[]);console.log('PASS ru valid large stored journal',Buffer.byteLength(large),'bytes 100 sessions x60 participants, no added cap/no writes');}finally{await c.close()}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
