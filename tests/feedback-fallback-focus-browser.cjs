'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 for(const mode of ['unavailable','delayed-reject','moved-by-native-copy']){
 const c=await b.newContext({serviceWorkers:'block',permissions:['clipboard-read','clipboard-write'],viewport:{width:320,height:780}}),p=await c.newPage();const errors=[],outgoing=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')||r.method()!=='GET')outgoing.push(r.url())});
 await p.goto(base+'/feedback.html');await p.fill('#fb-what','Synthetic technical feedback only');await p.fill('#fb-expected','Expected test state');await p.locator('#fb-error-form button[type=submit]').click();
 const expected=await p.locator('#fb-error-preview').textContent();assert.ok(expected.includes('Synthetic technical feedback only'));
 await p.evaluate(mode=>{window.__clip=navigator.clipboard;const exec=document.execCommand.bind(document);window.__copyCalls=0;document.execCommand=function(name,...args){if(name==='copy')window.__copyCalls++;const result=exec(name,...args);if(mode==='moved-by-native-copy'&&name==='copy')document.getElementById('fb-suggest-text').focus();return result};if(mode!=='delayed-reject')Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true});else navigator.clipboard.writeText=()=>new Promise((resolve,reject)=>window.__reject=reject)},mode);
 const copy=p.locator('#fb-error-copy');await copy.focus();await p.keyboard.press('Enter');
 if(mode==='delayed-reject'){await p.waitForFunction(()=>typeof window.__reject==='function');await p.locator('#fb-suggest-text').focus();await p.evaluate(()=>{const e=document.getElementById('fb-suggest-text');e.value='Unsent unrelated text';e.setSelectionRange(2,7);});const pre=await p.evaluate(()=>({focus:document.activeElement.id,caret:[document.activeElement.selectionStart,document.activeElement.selectionEnd]}));assert.deepEqual(pre,{focus:'fb-suggest-text',caret:[2,7]});await p.evaluate(()=>window.__reject(new Error('synthetic clipboard denied')));}
 await p.waitForFunction(()=>window.__copyCalls===1);
 const result=await p.evaluate(async()=>({focus:document.activeElement.id||document.activeElement.tagName,clipboard:await window.__clip.readText(),status:document.querySelector('#fb-error-status').textContent,other:document.getElementById('fb-suggest-text').value,caret:[document.activeElement.selectionStart,document.activeElement.selectionEnd]}));
 assert.equal(result.focus,mode==='unavailable'?'fb-error-copy':'fb-suggest-text');assert.equal(result.clipboard,expected);if(mode==='delayed-reject'){assert.deepEqual(result.caret,[2,7]);assert.equal(result.other,'Unsent unrelated text');}assert.equal(await p.locator('#fb-error-preview').textContent(),expected);assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);
 console.log('PASS',mode,'native fallback focus and caret safe',JSON.stringify({focus:result.focus,clipboardExact:result.clipboard===expected,otherDraftPreserved:mode==='delayed-reject'?result.other==='Unsent unrelated text':null,status:result.status}));
 await c.close();
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
