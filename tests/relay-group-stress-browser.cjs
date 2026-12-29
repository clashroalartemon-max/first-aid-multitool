'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),R=require('../js/plan2-relay-core.js');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.isBuffer(raw)?raw:Buffer.from(typeof raw==='string'?raw:JSON.stringify(raw))});
const sample=receipt=>JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode:'trio',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:790},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 const q=s=>p.locator(s),wait=(s,r)=>p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s).textContent),[s,r.source]);
 async function keyboardDownload(s){await p.bringToFront();const[d]=await Promise.all([p.waitForEvent('download'),(async()=>{await q(s).focus();await p.keyboard.press('Enter')})()]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 await p.goto(base+'/lab/groups/index.html');await q('#files').setInputFiles(file('summary.json',sample('a'.repeat(24))));await wait('#totals',/Принято попыток: 1/);
 const group=await keyboardDownload('#backup-save');assert.equal(group.entries.length,1);
 await q('#files').setInputFiles(file('too-big.json',' '.repeat(4097)));await wait('#status',/Неверных: 1/);assert.deepEqual(await keyboardDownload('#backup-save'),group);
 await q('#files').setInputFiles(Array.from({length:51},(_,i)=>file('f'+i+'.json',sample(i.toString(16).padStart(24,'0')))));await wait('#status',/Не более 50/);assert.deepEqual(await keyboardDownload('#backup-save'),group);
 for(const bad of [file('big.json',' '.repeat(262145)),file('bom.json','\ufeff'+JSON.stringify(group)),file('invalid.json',Buffer.from([0xc3,0x28]))]){await q('#backup-file').setInputFiles(bad);await wait('#backup-status',/отклонена/);assert.deepEqual(await keyboardDownload('#backup-save'),group)}
 await q('#backup-file').setInputFiles(file('good.json',JSON.stringify(group,null,2)));await wait('#backup-status',/Копия проверена/);await q('#backup-cancel').focus();await p.keyboard.press('Enter');await wait('#backup-status',/отменено/);assert.deepEqual(await keyboardDownload('#backup-save'),group);
 await p.evaluate(()=>{const old=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name!=='slow.json')return old.call(this);return new Promise(resolve=>{window.__read=()=>old.call(this).then(resolve)})}});
 await q('#files').setInputFiles(file('slow.json',sample('b'.repeat(24))));await p.waitForFunction(()=>typeof window.__read==='function');await q('#clear').focus();await p.keyboard.press('Enter');await p.evaluate(()=>window.__read());await p.waitForTimeout(150);assert.match(await q('#totals').innerText(),/Принято попыток: 0/);
 await p.goto(base+'/plan2-relay.html');await q('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});
 const raw=R.backupSession([{type:'completed',id:'A',mode:'trio',familiar:false,selected:['A-f01'],interventions:'одно'}],'trio');
 await q('#relay-backup-consent').focus();await p.keyboard.press('Space');assert.equal(await q('#relay-backup-file').isEnabled(),true);
 p.once('dialog',d=>d.accept());await q('#relay-backup-file').setInputFiles(file('good.json',raw));await wait('#app',/Завершено: 1/);
 await q('#relay-backup-consent').focus();await p.keyboard.press('Space');const dwn=await keyboardDownload('#app button:has-text("Скачать журнал демонстрации")');assert.deepEqual(dwn,JSON.parse(raw));
 await q('#relay-backup-consent').focus();await p.keyboard.press('Space');
 for(const bad of [file('big.json',' '.repeat(65537)),file('bom.json','\ufeff'+raw),file('bad.json',Buffer.from([0xc3,0x28])),file('duplicate.json',raw.replace('"schema":','"schema":"wrong","schema":'))]){await q('#relay-backup-file').setInputFiles(bad);await wait('#app',/Копия отклонена/);assert.match(await q('#app').innerText(),/Завершено: 1/)}
 await p.evaluate(()=>{const old=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name!=='slow.json')return old.call(this);return new Promise(resolve=>{window.__read=()=>old.call(this).then(resolve)})}});
 await q('#relay-backup-file').setInputFiles(file('slow.json',R.backupSession([],'solo')));await p.waitForFunction(()=>typeof window.__read==='function');await q('#relay-backup-consent').focus();await p.keyboard.press('Space');await p.evaluate(()=>window.__read());await p.waitForTimeout(150);assert.match(await q('#app').innerText(),/Завершено: 1/);assert.equal(await q('#relay-backup-file').isDisabled(),true);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);console.log('PASS group 51 item batch and malformed/oversize backup/summary, keyboard backup/cancel, late read after clear; signed relay malformed/oversize/duplicate, keyboard consent/download, late import after consent revoked, 320px, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
