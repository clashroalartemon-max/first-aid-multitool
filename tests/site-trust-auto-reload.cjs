"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const source = fs.readFileSync(path.join(__dirname, "../js/site-trust.js"), "utf8");

function fixture(lang="ru", initialTemporary=false, initialCount=1, initialFocus=false) {
  const windowListeners=new Map(), swListeners=new Map(), nodes=new Map(), tokens=new Map();
  let temporary=initialTemporary, focused=initialFocus, reloads=0, trustEvents=0;
  const location=new URL("http://127.0.0.1:4173/teachers.html");
  location.reload=()=>{ reloads++; };
  class Event { constructor(type){ this.type=type; } }
  const document={
    addEventListener(){},
    querySelector(){ return focused?{}:null; },
    getElementById(id){ return nodes.get(id)||null; },
    createTextNode(value){ return {nodeValue:value}; },
    createElement(){ return {
      append(...children){ this.firstChild=children[0]; },
      setAttribute(name,value){ this[name]=value; },
      addEventListener(){}
    }; },
    body:{prepend(node){ nodes.set(node.id,node); }}
  };
  const window={
    isSecureContext:true,
    PP:{getLang:()=>lang},
    PP_CLASSROOM_APP:{
      isTemporary:()=>temporary,
      getState:()=>({sessions:Array(initialCount).fill({id:"synthetic"})})
    },
    addEventListener(type,listener){ windowListeners.set(type,listener); },
    dispatchEvent(event){ if(event.type==="pp:trust-error")trustEvents++; }
  };
  window.self=window.top=window;
  const navigator={ serviceWorker:{addEventListener(type,listener){ swListeners.set(type,listener); }} };
  const sessionStorage={ getItem:k=>tokens.get(k)??null,setItem:(k,v)=>tokens.set(k,v) };
  vm.runInNewContext(source,{URL,location,document,window,navigator,sessionStorage,Event,crypto:webcrypto,
    fetch(){ assert.fail("This reload decision test must not fetch"); }});
  return {
    window, temporary:value=>{ temporary=value; }, focused:value=>{ focused=value; },
    info:()=>({reloads,token:tokens.get("pp-reload-key"),trustEvents,
      warning:document.getElementById("trust-alert")?.firstChild?.nodeValue,
      recovery:document.getElementById("site-recovery-notice")?.firstChild?.textContent}),
    failResource:()=>windowListeners.get("error")({target:{integrity:"present on the resource that failed to load"}}),
    controllerChanged:()=>{navigator.serviceWorker.controller??={id:"initial"};swListeners.get("controllerchange")()}
  };
}

test("ordinary asset failure and controller change do not reload a temporary, nonempty journal",async()=>{
  for(const [lang,backup,keep,keys] of [
    ["ru",/резервную копию JSON/,/оставьте вкладку открытой/,/Не вводите ключи/],
    ["en",/JSON backup/,/keep this tab open/,/Do not enter keys/],
    ["zh",/JSON 备份/,/保持此标签页打开/,/请勿输入密钥/]
  ]){
    const f=fixture(lang,true);
    f.failResource();
    f.controllerChanged();
    f.controllerChanged();
    const seen=f.info();
    assert.equal(seen.reloads,0);
    assert.equal(seen.token,undefined);
    assert.equal(seen.trustEvents,1);
    assert.match(seen.warning,backup);
    assert.match(seen.warning,keep);
    assert.match(seen.warning,keys);
    assert.equal(f.window.PP_TRUST.sensitive,false);
    await assert.rejects(f.window.PP_TRUST.authorize(),/Release integrity check failed/);
  }
});

test("controller change refreshes an older warning even if an input is focused",()=>{
  const f=fixture("en",false,1,true);
  f.failResource();
  assert.match(f.info().warning,/Reload the page\. Do not enter keys/);
  f.temporary(true);
  f.controllerChanged();
  assert.match(f.info().warning,/JSON backup/);
  assert.equal(f.info().reloads,0);
  assert.equal(f.info().token,undefined);
  f.temporary(false);
  f.focused(false);
  f.controllerChanged();
  f.controllerChanged();
  assert.equal(f.info().reloads,0);
  assert.equal(f.info().token,undefined);
  assert.match(f.info().recovery,/prepared an offline copy/);
});

test("first recovery never reloads automatically, even with no focused input or known dirty record",()=>{
  for(const [temporary,count,focused,fail] of [
    [false,1,false,true],[true,0,false,true],[false,1,true,true],[true,1,false,false]
  ]){
    const f=fixture("ru",temporary,count,focused);
    if(fail)f.failResource();
    f.controllerChanged();
    f.controllerChanged();
    assert.equal(f.info().reloads,0);
    assert.equal(f.info().token,undefined);
    assert.equal(Boolean(f.info().recovery),fail);
    assert.equal(f.window.PP_TRUST.sensitive,!fail);
  }
});

test("unsaved protocol survives a worker change after an asset failure", () => {
  for (const [lang, text] of [["ru", /протоколе/], ["en", /unsaved protocol/], ["zh", /未保存的记录/]]) {
    const f = fixture(lang);
    let dirty = true;
    f.window.PP_PROTOCOL = {hasUnsavedChanges: () => dirty};
    f.failResource();
    f.controllerChanged();
    assert.equal(f.info().reloads, 0);
    assert.match(f.info().warning, text);
    assert.equal(f.window.PP_TRUST.sensitive, false);
    dirty = false;
    f.controllerChanged();
    assert.equal(f.info().reloads, 0);
    assert.equal(f.info().token,undefined);
    assert.ok(f.info().recovery);
  }
});
