#!/usr/bin/env node
"use strict";
// Release operations only: verify changed/new public response bytes against
// two independently supplied, exact signed Git manifest identities. Unchanged
// path+digest entries are identity carries, never called freshly fetched.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const {verifyManifest, readPublic, gitBlob, sha256} = require("./verify_public_release.cjs");

const categories = ["files", "speech", "images"];
function signedPaths(payload) {
  const out = new Map();
  for (const kind of categories) {
    const entries = payload[kind];
    if (!entries || Object.getPrototypeOf(entries) !== Object.prototype) throw Error("Missing signed category: " + kind);
    for (const [path, hash] of Object.entries(entries)) {
      if (!/^[A-Za-z0-9._/-]+$/.test(path) || path.split("/").some(s => !s || s === "." || s === "..") || path === "release.json")
        throw Error("Unsafe signed resource path: " + path);
      if (out.has(path)) throw Error("Duplicate signed resource path: " + path);
      if (!/^[A-Za-z0-9+/]{43}=$/.test(hash) || Buffer.from(hash,"base64").length !== 32 || Buffer.from(hash,"base64").toString("base64") !== hash)
        throw Error("Invalid signed SHA-256: " + path);
      out.set(path, {kind, hash});
    }
  }
  return out;
}
function verifyExact(record) {
  const {bytes, expected} = record;
  if (!Buffer.isBuffer(bytes) || !/^[0-9a-f]{64}$/i.test(expected?.pinSha256 || ""))
    throw Error("Explicit expected key pin and manifest bytes are required");
  // Reuse the production verifier exact Git-blob/site/version/ECDSA gate.
  return {payload:verifyManifest(bytes, expected), manifestSha256:sha256(bytes,"hex")};
}
function transient(error) {
  // Do not retry hash mismatch, insecure redirect, malformed signed data or
  // unexpected non-transient status. A retry is only for transport/timeouts
  // and explicit HTTP retryable statuses returned by the shared reader.
  if (/redirect/i.test(String(error?.cause?.message || "") + " " + String(error?.message || ""))) return false;
  const status = /^HTTP (\d{3}) or unexpected URL$/.exec(error?.message||"");
  if (status) return [408,429,500,502,503,504].includes(Number(status[1]));
  return error?.name === "TimeoutError" || error?.name === "AbortError" || /^(fetch failed|The operation was aborted due to timeout)/i.test(error?.message||"");
}
async function readBounded(read, path) {
  try {return {bytes:await read(path), attempts:1};}
  catch(error) {
    if (!transient(error)) throw Object.assign(error,{attempts:1});
    try {return {bytes:await read(path), attempts:2};}
    catch(retryError) {throw Object.assign(retryError,{attempts:2});}
  }
}
async function verifyPublicDelta({oldRecord,newRecord,read=readPublic}) {
  const old=verifyExact(oldRecord), next=verifyExact(newRecord), a=signedPaths(old.payload), b=signedPaths(next.payload);
  const changed=[], carried=[], removed=[];
  for (const [path,value] of b) (a.get(path)?.hash === value.hash ? carried : changed).push(path);
  for (const path of a.keys()) if (!b.has(path)) removed.push(path);
  changed.sort(); carried.sort(); removed.sort();
  const manifest=await readBounded(read,"release.json");
  // Verify public identity against caller-supplied trusted expectation, then
  // require exact bytes to the supplied current manifest (not merely a key).
  verifyManifest(manifest.bytes,newRecord.expected);
  if (!manifest.bytes.equals(newRecord.bytes)) throw Error("Public manifest bytes differ from expected checkout");
  const checks=new Array(changed.length);let cursor=0;
  await Promise.all(Array.from({length:Math.min(4,changed.length)},async()=>{
    while(cursor<changed.length){
      const i=cursor++,path=changed[i],entry=b.get(path);
      try {
        const result=await readBounded(read,path),hash=sha256(result.bytes);
        checks[i]={path,kind:entry.kind,ok:hash===entry.hash,bytes:result.bytes.length,expected:entry.hash,sha256:hash,attempts:result.attempts,
          ...(hash===entry.hash?{}:{error:"SHA-256 mismatch"})};
      } catch(error){checks[i]={path,kind:entry.kind,ok:false,error:error.message,attempts:error.attempts||1};}
    }
  }));
  // A deployment may rotate while responses are being read. Recheck the
  // exact manifest after the last resource to avoid a mixed-release success.
  const finalManifest=await readBounded(read,"release.json");
  verifyManifest(finalManifest.bytes,newRecord.expected);
  if (!finalManifest.bytes.equals(newRecord.bytes)) throw Error("Public manifest changed during verification");
  return {checkedAt:new Date().toISOString(),site:next.payload.site,oldVersion:old.payload.version,newVersion:next.payload.version,
    oldManifestGitBlob:oldRecord.expected.blob,newManifestGitBlob:newRecord.expected.blob,
    oldManifestSha256:old.manifestSha256,newManifestSha256:next.manifestSha256,
    oldPin:oldRecord.expected.pinSha256,newPin:newRecord.expected.pinSha256,publicManifestExact:true,publicManifestAttempts:manifest.attempts,finalPublicManifestExact:true,finalPublicManifestAttempts:finalManifest.attempts,
    oldSignedPaths:a.size,newSignedPaths:b.size,changedNewFreshChecked:changed.length,changedNewFreshPassed:checks.filter(x=>x.ok).length,
    samePathSameDigestNotFetched:carried.length,removedManifestPathsNotChecked:removed.length,checks,
    note:"Fresh HTTP integrity applies only to changed/new paths and exact new manifest. Identity-carry paths not fetched; not an assertion that unchanged or removed public bytes were queried. No browser/physical/contest acceptance claim."};
}
function fixture(version, entries, pair=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"})){
  const key=pair.publicKey.export({format:"der",type:"spki"});
  const payload={format:"first-aid-release-1",site:"https://clashroalartemon-max.github.io/first-aid-multitool/",version,files:{},speech:{},images:{}};
  for(const [path,body,kind="files"] of entries)payload[kind][path]=sha256(Buffer.from(body));
  const signature=crypto.sign("sha256",Buffer.from(JSON.stringify(payload)),{key:pair.privateKey,dsaEncoding:"ieee-p1363"}).toString("base64");
  const bytes=Buffer.from(JSON.stringify({key:key.toString("base64"),payload,signature}));
  return {bytes,expected:{blob:gitBlob(bytes),version,pinSha256:sha256(key,"hex")}};
}
async function selfTest(){
  const old=fixture("2099.01.01.1",[["index.html","same"],["change.js","old"],["removed.html","gone"]]);
  const next=fixture("2099.01.01.2",[["index.html","same"],["change.js","new"],["new.svg","added","images"]]);
  const bodies=new Map([["release.json",next.bytes],["change.js",Buffer.from("new")],["new.svg",Buffer.from("added")]]),calls=[];
  const read=async p=>{calls.push(p);assert.ok(bodies.has(p),"Unexpected read "+p);return bodies.get(p)};
  const args={oldRecord:old,newRecord:next,read};
  const r=await verifyPublicDelta(args);assert.equal(r.changedNewFreshPassed,2);assert.equal(r.samePathSameDigestNotFetched,1);assert.equal(r.removedManifestPathsNotChecked,1);assert.deepEqual(calls.sort(),["change.js","new.svg","release.json","release.json"]);
  const bad=await verifyPublicDelta({...args,read:async p=>p==="change.js"?Buffer.from("tampered"):read(p)});assert.equal(bad.changedNewFreshPassed,1);assert.equal(bad.checks.find(x=>x.path==="change.js").attempts,1);
  const retry=new Map();const recovered=await verifyPublicDelta({...args,read:async p=>{const n=(retry.get(p)||0)+1;retry.set(p,n);if(p==="change.js"&&n===1)throw Error("HTTP 503 or unexpected URL");return read(p)}});assert.equal(recovered.changedNewFreshPassed,2);assert.equal(recovered.checks.find(x=>x.path==="change.js").attempts,2);
  let failures=0;const down=await verifyPublicDelta({...args,read:async p=>{if(p==="change.js"){failures++;throw Error("HTTP 503 or unexpected URL")}return read(p)}});assert.equal(failures,2);assert.equal(down.changedNewFreshPassed,1);
  let missing=0;const missingResult=await verifyPublicDelta({...args,read:async p=>{if(p==="change.js"){missing++;throw Error("HTTP 404 or unexpected URL")}return read(p)}});assert.equal(missing,1);assert.equal(missingResult.changedNewFreshPassed,1);
  let redirects=0;const redirectResult=await verifyPublicDelta({...args,read:async p=>{if(p==="change.js"){redirects++;throw new Error("fetch failed",{cause:Error("unexpected redirect")})}return read(p)}});assert.equal(redirects,1);assert.equal(redirectResult.changedNewFreshPassed,1);
  const rogue=fixture(next.expected.version,[["change.js","new"]]);await assert.rejects(verifyPublicDelta({...args,read:async p=>p==="release.json"?rogue.bytes:read(p)}),/blob|identity/);
  await assert.rejects(verifyPublicDelta({...args,newRecord:{bytes:rogue.bytes,expected:{...rogue.expected,pinSha256:next.expected.pinSha256}}}),/identity/);
  let manifestReads=0;await assert.rejects(verifyPublicDelta({...args,read:async p=>p==="release.json"&&++manifestReads===2?rogue.bytes:read(p)}),/blob|identity|changed/);assert.equal(manifestReads,2);
  const unsafe=fixture("2099.01.01.3",[["../external","bad"]]);await assert.rejects(verifyPublicDelta({...args,newRecord:unsafe}),/Unsafe/);
  const duplicate=fixture("2099.01.01.4",[["same.svg","a"],["same.svg","b","images"]]);await assert.rejects(verifyPublicDelta({...args,newRecord:duplicate}),/Duplicate/);
  console.log("PASS public delta verifier: exact trusted rotating manifests, same-path carry not fetched, changed/new fresh, final manifest rotation rejected, altered bytes, bounded retry, rogue key, unsafe/duplicate resource paths.");
}
async function main(args){
  if(args.length===1&&args[0]==="--self-test")return selfTest();
  if(args.length!==8)throw Error("Usage: node tools/verify_public_delta.cjs OLD_MANIFEST OLD_BLOB OLD_PIN OLD_VERSION NEW_MANIFEST NEW_BLOB NEW_PIN NEW_VERSION");
  const record=([file,blob,pinSha256,version])=>({bytes:fs.readFileSync(file),expected:{blob,pinSha256,version}});
  const result=await verifyPublicDelta({oldRecord:record(args.slice(0,4)),newRecord:record(args.slice(4))});
  console.log(JSON.stringify(result,null,2));if(result.changedNewFreshPassed!==result.changedNewFreshChecked)process.exitCode=1;
}
if(require.main===module)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1});
