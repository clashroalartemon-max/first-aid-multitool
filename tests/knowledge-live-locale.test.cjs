"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const createSwitch = require("../js/knowledge-locale.js");
function fixture() {
  const calls = [];
  const inFlight = new Map();
  const options = {
    initial:"ru",
    pending:(next,active)=>calls.push(["pending",next,active]),
    failed:active=>calls.push(["failed",active]),
    persist:next=>calls.push(["persist",next]),
    commit:(next,data)=>calls.push(["commit",next,data]),
    prepare:next=>new Promise((resolve,reject)=>inFlight.set(next,{resolve,reject})),
  };
  return {calls,inFlight,options,request:createSwitch(options)};
}
test("a later locale commits once; a stale failure cannot mutate state", async()=>{
  const {request,calls,inFlight}=fixture();
  const en=request("en");
  const zh=request("zh");
  await Promise.resolve();
  inFlight.get("zh").resolve("中文内容");
  assert.equal(await zh,true);
  inFlight.get("en").reject(new Error("delayed"));
  assert.equal(await en,false);
  assert.deepEqual(calls,[["pending","en","ru"],["pending","zh","ru"],["persist","zh"],["commit","zh","中文内容"]]);
});
test("choosing the current locale cancels a stale success", async()=>{
  const {request,calls,inFlight}=fixture();
  const en=request("en");
  await Promise.resolve();
  assert.equal(await request("ru"),true);
  inFlight.get("en").resolve("discard");
  assert.equal(await en,false);
  assert.deepEqual(calls,[["pending","en","ru"],["pending","ru","ru"]]);
});
test("failed persistence leaves the committed locale unchanged",async()=>{
  const {request,calls,inFlight,options}=fixture();
  options.persist=()=>{throw new Error("storage");};
  const en=request("en");
  await Promise.resolve();
  inFlight.get("en").resolve("discard");
  assert.equal(await en,false);
  assert.deepEqual(calls,[["pending","en","ru"],["failed","ru"]]);
});
