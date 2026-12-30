"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{webcrypto,createHash}=require("node:crypto");
const root=path.join(__dirname,".."),base=new URL("https://example.test/first-aid-multitool/"),url=new URL("release.json",base).href,raw=fs.readFileSync(path.join(root,"release.json")),record=JSON.parse(raw),expected=createHash("sha256").update(raw).digest("hex");
function response(body,status=200){return{ok:status>=200&&status<300,status,type:"basic",url,redirected:false,headers:new Headers({"Content-Type":"application/json"}),clone(){return response(body,status)},async json(){return JSON.parse(body)},async arrayBuffer(){return Uint8Array.from(body).buffer;}}}
(async()=>{
 const handlers={},stored=new Map();let mode="generic",network="valid",writes=0,gets=0;
 vm.runInNewContext(fs.readFileSync(path.join(root,"sw.js"),"utf8"),{
  URL,Request,Response,atob,btoa,TextEncoder,crypto:webcrypto,
  self:{location:{href:new URL("sw.js",base).href},addEventListener(name,fn){handlers[name]=fn}},
  caches:{async open(){return{async match(u){return stored.get(String(u))?.clone()},async put(u,r){writes++;if(mode==="generic")throw new DOMException("Other cache failure","InvalidStateError");if(mode==="quota")throw new DOMException("Quota full","QuotaExceededError");stored.set(String(u),r.clone())}}}},
  async fetch(u){gets++;assert.equal(String(u),url);if(network==="offline")throw new TypeError("Unavailable");if(network==="status")return response(raw,201);if(network==="signature"){const bad=JSON.parse(raw),sig=Buffer.from(bad.signature,"base64");sig[0]^=1;bad.signature=sig.toString("base64");return response(Buffer.from(JSON.stringify(bad)))}return response(raw)}
 });
 const req=async()=>{let result;handlers.fetch({request:new Request(url),respondWith(p){result=p}});return result};
 const exact=async r=>assert.equal(createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"),expected);
 assert.equal((await req()).type,"error");assert.equal(writes,1);assert.equal(stored.has(url),false,"other cache failures are not suppressed");
 mode="quota";await exact(await req());assert.equal(writes,2);assert.equal(stored.has(url),false);
 network="offline";assert.equal((await req()).type,"error");assert.equal(writes,2);
 for(const fault of ["status","signature"]){network=fault;assert.equal((await req()).type,"error");assert.equal(writes,2)}
 network="valid";mode="writable";await exact(await req());assert.equal(writes,3);assert.equal(stored.has(url),true);
 network="offline";await exact(await req());assert.equal(gets,6);assert.equal(writes,3);
 console.log("PASS manifest quota only permits verified online response; other cache error, offline without persistent manifest and wrong status/signature fail; healthy cache repair and offline verify");
})().catch(e=>{console.error(e);process.exitCode=1});
